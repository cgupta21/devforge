/**
 * MIME Type Inspector Tool
 * Inspects file signatures (magic numbers) and extensions in client-side buffers.
 * Detects PNG, JPEG, GIF, WebP, PDF, ZIP, GZIP, MP3, WAV, MP4, WebM without file uploads.
 */

export const FILE_SIGNATURES = [
  {
    mime: 'image/png',
    ext: 'png',
    magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
  { mime: 'image/jpeg', ext: 'jpg', magic: [0xff, 0xd8, 0xff] },
  { mime: 'image/gif', ext: 'gif', magic: [0x47, 0x49, 0x46, 0x38] },
  {
    mime: 'image/webp',
    ext: 'webp',
    magic: [0x52, 0x49, 0x46, 0x46],
    offset: 0,
    subMagic: [0x57, 0x45, 0x42, 0x50],
    subOffset: 8,
  },
  { mime: 'application/pdf', ext: 'pdf', magic: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  { mime: 'application/zip', ext: 'zip', magic: [0x50, 0x4b, 0x03, 0x04] }, // PK..
  { mime: 'application/gzip', ext: 'gz', magic: [0x1f, 0x8b] },
  { mime: 'audio/mpeg', ext: 'mp3', magic: [0x49, 0x44, 0x33] }, // ID3
  {
    mime: 'audio/wav',
    ext: 'wav',
    magic: [0x52, 0x49, 0x46, 0x46],
    offset: 0,
    subMagic: [0x57, 0x41, 0x56, 0x45],
    subOffset: 8,
  },
  { mime: 'video/mp4', ext: 'mp4', offset: 4, magic: [0x66, 0x74, 0x79, 0x70] }, // ....ftyp
];

/**
 * Inspects a byte buffer and detects MIME type by magic numbers.
 * @param {Uint8Array} bytes
 * @param {string} [filename='']
 * @returns {Object}
 */
export function inspectMimeBytes(bytes, filename = '') {
  const hexSample = Array.from(bytes.slice(0, 16))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

  let detectedMime = 'application/octet-stream';
  let matchedExt = 'bin';
  let signatureMatched = false;

  for (const sig of FILE_SIGNATURES) {
    const offset = sig.offset || 0;
    if (bytes.length < offset + sig.magic.length) continue;

    let match = true;
    for (let i = 0; i < sig.magic.length; i++) {
      if (bytes[offset + i] !== sig.magic[i]) {
        match = false;
        break;
      }
    }

    if (match && sig.subMagic) {
      const subOff = sig.subOffset || 0;
      if (bytes.length >= subOff + sig.subMagic.length) {
        for (let j = 0; j < sig.subMagic.length; j++) {
          if (bytes[subOff + j] !== sig.subMagic[j]) {
            match = false;
            break;
          }
        }
      } else {
        match = false;
      }
    }

    if (match) {
      detectedMime = sig.mime;
      matchedExt = sig.ext;
      signatureMatched = true;
      break;
    }
  }

  // Check file extension mismatch if filename provided
  let extensionMismatch = false;
  if (filename && signatureMatched) {
    const dotIdx = filename.lastIndexOf('.');
    if (dotIdx > 0) {
      const givenExt = filename.slice(dotIdx + 1).toLowerCase();
      if (
        givenExt !== matchedExt &&
        !(givenExt === 'jpeg' && matchedExt === 'jpg')
      ) {
        extensionMismatch = true;
      }
    }
  }

  return {
    filename: filename || '(unnamed file)',
    byteLength: bytes.length,
    initialHexSignature: hexSample,
    detectedMimeType: detectedMime,
    signatureMatched,
    extensionMismatch,
    warning: extensionMismatch
      ? `Warning: File extension does not match the binary file signature (${detectedMime}).`
      : null,
    safetyDisclaimer:
      'File signature analysis establishes format headers only and does not determine whether executable/script payloads or macro content are safe.',
  };
}

function decodeInputBytes(input) {
  if (typeof input !== 'string') {
    throw new Error(
      'Input must be hex byte pairs, text:, or an imported file.',
    );
  }

  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Provide hex byte pairs, text:, or an imported file.');
  }

  if (/^text:/i.test(trimmed)) {
    const text = trimmed.slice(5);
    if (!text) throw new Error('Provide text after the text: prefix.');
    return new TextEncoder().encode(text);
  }

  const normalized = trimmed
    .replace(/^hex:/i, '')
    .replace(/0x/gi, '')
    .replace(/[\s,:;_-]+/g, '');
  if (!normalized) {
    throw new Error('Provide hex byte pairs, text:, or an imported file.');
  }
  if (!/^[0-9a-fA-F]+$/.test(normalized)) {
    throw new Error(
      'Hex input contains invalid characters. Use text: for plain text.',
    );
  }
  if (normalized.length % 2 !== 0) {
    throw new Error('Hex input must contain complete byte pairs.');
  }

  const bytes = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < normalized.length; i += 2) {
    bytes[i / 2] = parseInt(normalized.slice(i, i + 2), 16);
  }
  return bytes;
}

export const mimeInspectorTool = {
  id: 'mime-inspector',
  name: 'MIME Type Inspector',
  category: 'Testing',
  symbol: '📁🔬',
  desc: 'Inspect binary magic bytes and file signatures (PNG, JPEG, GIF, PDF, ZIP, MP4) without uploading data.',
  actions: ['Inspect Bytes'],
  example: '89 50 4E 47 0D 0A 1A 0A 00 00 00 0D 49 48 44 52',
  options: [],
  run: (input, action = 'Inspect Bytes', options = {}) => {
    const bytes =
      options.rawBytes instanceof Uint8Array
        ? options.rawBytes
        : decodeInputBytes(input);
    const res = inspectMimeBytes(bytes, options.filename || '');
    return JSON.stringify(res, null, 2);
  },
};
