import { ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Socket } from 'socket.io';
import { CreateOperationAck, CreateOperationDto } from './dto/create-operation.dto';
import { CursorDto, CursorUpdatedEvent, parseCursor } from './dto/cursor.dto';
import { parsePresence, PresenceDto, PresenceUser } from './dto/presence.dto';
import { OperationsService } from './operations.service';
import { corsOrigins } from '../config/env';

const SEEN_BATCH_TTL_MS = 10 * 60 * 1000;

@WebSocketGateway({
  namespace: "operations",
  cors: {
    origin: corsOrigins(),
  }
})
export class OperationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(OperationsGateway.name);
  documents: Record<string, { clients: string[], count: number }> = {};
  private readonly seenBatches = new Map<string, number>();
  private readonly cursors = new Map<string, Map<string, CursorDto>>();
  private readonly presence = new Map<string, Map<string, PresenceDto>>();

  constructor(private readonly operationsService: OperationsService) { }

  private getDocumentId(client: Socket): string | undefined {
    const documentId = client.handshake.auth?.documentId
    return typeof documentId === 'string' && documentId ? documentId : undefined
  }

  handleConnection(client: Socket, ...args: any[]) {
    const documentId = this.getDocumentId(client)
    if (!documentId) {
      this.logger.warn(`Socket ${client.id} connected without a documentId, disconnecting`)
      client.disconnect(true)
      return
    }

    client.join(documentId)

    if (!this.documents[documentId]) {
      this.documents[documentId] = { clients: [], count: 0 }
    }
    this.documents[documentId].clients.push(client.id);
    this.documents[documentId].count++;
  }

  handleDisconnect(client: Socket) {
    const documentId = this.getDocumentId(client)
    if (documentId) {
      this.removeCursor(documentId, client)
      this.removePresence(documentId, client)
    }
    const document = documentId ? this.documents[documentId] : undefined
    if (!documentId || !document) return

    const index = document.clients.indexOf(client.id);
    if (index !== -1) document.clients.splice(index, 1);
    if (document.clients.length === 0) {
      delete this.documents[documentId];
    }
  }

  @SubscribeMessage('cursor:update')
  updateCursor(@MessageBody() body: unknown, @ConnectedSocket() client: Socket) {
    const documentId = this.getDocumentId(client)
    if (!documentId) return

    if (body === null) {
      this.removeCursor(documentId, client)
      return
    }

    const cursor = parseCursor(body)
    if (!cursor) return

    let documentCursors = this.cursors.get(documentId)
    if (!documentCursors) {
      documentCursors = new Map()
      this.cursors.set(documentId, documentCursors)
    }
    documentCursors.set(client.id, cursor)

    const event: CursorUpdatedEvent = { clientId: client.id, cursor }
    client.to(documentId).volatile.emit('cursor:updated', event)
  }

  @SubscribeMessage('cursor:list')
  listCursors(@ConnectedSocket() client: Socket): CursorUpdatedEvent[] {
    const documentId = this.getDocumentId(client)
    const documentCursors = documentId ? this.cursors.get(documentId) : undefined
    if (!documentCursors) return []

    return [...documentCursors]
      .filter(([clientId]) => clientId !== client.id)
      .map(([clientId, cursor]) => ({ clientId, cursor }))
  }

  private removeCursor(documentId: string, client: Socket) {
    const documentCursors = this.cursors.get(documentId)
    if (!documentCursors?.delete(client.id)) return
    if (documentCursors.size === 0) this.cursors.delete(documentId)

    const event: CursorUpdatedEvent = { clientId: client.id, cursor: null }
    client.to(documentId).emit('cursor:updated', event)
  }

  @SubscribeMessage('presence:join')
  joinPresence(@MessageBody() body: unknown, @ConnectedSocket() client: Socket): PresenceUser[] {
    const documentId = this.getDocumentId(client)
    const presence = parsePresence(body)
    if (!documentId || !presence) return []

    let documentPresence = this.presence.get(documentId)
    if (!documentPresence) {
      documentPresence = new Map()
      this.presence.set(documentId, documentPresence)
    }
    documentPresence.set(client.id, presence)

    const joined: PresenceUser = { clientId: client.id, ...presence }
    client.to(documentId).emit('presence:joined', joined)

    return [...documentPresence]
      .filter(([clientId]) => clientId !== client.id)
      .map(([clientId, user]) => ({ clientId, ...user }))
  }

  private removePresence(documentId: string, client: Socket) {
    const documentPresence = this.presence.get(documentId)
    if (!documentPresence?.delete(client.id)) return
    if (documentPresence.size === 0) this.presence.delete(documentId)
    client.to(documentId).emit('presence:left', { clientId: client.id })
  }

  @SubscribeMessage('getUserBuffer')
  getUserBuffer(@ConnectedSocket() client: Socket) {
    const documentId = this.getDocumentId(client)
    const placeholders = "0000"
    const currentCount = `${documentId ? this.documents[documentId]?.count ?? 0 : 0}`
    const userBuffer = `${placeholders.slice(0, 4 - currentCount.length)}${currentCount}`;
    return { userBuffer };
  }

  @SubscribeMessage('createOperation')
  async create(
    @MessageBody() createOperationDto: CreateOperationDto,
    @ConnectedSocket() client: Socket,
  ): Promise<CreateOperationAck> {
    const documentId = this.getDocumentId(client)
    if (!documentId || createOperationDto?.documentId !== documentId) {
      return { ok: false, error: 'documentId does not match this connection', retryable: false };
    }
    if (!Array.isArray(createOperationDto.operations)) {
      return { ok: false, error: 'operations must be an array', retryable: false };
    }

    const { batchId } = createOperationDto
    if (batchId && this.seenBatches.has(batchId)) return { ok: true };

    try {
      await this.operationsService.enqueueOperation(createOperationDto);
    } catch (error) {
      this.logger.error(
        `Failed to enqueue operation for document ${documentId}`,
        error instanceof Error ? error.stack : String(error),
      )
      return { ok: false, error: 'Could not save the operation', retryable: true };
    }

    if (batchId) this.rememberBatch(batchId);
    client.to(documentId).emit('operationCreated', createOperationDto);
    return { ok: true };
  }

  private rememberBatch(batchId: string) {
    const now = Date.now()
    for (const [id, seenAt] of this.seenBatches) {
      if (now - seenAt < SEEN_BATCH_TTL_MS) break
      this.seenBatches.delete(id)
    }
    this.seenBatches.set(batchId, now)
  }
}
