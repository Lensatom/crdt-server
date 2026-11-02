import { UUID } from "crypto";

export class CreateOperationDto {
  id?: UUID;
  userBuffer: string;
  orderKey: string;
  start: number;
  end: number;
  value: string;
  createdAt: Date;
}
