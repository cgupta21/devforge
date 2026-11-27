/**
 * Base58 Encoder and Decoder Tool
 * Uses the Bitcoin Base58 alphabet: 123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz
 * Preserves leading zero bytes (represented as '1's) and supports full UTF-8.
 * NOTE: Base58 is an encoding scheme, distinct from Base58Check which includes a 4-byte checksum.
 */

import {
  stringToUtf8Bytes,
  utf8BytesToString,
} from '../../core/encoding-utils.js';

const B58_ALPHABET =
  '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const B58_MAP = new Map();
for (let i = 0; i < B58_ALPHABET.length; i++) {
  B58_MAP.set(B58_ALPHABET[i], BigInt(i));
}

export function encodeBase58(bytes) {
  if (bytes.length === 0) return '';

  // Count leading zero bytes
  let leadingZeros = 0;
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === 0) leadingZeros++;
    else break;
  }

  // Convert remaining bytes to BigInt
  let num = 0n;
  for (let i = 0; i < bytes.length; i++) {
    num = (num << 8n) + BigInt(bytes[i]);
  }

  // Convert BigInt to Base58 characters
  let encoded = '';
  while (num > 0n) {
    const remainder = num % 58n;
    num = num / 58n;
    encoded = B58_ALPHABET[Number(remainder)] + encoded;
  }

  // Prepend '1' for each leading zero byte
  return '1'.repeat(leadingZeros) + encoded;
}

export function decodeBase58(str) {
  const clean = str.trim();
  if (!clean) return new Uint8Array(0);

  // Count leading '1's
  let leadingZeros = 0;
  for (let i = 0; i < clean.length; i++) {
    if (clean[i] === '1') leadingZeros++;
    else break;
  }

  // Convert Base58 string to BigInt
  let num = 0n;
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    const val = B58_MAP.get(char);
    if (val === undefined) {
      throw new Error(
        `Invalid Base58 character '${char}' at index ${i}. Base58 does not permit 0, O, I, or l.`,
      );
    }
    num = num * 58n + val;
  }

  // Convert BigInt back to bytes
  const hex = num.toString(16);
  const paddedHex = hex.length % 2 !== 0 ? '0' + hex : hex;
  const numBytes =
    num === 0n
      ? []
      : Array.from(paddedHex.match(/.{2}/g) || [], (h) => parseInt(h, 16));

  const result = new Uint8Array(leadingZeros + numBytes.length);
  // Leading zero bytes are already 0 in typed array
  result.set(numBytes, leadingZeros);

  return result;
}

export const base58Tool = {
  id: 'base58',
  name: 'Base58 Encoder/Decoder',
  category: 'Encoding',
  symbol: '58',
  desc: 'Bitcoin Base58 encoding and decoding with leading zero byte preservation.',
  actions: ['Encode', 'Decode'],
  example: 'DevForge 2026',
  run: (input, action = 'Encode') => {
    if (typeof input !== 'string') throw new Error('Input must be a string.');
    if (!input.trim() && action === 'Decode') return '';

    if (action === 'Encode') {
      const bytes = stringToUtf8Bytes(input);
      return encodeBase58(bytes);
    }

    // Decode
    const bytes = decodeBase58(input);
    return utf8BytesToString(bytes);
  },
};
