import { ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { CreateOperationDto } from './dto/create-operation.dto';
import { OperationsService } from './operations.service';

@WebSocketGateway({
  namespace: "operations",
  cors: {
    origin: "*"
  }
})
export class OperationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  documents: Record<string, { clients: string[], count: number }> = {};

  constructor(private readonly operationsService: OperationsService) { }

  handleConnection(client: Socket, ...args: any[]) {
    const documentId = client.handshake.auth.documentId
    if (!this.documents[documentId]) {
      this.documents[documentId] = { clients: [], count: 0 }
    }
    this.documents[documentId].clients.push(client.id);
    this.documents[documentId].count++;
    console.log(this.documents)
  }

  handleDisconnect(client: Socket) {
    const documentId = client.handshake.auth.documentId
    const index = this.documents[documentId].clients.indexOf(client.id);
    this.documents[documentId].clients.splice(index, 1);
    if (this.documents[documentId].clients.length === 0) {
      delete this.documents[documentId];
    }
    console.log(this.documents)
  }

  @SubscribeMessage('getUserBuffer')
  getUserBuffer(@ConnectedSocket() client: Socket) {
    const documentId = client.handshake.auth.documentId
    const placeholders = "0000"
    const currentCount = `${this.documents[documentId].count}`
    const userBuffer = `${placeholders.slice(0, 4 - currentCount.length)}${currentCount}`;
    return { userBuffer };
  }

  @SubscribeMessage('createOperation')
  create(
    @MessageBody() createOperationDto: CreateOperationDto,
    @ConnectedSocket() client: Socket,
  ) {
    const newOp = this.operationsService.enqueueOperation(createOperationDto);
    client.broadcast.emit('operationCreated', createOperationDto);
    console.log("new breadcast received")
    return newOp;
  }
}
