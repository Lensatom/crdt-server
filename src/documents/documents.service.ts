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

  async findAll() {
    const documents = await this.prisma.document.findMany({
      orderBy: [
        {
          lastVisitedAt: 'desc'
        }
      ]
    })
    return documents;
  }

  async findOne(id: string) {
    const document = await this.prisma.document.findUnique({
      where: {
        id
      }
    })
    if (!document) {
      return null;
    }
    document.lastVisitedAt = new Date();
    await this.prisma.document.update({
      where: {
        id: id,
      },
      data: {
        lastVisitedAt: document.lastVisitedAt,
      }
    })
    return document;
  }

  async update(id: string, updateDocumentDto: UpdateDocumentDto) {
    const document = this.prisma.document.findUnique({
      where: {
        id: id,
      }
    })
    if (!document) {
      return null;
    }
    await this.prisma.document.update({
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
