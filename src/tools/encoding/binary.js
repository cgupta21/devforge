/**
 * Binary Converter Tool
 * Converts UTF-8 text into 8-bit binary groups and converts binary sequences back to text.
 */

import {
  stringToUtf8Bytes,
  utf8BytesToString,
  bytesToBinary,
  binaryToBytes,
} from '../../core/encoding-utils.js';

export const binaryTool = {
  id: 'binary',
  name: 'Binary Converter',
  category: 'Encoding',
  symbol: '01',
  desc: 'Convert text to 8-bit binary byte strings and decode binary digits back to UTF-8 text.',
  actions: ['Text to Binary', 'Binary to Text'],
  example: 'DevForge',
  options: [
    {
      id: 'separator',
      label: 'Separator',
      type: 'select',
      choices: ['Space', 'None', 'Comma', 'Hyphen'],
      default: 'Space',
    },
  ],
  run: (input, action = 'Text to Binary', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter text or binary digits.');
    }

    if (action === 'Text to Binary') {
      const bytes = stringToUtf8Bytes(input);
      let sep = ' ';
      if (options.separator === 'None') sep = '';
      else if (options.separator === 'Comma') sep = ',';
      else if (options.separator === 'Hyphen') sep = '-';
      return bytesToBinary(bytes, sep);
    }

    // Binary to Text
    const bytes = binaryToBytes(input);
    return utf8BytesToString(bytes);
  },
};
