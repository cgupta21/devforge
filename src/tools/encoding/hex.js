/**
 * Hexadecimal Encoder and Decoder Tool
 * Converts UTF-8 text to hexadecimal bytes and hex bytes back to UTF-8 text.
 * Supports uppercase/lowercase and custom byte separators.
 */

import {
  stringToUtf8Bytes,
  utf8BytesToString,
  bytesToHex,
  hexToBytes,
} from '../../core/encoding-utils.js';

export const hexTool = {
  id: 'hex',
  name: 'Hex Encoder/Decoder',
  category: 'Encoding',
  symbol: '0x',
  desc: 'Encode UTF-8 text to hexadecimal bytes or decode hexadecimal strings to text.',
  actions: ['Encode', 'Decode'],
  example: 'Engineer. Transform. Build.',
  options: [
    {
      id: 'case',
      label: 'Case',
      type: 'select',
      choices: ['lowercase', 'UPPERCASE'],
      default: 'lowercase',
    },
    {
      id: 'separator',
      label: 'Separator',
      type: 'select',
      choices: ['None', 'Space', 'Colon', '0x prefix'],
      default: 'None',
    },
  ],
  run: (input, action = 'Encode', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter text or hex bytes.');
    }

    if (action === 'Encode') {
      const bytes = stringToUtf8Bytes(input);
      const uppercase = options.case === 'UPPERCASE';
      let sep = '';
      if (options.separator === 'Space') sep = ' ';
      else if (options.separator === 'Colon') sep = ':';

      let hex = bytesToHex(bytes, uppercase, sep);
      if (options.separator === '0x prefix') {
        const hexParts = Array.from(bytes, (b) => {
          const h = b.toString(16).padStart(2, '0');
          return `0x${uppercase ? h.toUpperCase() : h}`;
        });
        hex = hexParts.join(' ');
      }
      return hex;
    }

    // Decode Hex to UTF-8 Text
    const bytes = hexToBytes(input);
    return utf8BytesToString(bytes);
  },
};
