// A user's caret: `index` characters into the node `orderKey`.
export interface CursorDto {
  orderKey: string;
  index: number;
  name: string;
  color: string;
}

// Sent to other clients when someone's caret moves. `cursor: null` means it's hidden (they left the editor).
export interface CursorUpdatedEvent {
  clientId: string;
  cursor: CursorDto | null;
}

// Rejects anything malformed, so one bad client can't break rendering for everyone else.
export function parseCursor(body: unknown): CursorDto | null {
  if (!body || typeof body !== 'object') return null;
  const { orderKey, index, name, color } = body as Record<string, unknown>;
  if (typeof orderKey !== 'string' || !orderKey || orderKey.length > 256) return null;
  if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) return null;
  if (typeof name !== 'string' || !name.trim() || name.length > 40) return null;
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) return null;
  return { orderKey, index, name: name.trim(), color };
}
