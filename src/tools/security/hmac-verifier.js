/**
 * HMAC Verifier Tool
 * Verifies an HMAC signature against a message and secret key using
 * timing-safe SubtleCrypto.verify.
 */

import { verifyHmac, parseKeyBytes } from '../../core/crypto-utils.js';
import { stringToUtf8Bytes, hexToBytes } from '../../core/encoding-utils.js';

export const hmacVerifierTool = {
  id: 'hmac-verifier',
  name: 'HMAC Verifier',
  category: 'Security',
  symbol: '✓HMAC',
  desc: 'Verify message authenticity using timing-safe HMAC verification via Web Crypto.',
  actions: ['Verify HMAC'],
  example: JSON.stringify(
    {
      message: 'DevForge Authenticated Payload',
      secretKey: 'devforge_shared_secret_key_2026',
      signature:
        'c40212f4625b1f9b319e6f3eb1492ba6d0130dbd216ad2f0c72c9a9f2438676b',
      signatureFormat: 'hex',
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
  run: async (input, action = 'Verify HMAC', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error(
        'Input is empty. Enter message, secretKey, and signature.',
      );
    }

    let message = input;
    let secret = options.secretKey || options.secret || '';
    let sigStr = options.signature || '';
    let sigFormat = options.signatureFormat || 'hex';
    let keyFormat = options.keyFormat || 'utf8';
    let algo = options.algorithm || 'SHA-256';

    if (input.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(input);
        if (parsed && typeof parsed === 'object') {
          if (parsed.message !== undefined) message = parsed.message;
          if (parsed.secretKey !== undefined) secret = parsed.secretKey;
          if (parsed.signature !== undefined) sigStr = parsed.signature;
          if (parsed.signatureFormat) sigFormat = parsed.signatureFormat;
          if (parsed.keyFormat) keyFormat = parsed.keyFormat;
          if (parsed.algorithm) algo = parsed.algorithm;
        }
      } catch {
        // Plain text fallback
      }
    }

    if (!secret || !sigStr) {
      throw new Error(
        'Both secretKey and signature are required for verification.',
      );
    }

    const keyBytes = parseKeyBytes(secret, keyFormat);
    const dataBytes = stringToUtf8Bytes(message);

    // Decode signature
    let signatureBytes;
    if (sigFormat === 'base64') {
      try {
        const clean = sigStr.trim().replace(/\s+/g, '');
        if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean) || clean.length % 4 === 1) {
          throw new Error('Invalid Base64 signature format.');
        }
        const binary = atob(clean);
        signatureBytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      } catch (err) {
        throw new Error(
          err?.message === 'Invalid Base64 signature format.'
            ? err.message
            : 'Invalid Base64 signature format.',
        );
      }
    } else {
      signatureBytes = hexToBytes(sigStr);
    }

    const isValid = await verifyHmac(algo, keyBytes, dataBytes, signatureBytes);

    return JSON.stringify(
      {
        algorithm: `HMAC-${algo}`,
        valid: isValid,
        status: isValid ? 'AUTHENTIC' : 'INVALID',
        verificationStatus: isValid
          ? 'VERIFIED (Signature is authentic)'
          : 'INVALID (Signature does not match message and key)',
      },
      null,
      2,
    );
  },
};
