/**
 * Base64URL Encoder and Decoder Tool (RFC 4648)
 * URL-safe Base64: replaces '+' with '-' and '/' with '_'.
 * Optional padding ('='), UTF-8 support, and standard Base64 conversion.
 * NOTE: Base64URL is an encoding format, NOT encryption.
 */

import {
  stringToUtf8Bytes,
  utf8BytesToString,
} from '../../core/encoding-utils.js';

export function base64ToBase64Url(b64, padding = false) {
  let url = b64.replace(/\+/g, '-').replace(/\//g, '_');
  if (!padding) {
    url = url.replace(/=+$/, '');
  }
  return url;
}

export function base64UrlToBase64(b64url) {
  let b64 = b64url.trim().replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) {
    b64 += '=';
  }
  return b64;
}

export const base64UrlTool = {
  id: 'base64url',
  name: 'Base64URL Encoder/Decoder',
  category: 'Encoding',
  symbol: '64_',
  desc: 'URL-safe Base64 (RFC 4648) encoder and decoder with optional padding and UTF-8 support.',
  actions: ['Encode', 'Decode', 'Standard to Base64URL'],
  example: 'DevForge & Special / URL + Params?',
  options: [
    {
      id: 'padding',
      label: 'Include Padding (=)',
      type: 'checkbox',
      default: false,
    },
  ],
  run: (input, action = 'Encode', options = {}) => {
    if (typeof input !== 'string') throw new Error('Input must be text.');
    if (!input.trim()) return '';

    const withPadding = Boolean(options.padding);

    if (action === 'Standard to Base64URL') {
      return base64ToBase64Url(input.trim(), withPadding);
    }

    if (action === 'Encode') {
      const bytes = stringToUtf8Bytes(input);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const standardB64 = btoa(binary);
      return base64ToBase64Url(standardB64, withPadding);
    }

    // Decode Base64URL to UTF-8
    const standardB64 = base64UrlToBase64(input);
    let binary;
    try {
      binary = atob(standardB64);
    } catch {
      throw new Error('Malformed Base64URL input. Failed to decode.');
    }

    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return utf8BytesToString(bytes);
  },
};
