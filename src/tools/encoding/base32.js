/**
 * Base32 Encoder and Decoder Tool (RFC 4648)
 * Standard Base32 alphabet: ABCDEFGHIJKLMNOPQRSTUVWXYZ234567
 * Supports UTF-8, case-insensitive decoding, optional padding, and validation.
 */

import {
  stringToUtf8Bytes,
  utf8BytesToString,
} from '../../core/encoding-utils.js';

const B32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const B32_MAP = new Map();
for (let i = 0; i < B32_ALPHABET.length; i++) {
  B32_MAP.set(B32_ALPHABET[i], i);
}

export function encodeBase32(bytes, padding = true) {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;

    while (bits >= 5) {
      output += B32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += B32_ALPHABET[(value << (5 - bits)) & 31];
  }

  if (padding) {
    while (output.length % 8 !== 0) {
      output += '=';
    }
  }

  return output;
}

export function decodeBase32(str) {
  const clean = str.trim().toUpperCase().replace(/=+$/, '');
  if (!clean) return new Uint8Array(0);

  let bits = 0;
  let value = 0;
  const result = [];

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    if (!B32_MAP.has(char)) {
      throw new Error(
        `Invalid Base32 character '${char}' at index ${i}. Base32 alphabet only permits A-Z and 2-7.`,
      );
    }

    value = (value << 5) | B32_MAP.get(char);
    bits += 5;

    if (bits >= 8) {
      result.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return new Uint8Array(result);
}

export const base32Tool = {
  id: 'base32',
  name: 'Base32 Encoder/Decoder',
  category: 'Encoding',
  symbol: '32',
  desc: 'Encode and decode standard RFC 4648 Base32 with optional padding and UTF-8 support.',
  actions: ['Encode', 'Decode'],
  example: 'foobar',
  options: [
    {
      id: 'padding',
      label: 'Include Padding (=)',
      type: 'checkbox',
      default: true,
    },
  ],
  run: (input, action = 'Encode', options = {}) => {
    if (typeof input !== 'string') throw new Error('Input must be a string.');
    if (!input.trim() && action === 'Decode') return '';

    if (action === 'Encode') {
      const bytes = stringToUtf8Bytes(input);
      const padding = options.padding !== false;
      return encodeBase32(bytes, padding);
    }

    // Decode
    const bytes = decodeBase32(input);
    return utf8BytesToString(bytes);
  },
};
