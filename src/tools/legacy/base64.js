/**
 * Base64 Encoder and Decoder Tool
 * Supports full UTF-8 text encoding and decoding, input validation,
 * and meaningful error messages for malformed input.
 */

import {
  stringToUtf8Bytes,
  utf8BytesToString,
} from '../../core/encoding-utils.js';

export const base64Tool = {
  id: 'base64',
  name: 'Base64',
  category: 'Encoding',
  symbol: '64',
  desc: 'Encode and decode UTF-8 text with standard RFC 4648 Base64.',
  actions: ['Encode', 'Decode'],
  example: 'Engineer. Transform. Build.',
  run: (input, action = 'Encode') => {
    if (typeof input !== 'string') {
      throw new Error('Input must be text.');
    }
    if (!input.trim() && action === 'Decode') {
      return '';
    }

    if (action === 'Encode') {
      const bytes = stringToUtf8Bytes(input);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      return btoa(binary);
    }

    // Decode
    const clean = input.trim().replace(/\s+/g, '');
    let binary;
    try {
      binary = atob(clean);
    } catch {
      throw new Error(
        'Malformed Base64 input. String contains invalid Base64 characters or incorrect padding.',
      );
    }

    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    try {
      return utf8BytesToString(bytes);
    } catch {
      throw new Error(
        'Decoded Base64 data contains an invalid UTF-8 byte sequence.',
      );
    }
  },
};
