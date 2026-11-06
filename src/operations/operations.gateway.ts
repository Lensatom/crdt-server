import { ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Socket } from 'socket.io';
import { CreateOperationAck, CreateOperationDto } from './dto/create-operation.dto';
import { CursorDto, CursorUpdatedEvent, parseCursor } from './dto/cursor.dto';
import { OperationsService } from './operations.service';
import { corsOrigins } from '../config/env';

// How long to remember a batch id, so a retried batch isn't applied twice.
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
  // batchId -> when it was accepted. In memory, so it only dedupes within one server instance.
  private readonly seenBatches = new Map<string, number>();
  // documentId -> socket id -> that user's latest caret, so people who join can see everyone straight away.
  private readonly cursors = new Map<string, Map<string, CursorDto>>();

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

    // One Socket.IO room per document, so edits only reach people in that document.
    client.join(documentId)

    if (!this.documents[documentId]) {
      this.documents[documentId] = { clients: [], count: 0 }
    }
    this.documents[documentId].clients.push(client.id);
    this.documents[documentId].count++;
  }

  handleDisconnect(client: Socket) {
    const documentId = this.getDocumentId(client)
    if (documentId) this.removeCursor(documentId, client)
    const document = documentId ? this.documents[documentId] : undefined
    if (!documentId || !document) return

    const index = document.clients.indexOf(client.id);
    if (index !== -1) document.clients.splice(index, 1);
    if (document.clients.length === 0) {
      delete this.documents[documentId];
    }
  }

  // Cursor positions are short-lived, so they skip Kafka and the database and go straight to the room.
  @SubscribeMessage('cursor:update')
  updateCursor(@MessageBody() body: unknown, @ConnectedSocket() client: Socket) {
    const documentId = this.getDocumentId(client)
    if (!documentId) return

    // `null` hides the caret, e.g. when the user clicks out of the editor.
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
    // volatile: if a client is behind, drop old positions instead of queueing them.
    client.to(documentId).volatile.emit('cursor:updated', event)
  }

  // Everyone else's current caret in this document. Clients call it after connecting.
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
    // Already accepted: the client missed our reply and retried. Confirm without applying it again.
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
    // Map keeps insertion order, so the oldest entries come first.
    for (const [id, seenAt] of this.seenBatches) {
      if (now - seenAt < SEEN_BATCH_TTL_MS) break
      this.seenBatches.delete(id)
    }
    this.seenBatches.set(batchId, now)
  }
}
