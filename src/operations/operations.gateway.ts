import { ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Socket } from 'socket.io';
import { CreateOperationDto } from './dto/create-operation.dto';
import { OperationsService } from './operations.service';
import { corsOrigins } from '../config/env';

@WebSocketGateway({
  namespace: "operations",
  cors: {
    origin: corsOrigins(),
  }
})
export class OperationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(OperationsGateway.name);
  documents: Record<string, { clients: string[], count: number }> = {};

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
    const document = documentId ? this.documents[documentId] : undefined
    if (!documentId || !document) return

    const index = document.clients.indexOf(client.id);
    if (index !== -1) document.clients.splice(index, 1);
    if (document.clients.length === 0) {
      delete this.documents[documentId];
    }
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
  create(
    @MessageBody() createOperationDto: CreateOperationDto,
    @ConnectedSocket() client: Socket,
  ) {
    const documentId = this.getDocumentId(client)
    if (!documentId || createOperationDto?.documentId !== documentId) {
      // A socket may only edit the document it connected to.
      return { msg: 'operation rejected: documentId does not match this connection' };
    }

    const newOp = this.operationsService.enqueueOperation(createOperationDto);
    client.to(documentId).emit('operationCreated', createOperationDto);
    return newOp;
  }
}
