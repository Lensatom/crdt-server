import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { CreateOperationDto } from './dto/create-operation.dto';
import { ClientKafka } from '@nestjs/microservices';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OperationsService implements OnModuleInit {
  constructor(
    @Inject('CRDT_SERVICE')
    private readonly kafka: ClientKafka,
    private readonly prisma: PrismaService
  ) { }

  async onModuleInit() {
    await this.kafka.connect();
  }

  enqueueOperation(createOperationDto: CreateOperationDto) {
    this.kafka.emit('crdt.operation.created', { key: "dewibfgjioewrjukbfgvdjwcvb", value: createOperationDto });
    return { msg: 'operation created' };
  }

  async applyOperation(createOperationDto: CreateOperationDto) {
    const exists = await this.prisma.operation.findUnique({
      where: {
        id: createOperationDto?.id ?? "123"
      }
    })
    if (!exists) {
      // await this.prisma.operation.create({
      //   data: createOperationDto
      // })
      console.log(true)
      return true
    }
    console.log(false)
    return false
  }

}
