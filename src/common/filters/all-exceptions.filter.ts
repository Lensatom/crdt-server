import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from 'generated/prisma/client';
import { ApiErrorResponse, buildMeta } from '../response/api-response';

type ErrorInfo = ApiErrorResponse['error'];

// The app's error boundary for HTTP. Any error thrown in a controller, service,
// pipe or guard during a request ends up here and becomes a consistent JSON
// error response, instead of a crash or a leaked stack trace.
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const error = this.toErrorInfo(exception);
    const meta = buildMeta(request);

    // 5xx means a bug or outage on our side: log the full error with the request id.
    // 4xx means the client sent something wrong: a short warning is enough.
    if (error.statusCode >= 500) {
      this.logger.error(
        `[${meta.requestId}] ${meta.method} ${meta.path} -> ${error.statusCode}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(`[${meta.requestId}] ${meta.method} ${meta.path} -> ${error.statusCode} ${error.message}`);
    }

    const body: ApiErrorResponse = { success: false, error, meta };
    response.setHeader('x-request-id', meta.requestId);
    response.status(error.statusCode).json(body);
  }

  private toErrorInfo(exception: unknown): ErrorInfo {
    // 1. Errors we throw on purpose, e.g. `throw new NotFoundException(...)`.
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const res = exception.getResponse();
      const message =
        typeof res === 'string'
          ? res
          : Array.isArray((res as any).message)
            ? (res as any).message.join(', ')
            : ((res as any).message ?? exception.message);

      return {
        statusCode,
        code: HttpStatus[statusCode] ?? 'HTTP_ERROR',
        message,
        details: typeof res === 'object' && Array.isArray((res as any).message) ? (res as any).message : undefined,
      };
    }

    // 2. Known database errors, mapped to the HTTP status they mean.
    //    Full code list: https://www.prisma.io/docs/orm/reference/error-reference
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2025':
          return { statusCode: HttpStatus.NOT_FOUND, code: 'NOT_FOUND', message: 'Record not found' };
        case 'P2002':
          return { statusCode: HttpStatus.CONFLICT, code: 'CONFLICT', message: 'Record already exists' };
        case 'P2034':
          return { statusCode: HttpStatus.CONFLICT, code: 'WRITE_CONFLICT', message: 'Concurrent update, please retry' };
      }
    }

    // 3. Anything else is unexpected. Never send internal details to the client.
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Something went wrong',
    };
  }
}
