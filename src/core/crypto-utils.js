/**
 * DevForge Cryptographic Utilities
 * Standardized wrappers around Web Crypto API (SubtleCrypto)
 * for hashing, HMAC signing/verification, AES-GCM encryption/decryption,
 * PBKDF2 key derivation, and RSA-PSS signatures.
 */

import {
  stringToUtf8Bytes,
  utf8BytesToString,
  bytesToHex,
  hexToBytes,
} from './encoding-utils.js';

export function getSubtleCrypto() {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    return crypto.subtle;
  }
  throw new Error(
    'Web Crypto API (crypto.subtle) is not available. DevForge requires a secure context (HTTPS or localhost).',
  );
}

/**
 * Computes a cryptographic digest (SHA-1, SHA-256, SHA-384, SHA-512).
 */
export async function computeDigest(algorithm, data) {
  const subtle = getSubtleCrypto();
  const bytes = typeof data === 'string' ? stringToUtf8Bytes(data) : data;
  const digestBuffer = await subtle.digest(algorithm, bytes);
  return new Uint8Array(digestBuffer);
}

/**
 * Parses key input string based on format (utf8, hex, base64).
 */
export function parseKeyBytes(keyInput, format = 'utf8') {
  if (keyInput instanceof Uint8Array) return keyInput;
  if (typeof keyInput !== 'string') {
    throw new Error('Key must be a string or Uint8Array.');
  }

  const fmt = format.toLowerCase();
  if (fmt === 'hex') {
    return hexToBytes(keyInput);
  }
  if (fmt === 'base64') {
    const clean = keyInput.trim().replace(/\s+/g, '');
    const binary = atob(clean);
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
  }
  return stringToUtf8Bytes(keyInput);
}

export async function importHmacKey(
  keyBytes,
  hashName,
  usages = ['sign', 'verify'],
) {
  const subtle = getSubtleCrypto();
  return subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: { name: hashName } },
    false,
    usages,
  );
}

export async function computeHmac(hashName, keyBytes, dataBytes) {
  const subtle = getSubtleCrypto();
  const key = await importHmacKey(keyBytes, hashName, ['sign']);
  const sigBuffer = await subtle.sign('HMAC', key, dataBytes);
  return new Uint8Array(sigBuffer);
}

export async function verifyHmac(
  hashName,
  keyBytes,
  dataBytes,
  expectedSignatureBytes,
) {
  const subtle = getSubtleCrypto();
  const key = await importHmacKey(keyBytes, hashName, ['verify']);
  return subtle.verify('HMAC', key, expectedSignatureBytes, dataBytes);
}

export function formatBytesOutput(bytes, format = 'hex') {
  if (format === 'hex-upper') {
    return bytesToHex(bytes, true);
  }
  if (format === 'base64') {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }
  return bytesToHex(bytes, false);
}

// --- PBKDF2 & AES-256-GCM ---

export async function deriveKeyFromPassword(
  password,
  saltBytes,
  iterations = 100000,
) {
  const subtle = getSubtleCrypto();
  const passBytes = stringToUtf8Bytes(password);

  const baseKey = await subtle.importKey(
    'raw',
    passBytes,
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptAesGcm(dataBytes, cryptoKey, ivBytes) {
  const subtle = getSubtleCrypto();
  const cipherBuffer = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: ivBytes,
      tagLength: 128,
    },
    cryptoKey,
    dataBytes,
  );
  return new Uint8Array(cipherBuffer);
}

export async function decryptAesGcm(ciphertextBytes, cryptoKey, ivBytes) {
  const subtle = getSubtleCrypto();
  const plainBuffer = await subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: ivBytes,
      tagLength: 128,
    },
    cryptoKey,
    ciphertextBytes,
  );
  return new Uint8Array(plainBuffer);
}

// --- RSA Helpers ---

export function pemToDer(pemStr) {
  const clean = pemStr
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(clean);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export function derToPem(derBytes, label) {
  let binary = '';
  for (let i = 0; i < derBytes.length; i++) {
    binary += String.fromCharCode(derBytes[i]);
  }
  const b64 = btoa(binary);
  const lines = b64.match(/.{1,64}/g) || [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`;
}

export async function importRsaPublicKey(spkiPem, hashName = 'SHA-256') {
  const subtle = getSubtleCrypto();
  const der = pemToDer(spkiPem);
  return subtle.importKey(
    'spki',
    der,
    { name: 'RSA-PSS', hash: { name: hashName } },
    true,
    ['verify'],
  );
}

export async function importRsaPrivateKey(pkcs8Pem, hashName = 'SHA-256') {
  const subtle = getSubtleCrypto();
  const der = pemToDer(pkcs8Pem);
  return subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSA-PSS', hash: { name: hashName } },
    true,
    ['sign'],
  );
}
