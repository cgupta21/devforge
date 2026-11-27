/**
 * Random Cryptographic Token Generator Tool
 * Generates cryptographically secure random tokens via crypto.getRandomValues.
 * Supports Hex, Base64, and Base64URL formats with entropy calculation.
 */

import { formatBytesOutput } from '../../core/crypto-utils.js';
import { base64ToBase64Url } from '../encoding/base64url.js';

export const randomTokenTool = {
  id: 'random-token',
  name: 'Random Token Generator',
  category: 'Generators',
  symbol: '🎲',
  desc: 'Generate cryptographically secure random byte tokens in Hex, Base64, or Base64URL.',
  actions: ['Generate Tokens'],
  example: '5',
  options: [
    {
      id: 'bytes',
      label: 'Byte Length',
      type: 'select',
      choices: ['16 (128-bit)', '24 (192-bit)', '32 (256-bit)', '64 (512-bit)'],
      default: '32 (256-bit)',
    },
    {
      id: 'format',
      label: 'Format',
      type: 'select',
      choices: ['Hex', 'Base64URL', 'Base64'],
      default: 'Hex',
    },
    {
      id: 'count',
      label: 'Count',
      type: 'select',
      choices: ['1', '5', '10', '25'],
      default: '5',
    },
  ],
  run: (input, action = 'Generate Tokens', options = {}) => {
    const rawBytes =
      options.byteLength !== undefined
        ? options.byteLength
        : options.bytes || '32';
    const byteMatch = String(rawBytes).match(/^\d+/);
    const numBytes = byteMatch ? parseInt(byteMatch[0], 10) : 32;

    if (numBytes < 4 || numBytes > 1024) {
      throw new Error('Byte length must be between 4 and 1024 bytes.');
    }

    let count = options.count !== undefined ? Number(options.count) : 5;
    if (input && Number.isInteger(Number(input.trim()))) {
      count = Number(input.trim());
    }
    if (count < 1 || count > 100) {
      throw new Error('Count must be between 1 and 100.');
    }

    const fmt = String(options.format || 'Hex').toLowerCase();
    const tokens = [];

    for (let i = 0; i < count; i++) {
      const buffer = new Uint8Array(numBytes);
      crypto.getRandomValues(buffer);

      if (fmt === 'base64url') {
        const b64 = formatBytesOutput(buffer, 'base64');
        tokens.push(base64ToBase64Url(b64, false));
      } else if (fmt === 'base64') {
        tokens.push(formatBytesOutput(buffer, 'base64'));
      } else {
        tokens.push(formatBytesOutput(buffer, 'hex'));
      }
    }

    return tokens.join('\n');
  },
};
