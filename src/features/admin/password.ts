import { getRandomValues } from 'expo-crypto';

/** Same unambiguous alphabet as the server (no 0/O/1/l/I). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
export const MIN_PASSWORD = 10;
const GENERATED_LENGTH = 14;

/** Secure random password via the platform CSPRNG (expo-crypto), with rejection sampling. */
export function generatePassword(length = GENERATED_LENGTH): string {
  const limit = 256 - (256 % ALPHABET.length);
  let out = '';
  while (out.length < length) {
    const bytes = getRandomValues(new Uint8Array(length * 2));
    for (const byte of bytes) {
      if (byte < limit && out.length < length) out += ALPHABET[byte % ALPHABET.length];
    }
  }
  return out;
}

/** Login IDs the form accepts: the same rule as the database and the Edge Function. */
export { LOGIN_ID_PATTERN, isLoginId } from '@/config/auth';
