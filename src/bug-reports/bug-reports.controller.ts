import { Body, Controller, Post } from '@nestjs/common';
import { BugReportsService } from './bug-reports.service';
import { CreateBugReportDto } from './dto/create-bug-report.dto';

@Controller('bug-reports')
export class BugReportsController {
  constructor(private readonly bugReportsService: BugReportsService) { }

  @Post()
  createBugReport(@Body() createBugReportDto: CreateBugReportDto) {
    return this.bugReportsService.createBugReport(createBugReportDto);
  }
}
