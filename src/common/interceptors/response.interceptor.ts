import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, map } from 'rxjs';
import { ApiSuccessResponse, buildMeta } from '../response/api-response';

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiSuccessResponse<T>> {
  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ApiSuccessResponse<T>> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const startedAt = Date.now();

    return next.handle().pipe(
      map((data) => {
        const meta = buildMeta(request, {
          durationMs: Date.now() - startedAt,
          ...(Array.isArray(data) ? { count: data.length } : {}),
        });
        response.setHeader('x-request-id', meta.requestId);

        return { success: true, data: data ?? (null as T), meta };
      }),
    );
  }
}
