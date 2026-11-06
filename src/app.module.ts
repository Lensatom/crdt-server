import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { BugReportsModule } from './bug-reports/bug-reports.module';
import { DocumentsModule } from './documents/documents.module';
import { HealthModule } from './health/health.module';
import { OperationsModule } from './operations/operations.module';
import { PrismaModule } from './prisma/prisma.module';
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  controllers: [AppController],
  providers: [AppService],
  imports: [
    BugReportsModule,
    DocumentsModule,
    HealthModule,
    OperationsModule,
    PrismaModule,
    ScheduleModule.forRoot(),
  ],
})
export class AppModule { }
