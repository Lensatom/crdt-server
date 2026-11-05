import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { DocumentsService } from './documents.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { Cron, CronExpression } from '@nestjs/schedule';

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) { }

  @Post()
  createDocument(@Body() createDocumentDto: CreateDocumentDto) {
    return this.documentsService.createDocument(createDocumentDto);
  }

  @Get()
  findAllDocuments() {
    return this.documentsService.findAllDocuments();
  }

  @Get(':id')
  findDocumentById(@Param('id') id: string) {
    return this.documentsService.findDocumentById(id);
  }

  @Patch(':id')
  updateDocumentById(@Param('id') id: string, @Body() updateDocumentDto: UpdateDocumentDto) {
    return this.documentsService.updateDocumentById(id, updateDocumentDto);
  }

  @Cron(CronExpression.EVERY_10_SECONDS, { waitForCompletion: true })
  async updatePreview() {
    return this.documentsService.updatePreview();
  }

  // @Delete(':id')
  // remove(@Param('id') id: string) {
  //   return this.documentsService.remove(+id);
  // }
}
