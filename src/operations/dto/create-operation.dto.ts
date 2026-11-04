import { UUID } from "crypto";

export class CreateOperationDto {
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
