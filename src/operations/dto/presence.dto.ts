export interface PresenceDto {
  animal: string;
  color: string;
}

export interface PresenceUser extends PresenceDto {
  clientId: string;
}

export function parsePresence(body: unknown): PresenceDto | null {
  if (!body || typeof body !== 'object') return null;
  const { animal, color } = body as Record<string, unknown>;
  if (typeof animal !== 'string' || !/^[a-z-]{1,32}$/.test(animal)) return null;
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) return null;
  return { animal, color };
}
