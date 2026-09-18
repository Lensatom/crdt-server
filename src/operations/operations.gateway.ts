import { WebSocketGateway, SubscribeMessage, MessageBody, ConnectedSocket, OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';
import { OperationsService } from './operations.service';
import { CreateOperationDto } from './dto/create-operation.dto';
import { UpdateOperationDto } from './dto/update-operation.dto';
import { Socket } from 'socket.io';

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
    const newOp = this.operationsService.create(createOperationDto);
    client.broadcast.emit('operationCreated', createOperationDto);
    console.log(createOperationDto)
    return newOp;
  }

  @SubscribeMessage('findAllOperations')
  findAll() {
    return this.operationsService.findAll();
  }

  @SubscribeMessage('findOneOperation')
  findOne(@MessageBody() id: number) {
    return this.operationsService.findOne(id);
  }

  @SubscribeMessage('updateOperation')
  update(@MessageBody() updateOperationDto: UpdateOperationDto) {
    return this.operationsService.update(updateOperationDto.id, updateOperationDto);
  }

  @SubscribeMessage('removeOperation')
  remove(@MessageBody() id: number) {
    return this.operationsService.remove(id);
  }
}
