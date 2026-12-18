import { createHash, randomBytes } from 'node:crypto';

/** Jeton opaque aléatoire (256 bits), encodé pour URL. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** Les jetons opaques sont stockés hachés : une fuite de la base ne les expose pas. */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
