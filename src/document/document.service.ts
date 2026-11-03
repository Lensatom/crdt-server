import { Injectable } from '@nestjs/common';
import { CreateDocumentDto } from './dto/create-document.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class DocumentService {
  constructor(private readonly prisma: PrismaService) { }

  // create(createDocumentDto: CreateDocumentDto) {
  //   return 'This action adds a new document';
  // }

  // findAll() {
  //   return `This action returns all document`;
  // }

  async findOne(id: string) {
    return this.prisma.operation.findMany({
      where: {
        documentId: id,
      },
      orderBy: [
        {
          orderKey: 'asc'
        }
      ]
    })
  }

  // update(id: number, updateDocumentDto: UpdateDocumentDto) {
  //   return `This action updates a #${id} document`;
  // }

  // remove(id: number) {
  //   return `This action removes a #${id} document`;
  // }
}
