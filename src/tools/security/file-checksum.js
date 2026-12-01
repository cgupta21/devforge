/**
 * File Checksum Calculator Tool
 * Calculates SHA-256, SHA-384, or SHA-512 checksums for local text/file contents
 * and verifies matching against an expected checksum.
 */

import { computeDigest, formatBytesOutput } from '../../core/crypto-utils.js';
import { stringToUtf8Bytes } from '../../core/encoding-utils.js';
import { formatBytes } from '../../core/file-utils.js';

export const fileChecksumTool = {
  id: 'file-checksum',
  name: 'File Checksum Calculator',
  category: 'Security',
  symbol: '✓#',
  desc: 'Compute SHA-256, SHA-384, or SHA-512 checksums and verify against an expected hash.',
  actions: ['Calculate Checksum'],
  example: JSON.stringify(
    {
      content: 'DevForge Release Asset v4.0.0\nSigned Build Output',
      expectedChecksum: '',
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
  ],
  run: async (input, action = 'Calculate Checksum', options = {}) => {
    if (!input && !(options && options.rawBytes)) {
      throw new Error('Input is empty. Enter data or JSON payload.');
    }

    let dataBytes;
    let expected = options.expectedChecksum || '';
    let algo = options.algorithm || 'SHA-256';

    if (options.rawBytes instanceof Uint8Array) {
      dataBytes = options.rawBytes;
    } else if (input instanceof Uint8Array) {
      dataBytes = input;
    } else if (typeof input === 'string') {
      let content = input;
      if (input.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(input);
          if (parsed && typeof parsed === 'object') {
            if ('content' in parsed) content = parsed.content;
            if ('expectedChecksum' in parsed)
              expected = parsed.expectedChecksum.trim();
            if ('algorithm' in parsed) algo = parsed.algorithm;
          }
        } catch {
          // Input is plain text data
        }
      }
      dataBytes = stringToUtf8Bytes(content);
    } else {
      throw new Error('Unsupported input type for checksum calculation.');
    }

    const hashBytes = await computeDigest(algo, dataBytes);
    const calculated = formatBytesOutput(hashBytes, 'hex');

    const normalizedExpected = expected
      .trim()
      .replace(/^0x/i, '')
      .replace(/\s+|:/g, '');
    if (normalizedExpected && !/^[0-9a-fA-F]+$/.test(normalizedExpected)) {
      throw new Error(
        'Invalid expected checksum format. Provide a hexadecimal checksum value.',
      );
    }

    const matches = normalizedExpected
      ? calculated.toLowerCase() === normalizedExpected.toLowerCase()
      : null;

    const result = {
      algorithm: algo,
      byteCount: dataBytes.length,
      fileSize: formatBytes(dataBytes.length),
      checksum: calculated,
      calculated,
      expected: expected || 'None provided',
      verificationStatus:
        matches === null
          ? 'Checksum calculated'
          : matches
            ? 'MATCH (Checksum matches expected value)'
            : 'MISMATCH (Calculated checksum does NOT match expected value)',
      isMatch: matches,
      match: matches,
      status: matches === null ? 'CALCULATED' : matches ? 'MATCH' : 'MISMATCH',
    };

    return JSON.stringify(result, null, 2);
  },
};
