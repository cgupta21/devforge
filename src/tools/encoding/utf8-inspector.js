/**
 * UTF-8 Inspector Tool
 * Analyzes text at code point, byte, and grapheme cluster levels.
 * Reports code points, UTF-8 bytes (hex, binary, decimal), UTF-16 code units,
 * byte lengths, and user-perceived grapheme counts.
 */

import {
  stringToUtf8Bytes,
  bytesToHex,
  bytesToBinary,
} from '../../core/encoding-utils.js';

export function inspectUtf8Text(str) {
  if (typeof str !== 'string') return { summary: {}, items: [] };

  const totalBytes = stringToUtf8Bytes(str).length;
  const codePoints = Array.from(str); // Handles surrogate pairs properly

  // Segment into grapheme clusters if Intl.Segmenter is supported
  let graphemeCount = codePoints.length;
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter(undefined, {
      granularity: 'grapheme',
    });
    graphemeCount = Array.from(segmenter.segment(str)).length;
  }

  const items = codePoints.map((char, index) => {
    const cp = char.codePointAt(0);
    const hexCodePoint = 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
    const bytes = stringToUtf8Bytes(char);
    const utf16CodeUnits = [];
    for (let i = 0; i < char.length; i++) {
      utf16CodeUnits.push(
        '0x' + char.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0'),
      );
    }

    return {
      index: index + 1,
      char,
      codePoint: hexCodePoint,
      decimal: cp,
      utf8Hex: bytesToHex(bytes, true, ' '),
      utf8Binary: bytesToBinary(bytes, ' '),
      utf8ByteCount: bytes.length,
      utf16Units: utf16CodeUnits.join(' '),
    };
  });

  return {
    summary: {
      totalCharacters: str.length,
      codePointCount: codePoints.length,
      graphemeClusterCount: graphemeCount,
      totalUtf8Bytes: totalBytes,
    },
    characters: items,
  };
}

export const utf8InspectorTool = {
  id: 'utf8-inspector',
  name: 'UTF-8 Inspector',
  category: 'Encoding',
  symbol: 'UTF8',
  desc: 'Inspect Unicode code points, UTF-8 byte sequences, hex, binary, and grapheme counts.',
  actions: ['Inspect'],
  example: 'DevForge 🔥 🚀 ñ 日本語',
  run: (input) => {
    if (!input) {
      throw new Error('Input is empty. Enter text to inspect.');
    }
    const report = inspectUtf8Text(input);
    return JSON.stringify(report, null, 2);
  },
};
