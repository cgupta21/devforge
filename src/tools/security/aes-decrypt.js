/**
 * AES-256-GCM Authenticated Decryption Tool
 * Decrypts and authenticates the DevForge versioned AES-GCM envelope.
 * Verifies the GCM authentication tag; never returns unauthenticated or corrupted plaintext.
 */

import {
  deriveKeyFromPassword,
  decryptAesGcm,
} from '../../core/crypto-utils.js';
import { utf8BytesToString } from '../../core/encoding-utils.js';

export const aesDecryptTool = {
  id: 'aes-decrypt',
  name: 'AES Decryption (AES-256-GCM)',
  category: 'Security',
  symbol: '🔓',
  desc: 'Decrypt DevForge AES-256-GCM envelopes with authenticated tag verification.',
  actions: ['Decrypt'],
  example: JSON.stringify(
    {
      envelope: {
        devforge: 'AES-256-GCM-ENVELOPE',
        version: 1,
        kdf: {
          algorithm: 'PBKDF2-HMAC-SHA-256',
          iterations: 100000,
          salt: 'eW91clJhbmRvbVNhbHQxNkJ5dGVz',
        },
        cipher: {
          algorithm: 'AES-256-GCM',
          iv: 'eW91ckl2MTJCeXRlcw==',
          tagLength: 128,
          ciphertext: 'sampleEncryptedPayloadBase64',
        },
      },
      password: 'StrongUserPassword2026!',
    },
    null,
    2,
  ),
  run: async (input, action = 'Decrypt', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter envelope and password JSON.');
    }

    let envelope = null;
    let password = options.password || options.passphrase || '';

    try {
      const parsed = JSON.parse(input);
      if (parsed && typeof parsed === 'object') {
        if ('devforge' in parsed) {
          // Direct envelope
          envelope = parsed;
          if (parsed.password) password = parsed.password;
          if (parsed.passphrase) password = parsed.passphrase;
        } else if ('envelope' in parsed) {
          envelope = parsed.envelope;
          password = parsed.password || parsed.passphrase || password;
        }
      }
    } catch {
      throw new Error('Malformed input JSON for AES Decryption.');
    }

    if (!envelope || typeof envelope !== 'object') {
      throw new Error(
        'Invalid envelope: Must be a DevForge encrypted envelope object.',
      );
    }

    if (!password) {
      throw new Error('Decryption password is required.');
    }

    // Validate envelope structure and security constraints
    if (
      envelope.devforge !== 'AES-256-GCM-ENVELOPE' ||
      envelope.version !== 1
    ) {
      throw new Error(
        'Unsupported envelope format or version. Expected devforge="AES-256-GCM-ENVELOPE", version=1.',
      );
    }

    const salt =
      envelope.salt || envelope.details?.kdf?.salt || envelope.kdf?.salt;
    const iv =
      envelope.iv || envelope.details?.cipher?.iv || envelope.cipher?.iv;
    const ciphertext =
      envelope.ciphertext ||
      envelope.details?.cipher?.ciphertext ||
      envelope.cipher?.ciphertext;
    const iterations = Number(
      envelope.iterations ||
        envelope.details?.kdf?.iterations ||
        envelope.kdf?.iterations ||
        100000,
    );

    if (!salt || !iv || !ciphertext) {
      throw new Error('Malformed envelope: Missing salt, iv, or ciphertext.');
    }

    // Bound PBKDF2 iterations to prevent DoS
    if (
      !Number.isInteger(iterations) ||
      iterations < 1000 ||
      iterations > 2000000
    ) {
      throw new Error(
        'Untrusted envelope: PBKDF2 iterations exceed safety bounds (1,000–2,000,000).',
      );
    }

    // Parse salt, iv, and ciphertext
    const decodeB64 = (b64) => {
      const binary = atob(b64.trim().replace(/\s+/g, ''));
      return Uint8Array.from(binary, (c) => c.charCodeAt(0));
    };

    let saltBytes;
    let ivBytes;
    let ciphertextBytes;

    try {
      saltBytes = decodeB64(salt);
      ivBytes = decodeB64(iv);
      ciphertextBytes = decodeB64(ciphertext);
    } catch {
      throw new Error(
        'Malformed envelope: Base64 decoding failed for salt, iv, or ciphertext.',
      );
    }

    // Re-derive encryption key
    const cryptoKey = await deriveKeyFromPassword(
      password,
      saltBytes,
      iterations,
    );

    // Authenticated decryption
    let decryptedBytes;
    try {
      decryptedBytes = await decryptAesGcm(ciphertextBytes, cryptoKey, ivBytes);
    } catch {
      throw new Error(
        'Decryption Failed: Authentication tag verification failed. The password may be incorrect, or the ciphertext has been modified or corrupted.',
      );
    }

    return utf8BytesToString(decryptedBytes);
  },
};
