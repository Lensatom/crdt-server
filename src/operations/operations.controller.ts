import { Controller, Get, Logger, Param } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { CreateOperationDto } from './dto/create-operation.dto';
import { OperationsService } from './operations.service';

@Controller('operations')
export class OperationsController {
  private readonly logger = new Logger(OperationsController.name);

  constructor(
    private readonly operationsService: OperationsService
  ) { }

  @EventPattern('crdt.operation.created')
  async handleOperationCreated(@Payload() operation: CreateOperationDto) {
    try {
      await this.operationsService.applyOperation(operation)
    } catch (error) {
      this.logger.error(
        `Failed to apply operation for document ${operation?.documentId}`,
        error instanceof Error ? error.stack : String(error),
      )
    }
  }

  @Get("/:documentId")
  async findManyByDocumentId(@Param() params: { documentId: string }) {
    return await this.operationsService.findManyByDocumentId(params.documentId)
  }
}
