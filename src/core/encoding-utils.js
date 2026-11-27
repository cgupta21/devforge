/**
 * DevForge Shared Encoding & Byte Utilities
 * Pure JavaScript helpers for UTF-8 bytes, hexadecimal, binary, and byte conversions.
 * Compatible with Node.js and Web Worker environments.
 */

export function stringToUtf8Bytes(str) {
  if (typeof str !== 'string') {
    throw new Error('Input must be a string.');
  }
  return new TextEncoder().encode(str);
}

export function utf8BytesToString(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('Invalid UTF-8 byte sequence.');
  }
}

export function bytesToHex(bytes, uppercase = false, separator = '') {
  const hexArray = Array.from(bytes, (byte) => {
    const hex = byte.toString(16).padStart(2, '0');
    return uppercase ? hex.toUpperCase() : hex.toLowerCase();
  });
  return hexArray.join(separator);
}

export function hexToBytes(hexStr) {
  // Strip whitespace, colons, or 0x prefixes
  const clean = hexStr.replace(/0x|\s+|:/gi, '');
  if (!clean) return new Uint8Array(0);
  if (clean.length % 2 !== 0) {
    throw new Error(
      `Incomplete hexadecimal byte string (odd length: ${clean.length}). Each byte must be 2 hex digits.`,
    );
  }
  if (!/^[0-9a-fA-F]+$/.test(clean)) {
    throw new Error(
      'Malformed hexadecimal input. Contains non-hexadecimal characters.',
    );
  }
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.substring(i, i + 2), 16);
  }
  return bytes;
}

export function bytesToBinary(bytes, separator = ' ') {
  return Array.from(bytes, (b) => b.toString(2).padStart(8, '0')).join(
    separator,
  );
}

export function binaryToBytes(binStr) {
  // Strip whitespace, colons, commas
  const clean = binStr.replace(/[\s:,_-]+/g, '');
  if (!clean) return new Uint8Array(0);
  if (!/^[01]+$/.test(clean)) {
    throw new Error(
      'Malformed binary input. Contains characters other than 0 and 1.',
    );
  }
  if (clean.length % 8 !== 0) {
    throw new Error(
      `Incomplete binary byte sequence (length: ${clean.length}). Binary bytes must be multiples of 8 bits.`,
    );
  }
  const bytes = new Uint8Array(clean.length / 8);
  for (let i = 0; i < clean.length; i += 8) {
    bytes[i / 8] = parseInt(clean.substring(i, i + 8), 2);
  }
  return bytes;
}
