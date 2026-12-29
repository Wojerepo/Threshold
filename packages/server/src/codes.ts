import { randomInt } from 'node:crypto';
/** No 0/O, 1/I/L, 2/Z, 5/S, 8/B, U/V: codes get read aloud over a bad radio. */
export const CODE_ALPHABET = 'ACDEFGHJKMNPQRTWXY34679';
export const CODE_LENGTH = 5;
export function roomCode(taken: (code: string) => boolean): string {
  for (let tries = 0; tries < 1000; tries++) {
    let s = '';
    for (let i = 0; i < CODE_LENGTH; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    if (!taken(s)) return s;
  }
  throw new Error('No free room code');
}
