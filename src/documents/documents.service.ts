import { Injectable } from '@nestjs/common';
import { CreateDocumentDto } from './dto/create-document.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { Prisma } from 'generated/prisma/client';

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) { }

  createDocument(createDocumentDto: CreateDocumentDto) {
    return this.prisma.document.create({
      data: {
        name: createDocumentDto.name,
      }
    })
  }

  async findAllDocuments() {
    const documents = await this.prisma.document.findMany({
      orderBy: [
        {
          lastVisitedAt: 'desc'
        }
      ]
    })
    return documents;
  }

  async findDocumentById(id: string) {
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

  async updateDocumentById(id: string, updateDocumentDto: UpdateDocumentDto) {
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

  async updatePreview() {
    const documents = await this.prisma.document.findMany({
      where: {
        isPreviewStale: true,
      },
      select: {
        id: true,
      },
      take: 100,
    });

    for (const document of documents) {
      try {
        await this.prisma.$transaction(
          async (tx) => {
            let preview = "";
            const previewLength = 2000;

            let page = 1;
            const limit = 20;

            while (preview.length < previewLength) {
              const nodes = await tx.operation.findMany({
                where: {
                  documentId: document.id,
                },
                orderBy: {
                  orderKey: 'asc',
                },
                skip: (page - 1) * limit,
                take: limit,
                select: {
                  content: true,
                },
              });

              for (const node of nodes) {
                preview += node.content.slice(0, previewLength - preview.length);

                if (preview.length >= previewLength) break;
              }

              if (nodes.length < limit || preview.length >= previewLength) {
                break;
              }

              page++;
            }

            await tx.document.update({
              where: {
                id: document.id,
              },
              data: {
                preview,
                isPreviewStale: false,
              },
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
        );
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
          continue;
        }
        throw error;
      }
    }
  }

  // remove(id: number) {
  //   return `This action removes a #${id} document`;
  // }
}
