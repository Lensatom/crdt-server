import { Controller, Get, Param } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { CreateOperationDto } from './dto/create-operation.dto';
import { OperationsService } from './operations.service';

@Controller('operations')
export class OperationsController {
  constructor(
    private readonly operationsService: OperationsService
  ) { }

  @EventPattern('crdt.operation.created')
  async handleOperationCreated(@Payload() operation: CreateOperationDto) {
    console.log("operation consumed", operation)
    this.operationsService.applyOperation(operation)
  }

  @Get("/:documentId")
  async findManyByDocumentId(@Param() params: { documentId: string }) {
    return await this.operationsService.findManyByDocumentId(params.documentId)
  }
}
