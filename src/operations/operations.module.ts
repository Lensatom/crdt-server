import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { OperationsService } from './operations.service';
import { OperationsGateway } from './operations.gateway';
import { OperationsController } from './operations.controller';
import { kafkaClientConfig } from '../config/env';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'CRDT_SERVICE',
        transport: Transport.KAFKA,
        options: {
          client: kafkaClientConfig('crdt-server-1'),
          consumer: {
            groupId: 'crdt-group-1',
          },
        },
      },
    ]),
  ],
  providers: [OperationsGateway, OperationsService],
  controllers: [OperationsController],
})
export class OperationsModule {}
