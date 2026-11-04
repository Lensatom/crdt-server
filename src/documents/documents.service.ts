import { Injectable } from '@nestjs/common';
import { CreateDocumentDto } from './dto/create-document.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) { }

  create(createDocumentDto: CreateDocumentDto) {
    return this.prisma.document.create({
      data: {
        name: createDocumentDto.name,
      }
    })
  }

  findAll() {
    return this.prisma.document.findMany()
  }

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

  update(id: string, updateDocumentDto: UpdateDocumentDto) {
    const document = this.prisma.document.findUnique({
      where: {
        id: id,
      }
    })
    if (!document) {
      throw new Error('Document not found');
    }
    this.prisma.document.update({
      where: {
        id: id,
      },
      data: {
        name: updateDocumentDto.name,
      }
    })
    return document;
  }

  // remove(id: number) {
  //   return `This action removes a #${id} document`;
  // }
}
