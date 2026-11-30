/**
 * RSA Digital Signature Tool (RSA-PSS)
 * Signs messages using RSA-PSS private keys and verifies signatures with public keys.
 * Uses Web Crypto native SubtleCrypto implementation with SHA-256, SHA-384, or SHA-512.
 */

import {
  getSubtleCrypto,
  importRsaPrivateKey,
  importRsaPublicKey,
  formatBytesOutput,
} from '../../core/crypto-utils.js';
import { stringToUtf8Bytes, hexToBytes } from '../../core/encoding-utils.js';

export const rsaSignatureTool = {
  id: 'rsa-signature',
  name: 'RSA Signature Tool (RSA-PSS)',
  category: 'Security',
  symbol: '✍',
  desc: 'Sign messages and verify signatures using RSA-PSS keys with SHA-256/384/512.',
  actions: ['Sign Message', 'Verify Signature'],
  example: 'Antigravity DevForge cryptographic proof of integrity.',
  options: [
    {
      id: 'hashAlgorithm',
      label: 'Hash Algorithm',
      type: 'select',
      choices: ['SHA-256', 'SHA-384', 'SHA-512'],
      default: 'SHA-256',
    },
    {
      id: 'outputFormat',
      label: 'Signature Format',
      type: 'select',
      choices: ['hex', 'base64'],
      default: 'hex',
    },
  ],
  run: async (input, action = 'Sign Message', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter message to sign or verify.');
    }

    let message = input;
    let privateKeyPem = options.privateKey || '';
    let publicKeyPem = options.publicKey || '';
    let signatureStr = options.signature || '';
    let hashAlgo = options.hashAlgorithm || options.algorithm || 'SHA-256';
    let outputFormat = options.outputFormat || 'hex';
    let inputFormat = options.inputFormat || 'hex';

    // Support JSON container if input is structured
    if (input.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(input);
        if (parsed && typeof parsed === 'object') {
          if (parsed.message !== undefined) message = parsed.message;
          if (parsed.privateKey) privateKeyPem = parsed.privateKey;
          if (parsed.publicKey) publicKeyPem = parsed.publicKey;
          if (parsed.signature) signatureStr = parsed.signature;
          if (parsed.hashAlgorithm || parsed.algorithm) {
            hashAlgo = parsed.hashAlgorithm || parsed.algorithm;
          }
          if (parsed.outputFormat) outputFormat = parsed.outputFormat;
          if (parsed.inputFormat) inputFormat = parsed.inputFormat;
        }
      } catch {
        // Plain text fallback
      }
    }

    const dataBytes = stringToUtf8Bytes(message);
    const subtle = getSubtleCrypto();
    const saltLengthMap = { 'SHA-256': 32, 'SHA-384': 48, 'SHA-512': 64 };
    const saltLength = saltLengthMap[hashAlgo] || 32;

    if (action === 'Sign Message') {
      if (!privateKeyPem || !privateKeyPem.trim()) {
        throw new Error(
          'Private key (PKCS#8 PEM format) is required to sign a message.',
        );
      }

      const privKey = await importRsaPrivateKey(privateKeyPem, hashAlgo);
      const sigBuffer = await subtle.sign(
        { name: 'RSA-PSS', saltLength },
        privKey,
        dataBytes,
      );

      const sigBytes = new Uint8Array(sigBuffer);
      if (outputFormat === 'hex') {
        return formatBytesOutput(sigBytes, 'hex');
      }
      return formatBytesOutput(sigBytes, 'base64');
    }

    // Verify Signature
    if (!publicKeyPem || !publicKeyPem.trim()) {
      throw new Error(
        'Public key (SPKI PEM format) is required to verify a signature.',
      );
    }
    if (!signatureStr || !signatureStr.trim()) {
      throw new Error('Signature string is required for verification.');
    }

    let sigBytes;
    const cleanSig = signatureStr.trim();
    if (inputFormat === 'hex' || /^[0-9a-fA-F]+$/.test(cleanSig)) {
      sigBytes = hexToBytes(cleanSig);
    } else {
      try {
        const cleanB64 = cleanSig.replace(/\s+/g, '');
        if (
          !/^[A-Za-z0-9+/]+={0,2}$/.test(cleanB64) ||
          cleanB64.length % 4 === 1
        ) {
          throw new Error('Invalid Base64 signature format.');
        }
        const binary = atob(cleanB64);
        sigBytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      } catch (err) {
        throw new Error(
          err?.message === 'Invalid Base64 signature format.'
            ? err.message
            : 'Invalid Base64 signature format.',
        );
      }
    }

    const pubKey = await importRsaPublicKey(publicKeyPem, hashAlgo);
    const valid = await subtle.verify(
      { name: 'RSA-PSS', saltLength },
      pubKey,
      sigBytes,
      dataBytes,
    );

    return JSON.stringify(
      {
        operation: 'Verify Signature',
        algorithm: `RSA-PSS-${hashAlgo}`,
        valid,
        status: valid ? 'AUTHENTIC' : 'INVALID',
        messageLength: message.length,
      },
      null,
      2,
    );
  },
};
