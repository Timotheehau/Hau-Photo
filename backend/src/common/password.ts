import { argon2id, hash, verify } from 'argon2';

/** Argon2id avec les paramètres par défaut de la librairie (64 Mio, 3 itérations). */
export const hashPassword = (password: string) => hash(password, { type: argon2id });

/** Hash factice : vérifier un mot de passe prend le même temps, que la cible existe ou non. */
const dummyHash = hashPassword('timing-attack-protection');

export async function verifyPassword(digest: string | null | undefined, password: string) {
  const ok = await verify(digest ?? (await dummyHash), password);
  return Boolean(digest) && ok;
}
