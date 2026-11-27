/**
 * HMAC Generator Tool
 * Generates Hash-based Message Authentication Codes using HMAC-SHA-256,
 * HMAC-SHA-384, or HMAC-SHA-512 via native Web Crypto.
 */

import {
  computeHmac,
  parseKeyBytes,
  formatBytesOutput,
} from '../../core/crypto-utils.js';
import { stringToUtf8Bytes } from '../../core/encoding-utils.js';

export const hmacGeneratorTool = {
  id: 'hmac-generator',
  name: 'HMAC Generator',
  category: 'Security',
  symbol: 'HMAC',
  desc: 'Generate cryptographic HMAC signatures using SHA-256, SHA-384, or SHA-512.',
  actions: ['Generate HMAC'],
  example: JSON.stringify(
    {
      message: 'DevForge Authenticated Payload',
      secretKey: 'devforge_shared_secret_key_2026',
      keyFormat: 'utf8',
      algorithm: 'SHA-256',
    },
    null,
    2,
  ),
  options: [
    {
      id: 'algorithm',
      label: 'Algorithm',
      type: 'select',
      choices: ['SHA-256', 'SHA-384', 'SHA-512'],
      default: 'SHA-256',
    },
    {
      id: 'outputFormat',
      label: 'Output Format',
      type: 'select',
      choices: ['Hex (lowercase)', 'Hex (UPPERCASE)', 'Base64'],
      default: 'Hex (lowercase)',
    },
  ],
  run: async (input, action = 'Generate HMAC', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter message and secret key.');
    }

    let message = input;
    let secret = options.secretKey || options.secret || '';
    let keyFormat = options.keyFormat || 'utf8';
    let algo = options.algorithm || 'SHA-256';
    let outputFormat = options.outputFormat || 'hex';

    if (input.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(input);
        if (parsed && typeof parsed === 'object') {
          if (parsed.message !== undefined) message = parsed.message;
          if (parsed.secretKey !== undefined) secret = parsed.secretKey;
          if (parsed.keyFormat) keyFormat = parsed.keyFormat;
          if (parsed.algorithm) algo = parsed.algorithm;
          if (parsed.outputFormat) outputFormat = parsed.outputFormat;
        }
      } catch {
        // Plain text fallback
      }
    }

    if (!secret) {
      throw new Error('Secret key is required to generate an HMAC.');
    }

    const keyBytes = parseKeyBytes(secret, keyFormat);
    const dataBytes = stringToUtf8Bytes(message);
    const hmacBytes = await computeHmac(algo, keyBytes, dataBytes);

    const fmt =
      options.outputFormat === 'Hex (UPPERCASE)' ||
      options.outputFormat === 'hex-upper'
        ? 'hex-upper'
        : options.outputFormat === 'Base64' || options.outputFormat === 'base64'
          ? 'base64'
          : 'hex';

    return formatBytesOutput(hmacBytes, fmt);
  },
};
