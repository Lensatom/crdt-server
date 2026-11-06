import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { BugReportsService } from './bug-reports.service';
import { CreateBugReportDto } from './dto/create-bug-report.dto';

@Controller('bug-reports')
@UseGuards(ThrottlerGuard)
export class BugReportsController {
  constructor(private readonly bugReportsService: BugReportsService) { }

  @Post()
  createBugReport(@Body() createBugReportDto: CreateBugReportDto) {
    return this.bugReportsService.createBugReport(createBugReportDto);
  }
}
