import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateBugReportDto } from './dto/create-bug-report.dto';
import { BugReportNotifierService } from './bug-report-notifier.service';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
const MAX_WHAT_HAPPENED_LENGTH = 5000;
const MAX_DOCUMENT_ID_LENGTH = 100;

@Injectable()
export class BugReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifier: BugReportNotifierService,
  ) { }

  async createBugReport(createBugReportDto: CreateBugReportDto) {
    const email = typeof createBugReportDto?.email === 'string' ? createBugReportDto.email.trim() : '';
    const whatHappened =
      typeof createBugReportDto?.whatHappened === 'string' ? createBugReportDto.whatHappened.trim() : '';
    const rawDocumentId = createBugReportDto?.documentId;
    const documentId = typeof rawDocumentId === 'string' ? rawDocumentId.trim() : '';

    // Thrown errors become a 400 response through AllExceptionsFilter.
    const problems: string[] = [];
    // email is optional; an empty value counts as not provided.
    if (email && (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email))) {
      problems.push('email must be a valid email address');
    }
    if (!whatHappened) {
      problems.push('whatHappened is required');
    } else if (whatHappened.length > MAX_WHAT_HAPPENED_LENGTH) {
      problems.push(`whatHappened must be at most ${MAX_WHAT_HAPPENED_LENGTH} characters`);
    }
    // documentId is optional, but if sent it must be a non-empty string.
    if (rawDocumentId !== undefined && rawDocumentId !== null) {
      if (!documentId) {
        problems.push('documentId must be a non-empty string');
      } else if (documentId.length > MAX_DOCUMENT_ID_LENGTH) {
        problems.push(`documentId must be at most ${MAX_DOCUMENT_ID_LENGTH} characters`);
      }
    }
    if (problems.length) {
      throw new BadRequestException(problems);
    }

    const bugReport = await this.prisma.bugReport.create({
      data: {
        email: email || null,
        whatHappened,
        documentId: documentId || null,
      },
    });

    // Not awaited, so the client gets its response without waiting on the mail server.
    void this.notifier.notify(bugReport);

    return bugReport;
  }
}
