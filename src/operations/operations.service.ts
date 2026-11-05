import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { CreateOperationDto } from './dto/create-operation.dto';
import { ClientKafka } from '@nestjs/microservices';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from 'generated/prisma/client';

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

  async findManyByDocumentId(documentId: string) {
    return this.prisma.operation.findMany({
      where: {
        documentId
      },
      orderBy: {
        orderKey: 'asc'
      }
    })
  }

  enqueueOperation(createOperationDto: CreateOperationDto) {
    this.kafka.emit('crdt.operation.created', { key: createOperationDto.documentId, value: createOperationDto });
    return { msg: 'operation created' };
  }

  async applyOperation(createOperationDto: CreateOperationDto) {
    for (const { type, orderKey, start, value, metadata } of createOperationDto.operations) {
      const node = await this.prisma.operation.findFirst({
        where: {
          orderKey,
          documentId: createOperationDto.documentId
        }
      })

      if (type === "insert") {
        if (!node) {
          await this.prisma.operation.create({
            data: {
              orderKey: orderKey,
              content: value,
              documentId: createOperationDto.documentId
            }
          })
        } else {
          const newValue = node.content + value
          await this.prisma.operation.update({
            where: {
              id: node.id
            },
            data: {
              content: newValue
            }
          })
        }
      } else if (type === "insert-between") {
        if (!node) throw new Error(`Node not found for order key: ${orderKey}`)

        const valueBeforeEditPoint = node.content.slice(0, start)
        const valueAfterEditPoint = node.content.slice(start, node.content.length)

        await this.prisma.$transaction(async (tx) => {
          await tx.operation.update({
            where: {
              id: node.id
            },
            data: {
              content: valueBeforeEditPoint
            }
          })
          await tx.operation.create({
            data: {
              orderKey: metadata?.firstNodeOrderKey as string,
              content: value,
              documentId: createOperationDto.documentId
            }
          })
          await tx.operation.create({
            data: {
              orderKey: metadata?.secondNodeOrderKey as string,
              content: valueAfterEditPoint,
              documentId: createOperationDto.documentId
            }
          })
        })
      } else if (type === "delete") {
        if (!node) throw new Error(`Node not found for order key: ${orderKey}`)

        const startPoint = Math.min(start, metadata?.end as number)
        const endPoint = Math.max(start, metadata?.end as number)
        const currentNodeValue = node.content.slice(0, startPoint + 1)
        const secondNodeValue = node.content.slice(endPoint)

        await this.prisma.$transaction(async (tx) => {
          await tx.operation.update({
            where: {
              id: node.id
            },
            data: {
              content: currentNodeValue
            }
          })

          if (secondNodeValue) {
            await tx.operation.create({
              data: {
                orderKey: metadata?.secondOrderKey as string,
                content: secondNodeValue,
                documentId: createOperationDto.documentId
              }
            })
          }
        })
      }
    }

    await this.prisma.document.update({
      where: {
        id: createOperationDto.documentId
      },
      data: {
        updatedAt: new Date(),
        isPreviewStale: true
      }
    })
  }
}
