import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateBugReportDto } from './dto/create-bug-report.dto';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
const MAX_WHAT_HAPPENED_LENGTH = 5000;

@Injectable()
export class BugReportsService {
  constructor(private readonly prisma: PrismaService) { }

  createBugReport(createBugReportDto: CreateBugReportDto) {
    const email = typeof createBugReportDto?.email === 'string' ? createBugReportDto.email.trim() : '';
    const whatHappened =
      typeof createBugReportDto?.whatHappened === 'string' ? createBugReportDto.whatHappened.trim() : '';

    // Thrown errors become a 400 response through AllExceptionsFilter.
    const problems: string[] = [];
    if (!email || email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
      problems.push('email must be a valid email address');
    }
    if (!whatHappened) {
      problems.push('whatHappened is required');
    } else if (whatHappened.length > MAX_WHAT_HAPPENED_LENGTH) {
      problems.push(`whatHappened must be at most ${MAX_WHAT_HAPPENED_LENGTH} characters`);
    }
    if (problems.length) {
      throw new BadRequestException(problems);
    }

    return this.prisma.bugReport.create({
      data: {
        email,
        whatHappened,
      },
    });
  }
}
