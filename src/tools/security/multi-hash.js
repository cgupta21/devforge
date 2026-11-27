/**
 * Multi-Hash Generator Tool
 * Generates SHA-1 (labeled legacy), SHA-256, SHA-384, and SHA-512 hashes
 * in lowercase hex, uppercase hex, or Base64 format.
 */

import { computeDigest, formatBytesOutput } from '../../core/crypto-utils.js';
import { stringToUtf8Bytes } from '../../core/encoding-utils.js';

export const multiHashTool = {
  id: 'multi-hash',
  name: 'Multi-Hash Generator',
  category: 'Security',
  symbol: '#*',
  desc: 'Generate SHA-1, SHA-256, SHA-384, and SHA-512 cryptographic hashes with hex and Base64 output.',
  actions: ['Compute Hashes'],
  example: 'DevForge 2026 — Security and Cryptography',
  options: [
    {
      id: 'format',
      label: 'Output Format',
      type: 'select',
      choices: ['Hex (lowercase)', 'Hex (UPPERCASE)', 'Base64'],
      default: 'Hex (lowercase)',
    },
  ],
  run: async (input, action = 'Compute Hashes', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter text to hash.');
    }

    const dataBytes = stringToUtf8Bytes(input);
    const fmt =
      options.format === 'Hex (UPPERCASE)'
        ? 'hex-upper'
        : options.format === 'Base64' || options.format === 'base64'
          ? 'base64'
          : 'hex';

    const [sha1Bytes, sha256Bytes, sha384Bytes, sha512Bytes] =
      await Promise.all([
        computeDigest('SHA-1', dataBytes),
        computeDigest('SHA-256', dataBytes),
        computeDigest('SHA-384', dataBytes),
        computeDigest('SHA-512', dataBytes),
      ]);

    const sha1Digest = formatBytesOutput(sha1Bytes, fmt);
    const sha256Digest = formatBytesOutput(sha256Bytes, fmt);
    const sha384Digest = formatBytesOutput(sha384Bytes, fmt);
    const sha512Digest = formatBytesOutput(sha512Bytes, fmt);

    const result = {
      inputLength: input.length,
      byteCount: dataBytes.length,
      format: options.format || 'Hex (lowercase)',
      legacy: {
        sha1: {
          algorithm: 'SHA-1',
          warning:
            'Legacy and insecure for collision-resistant security applications.',
          digest: sha1Digest,
        },
      },
      secure: {
        sha256: {
          algorithm: 'SHA-256',
          digest: sha256Digest,
        },
        sha384: {
          algorithm: 'SHA-384',
          digest: sha384Digest,
        },
        sha512: {
          algorithm: 'SHA-512',
          digest: sha512Digest,
        },
      },
      hashes: {
        'SHA-256': sha256Digest,
        'SHA-384': sha384Digest,
        'SHA-512': sha512Digest,
        'SHA-1 (Legacy / Insecure for collisions)': sha1Digest,
      },
    };

    return JSON.stringify(result, null, 2);
  },
};
