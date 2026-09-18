import { Module } from '@nestjs/common';
import { OperationsService } from './operations.service';
import { OperationsGateway } from './operations.gateway';

@Module({
  providers: [OperationsGateway, OperationsService],
})
export class OperationsModule {}
