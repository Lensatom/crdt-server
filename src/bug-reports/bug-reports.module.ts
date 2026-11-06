import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { BugReportsController } from './bug-reports.controller';
import { BugReportsService } from './bug-reports.service';

@Module({
  imports: [
    // At most 5 bug reports per IP every 10 minutes. Extra requests get a 429.
    ThrottlerModule.forRoot([{ ttl: 10 * 60 * 1000, limit: 5 }]),
  ],
  controllers: [BugReportsController],
  providers: [BugReportsService],
})
export class BugReportsModule { }
