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
  documents: Record<string, { clients: string[], count: number }> = {
    a: { clients: [], count: 0 }
  };

  constructor(private readonly operationsService: OperationsService) { }

  handleConnection(client: Socket, ...args: any[]) {
    this.documents['a'].clients.push(client.id);
  }

  handleDisconnect(client: Socket) {
    const index = this.documents['a'].clients.indexOf(client.id);
    if (index !== -1) {
      this.documents['a'].clients.splice(index, 1);
    }
    if (this.documents["a"].clients.length === 0) {
      this.documents['a'].count = 0;
    }
  }

  @SubscribeMessage('getUserBuffer')
  getUserBuffer(@ConnectedSocket() client: Socket) {
    const placeholders = "0000"
    this.documents['a'].count++;
    const currentCount = `${this.documents['a'].count}`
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
