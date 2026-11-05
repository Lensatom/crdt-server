import { randomUUID } from 'crypto';
import type { Request } from 'express';

// Every HTTP response, success or error, has this shape:
//
//   { "success": true,  "data": { ... },  "meta": { ... } }
//   { "success": false, "error": { ... }, "meta": { ... } }
//
// Clients can always check `success` first, then read `data` or `error`.

export interface ResponseMeta {
  requestId: string;
  timestamp: string;
  method: string;
  path: string;
  durationMs?: number;
  count?: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta: ResponseMeta;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    statusCode: number;
    code: string;
    message: string;
    details?: unknown;
  };
  meta: ResponseMeta;
}

// Reuses the caller's `x-request-id` if sent, otherwise makes one. It is stored
// on the request so the interceptor and the exception filter report the same id.
export function getRequestId(request: Request & { requestId?: string }): string {
  if (!request.requestId) {
    const header = request.headers['x-request-id'];
    request.requestId = (Array.isArray(header) ? header[0] : header) || randomUUID();
  }
  return request.requestId;
}

export function buildMeta(request: Request, extra: Partial<ResponseMeta> = {}): ResponseMeta {
  return {
    requestId: getRequestId(request),
    timestamp: new Date().toISOString(),
    method: request.method,
    path: request.originalUrl ?? request.url,
    ...extra,
  };
}
