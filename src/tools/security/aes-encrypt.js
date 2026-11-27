/**
 * AES-256-GCM Authenticated Encryption Tool
 * Password-based authenticated symmetric encryption using PBKDF2-HMAC-SHA-256
 * and AES-256-GCM via native Web Crypto.
 *
 * Generates a cryptographically secure random 128-bit salt and 96-bit IV for every run.
 * Creates a versioned, documented envelope containing decryption parameters.
 * Never includes the password or derived key in the output.
 */

import {
  deriveKeyFromPassword,
  encryptAesGcm,
  formatBytesOutput,
} from '../../core/crypto-utils.js';
import { stringToUtf8Bytes } from '../../core/encoding-utils.js';

export const aesEncryptTool = {
  id: 'aes-encrypt',
  name: 'AES Encryption (AES-256-GCM)',
  category: 'Security',
  symbol: '🔒',
  desc: 'Encrypt text or files using authenticated AES-256-GCM and PBKDF2-HMAC-SHA-256 key derivation.',
  actions: ['Encrypt'],
  example: JSON.stringify(
    {
      plaintext: 'DevForge Top Secret Project Architecture and Design',
      password: 'StrongUserPassword2026!',
      iterations: 100000,
    },
    null,
    2,
  ),
  options: [
    {
      id: 'iterations',
      label: 'PBKDF2 Iterations',
      type: 'select',
      choices: [
        '600000 (Recommended Secure Default)',
        '250000 (Intermediate)',
        '100000 (Legacy Compatibility)',
        '1000000 (High Security)',
      ],
      default: '600000 (Recommended Secure Default)',
    },
  ],
  run: async (input, action = 'Encrypt', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter plaintext and password.');
    }

    let plaintext = input;
    let password = options.password || options.passphrase || '';
    let iterations = options.iterations
      ? parseInt(options.iterations, 10)
      : 600000;

    if (input.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(input);
        if (parsed && typeof parsed === 'object') {
          if (parsed.plaintext !== undefined) plaintext = parsed.plaintext;
          if (parsed.password !== undefined) password = parsed.password;
          if (parsed.passphrase !== undefined) password = parsed.passphrase;
          if (parsed.iterations) iterations = Number(parsed.iterations);
        }
      } catch {
        // Plain text fallback
      }
    }

    if (!password) {
      throw new Error('Encryption password is required.');
    }

    if (password.length < 8) {
      throw new Error('Passphrase must be at least 8 characters long.');
    }

    // Bounded iterations
    if (
      !Number.isInteger(iterations) ||
      iterations < 10000 ||
      iterations > 1000000
    ) {
      throw new Error(
        'PBKDF2 iterations must be an integer between 10,000 and 1,000,000.',
      );
    }

    // Generate secure random 128-bit (16-byte) salt and 96-bit (12-byte) IV
    const saltBytes = new Uint8Array(16);
    const ivBytes = new Uint8Array(12);
    crypto.getRandomValues(saltBytes);
    crypto.getRandomValues(ivBytes);

    // Derive 256-bit AES key
    const cryptoKey = await deriveKeyFromPassword(
      password,
      saltBytes,
      iterations,
    );

    // Authenticated encryption (ciphertext includes 128-bit GCM authentication tag)
    const dataBytes = stringToUtf8Bytes(plaintext);
    const ciphertextBytes = await encryptAesGcm(dataBytes, cryptoKey, ivBytes);

    // Build versioned encrypted envelope
    const b64Salt = formatBytesOutput(saltBytes, 'base64');
    const b64Iv = formatBytesOutput(ivBytes, 'base64');
    const b64Cipher = formatBytesOutput(ciphertextBytes, 'base64');

    const envelope = {
      devforge: 'AES-256-GCM-ENVELOPE',
      version: 1,
      cipher: 'AES-256-GCM',
      kdf: 'PBKDF2-HMAC-SHA-256',
      salt: b64Salt,
      iv: b64Iv,
      ciphertext: b64Cipher,
      iterations,
      details: {
        kdf: {
          algorithm: 'PBKDF2-HMAC-SHA-256',
          iterations,
          salt: b64Salt,
        },
        cipher: {
          algorithm: 'AES-256-GCM',
          iv: b64Iv,
          tagLength: 128,
          ciphertext: b64Cipher,
        },
      },
    };

    return JSON.stringify(envelope, null, 2);
  },
};
