import { Injectable } from '@nestjs/common';
import { CreateOperationDto } from './dto/create-operation.dto';
import { UpdateOperationDto } from './dto/update-operation.dto';

@Injectable()
export class OperationsService {
  private readonly operations: CreateOperationDto[] = [];

  create(createOperationDto: CreateOperationDto) {
    const newOperation = {
      ...createOperationDto,
      id: Date.now().toString(), // Simple string ID
    };
    this.operations.push(newOperation);
    return newOperation;
  }

  findAll() {
    return this.operations;
  }

  findOne(id: number) {
    return `This action returns a #${id} operation`;
  }

  update(id: number, updateOperationDto: UpdateOperationDto) {
    return `This action updates a #${id} operation`;
  }

  remove(id: number) {
    return `This action removes a #${id} operation`;
  }
}
