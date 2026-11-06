import { UUID } from "crypto";

export class CreateOperationDto {
  // Client-generated id for this batch. A retry reuses it, so the server can skip duplicates.
  batchId?: string;
  userBuffer: string;
  documentId: string;
  operations: {
    id?: UUID;
    type: string;
    orderKey: string;
    start: number;
    value: string;
    metadata?: Record<string, unknown>
    createdAt: Date;
  }[]
}

// Acknowledgement sent back for every `createOperation` message.
export type CreateOperationAck =
  | { ok: true }
  // `retryable: false` means sending the same batch again will fail the same way.
  | { ok: false; error: string; retryable: boolean };
