import { randomInt } from 'node:crypto';

// Crockford-style alphabet without ambiguous characters (0/O, 1/I/L).
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function randomCode(length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

const yymmdd = (d: Date) => d.toISOString().slice(2, 10).replace(/-/g, '');

/** Human-friendly order number, e.g. KS-261225-7QF3KD. */
export const newOrderNumber = (now = new Date()) => `KS-${yymmdd(now)}-${randomCode(6)}`;

/** Production batch number, e.g. PB-261225-9XK2. */
export const newBatchNumber = (now = new Date()) => `PB-${yymmdd(now)}-${randomCode(5)}`;
