import { Injectable, Logger } from '@nestjs/common';
import { createTransport, Transporter } from 'nodemailer';
import { bugReportMailConfig, MailConfig } from 'src/config/env';

type BugReportForMail = {
  id: string;
  email: string | null;
  whatHappened: string;
  documentId: string | null;
  createdAt: Date;
};

@Injectable()
export class BugReportNotifierService {
  private readonly logger = new Logger(BugReportNotifierService.name);
  private readonly config: MailConfig | null = bugReportMailConfig();
  private readonly transporter: Transporter | null = this.config
    ? createTransport({
        host: this.config.host,
        port: this.config.port,
        secure: this.config.secure,
        auth: this.config.user
          ? { user: this.config.user, pass: this.config.pass }
          : undefined,
      })
    : null;

  constructor() {
    if (!this.config) {
      this.logger.warn(
        'Bug report emails are off: set SMTP_HOST and BUG_REPORT_NOTIFY_EMAIL to turn them on',
      );
    }
  }

  // Never throws: a mail problem should not fail the bug report itself.
  async notify(report: BugReportForMail): Promise<void> {
    if (!this.config || !this.transporter) return;

    const firstLine = report.whatHappened.split('\n')[0].slice(0, 60);
    const text = [
      `New bug report ${report.id}`,
      '',
      `From: ${report.email ?? '(no email given)'}`,
      `Document: ${report.documentId ?? '(none)'}`,
      `Submitted: ${report.createdAt.toISOString()}`,
      '',
      'What happened:',
      report.whatHappened,
    ].join('\n');

    try {
      await this.transporter.sendMail({
        from: this.config.from,
        to: this.config.to,
        // Replying to the notification goes straight to the reporter.
        replyTo: report.email ?? undefined,
        subject: `Bug report: ${firstLine}`,
        text,
      });
    } catch (error) {
      this.logger.error(
        `Could not send email for bug report ${report.id}`,
        error instanceof Error ? error.stack : error,
      );
    }
  }
}
