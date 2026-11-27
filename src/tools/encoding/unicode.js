/**
 * Unicode Converter Tool
 * Converts text to Unicode escape sequences (\uXXXX, \u{XXXXX}, U+XXXX)
 * and escapes back into text, with full surrogate-pair and emoji support.
 */

export function textToUnicodeEscapes(str, format = '\\uXXXX') {
  if (typeof str !== 'string') return '';
  const result = [];

  for (const char of str) {
    const code = char.codePointAt(0);
    const hex = code.toString(16).toUpperCase();

    if (format === '\\u{XXXXX}') {
      result.push(`\\u{${hex}}`);
    } else if (format === 'U+XXXX') {
      result.push(`U+${hex.padStart(4, '0')}`);
    } else {
      // Standard \uXXXX (surrogate pairs for supplementary plane)
      if (code <= 0xffff) {
        result.push(`\\u${hex.padStart(4, '0')}`);
      } else {
        // High and low surrogates
        const codeUnits = Array.from(char).map(
          (c) =>
            `\\u${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`,
        );
        result.push(codeUnits.join(''));
      }
    }
  }

  return format === 'U+XXXX' ? result.join(' ') : result.join('');
}

export function unicodeEscapesToText(str) {
  if (typeof str !== 'string') return '';

  let output = str;

  // Handle U+XXXX and U+XXXXX
  output = output.replace(/\bU\+([0-9a-fA-F]{4,6})\b/g, (match, hex) => {
    const code = parseInt(hex, 16);
    if (code >= 0 && code <= 0x10ffff) {
      return String.fromCodePoint(code);
    }
    return match;
  });

  // Handle \u{XXXXX} (ES6 variable length)
  output = output.replace(/\\u\{([0-9a-fA-F]+)\}/g, (match, hex) => {
    const code = parseInt(hex, 16);
    if (code >= 0 && code <= 0x10ffff) {
      return String.fromCodePoint(code);
    }
    throw new Error(`Invalid Unicode code point in \\u{${hex}}.`);
  });

  // Handle standard \uXXXX
  output = output.replace(/\\u([0-9a-fA-F]{4})/g, (match, hex) => {
    const code = parseInt(hex, 16);
    return String.fromCharCode(code);
  });

  return output;
}

export const unicodeTool = {
  id: 'unicode',
  name: 'Unicode Converter',
  category: 'Encoding',
  symbol: 'U+',
  desc: 'Convert text to Unicode escape sequences, code points, and parse escapes back to text.',
  actions: ['Text to Unicode', 'Unicode to Text'],
  example: 'DevForge 🔥 🚀 日本語',
  options: [
    {
      id: 'format',
      label: 'Format',
      type: 'select',
      choices: ['\\uXXXX', '\\u{XXXXX}', 'U+XXXX'],
      default: '\\uXXXX',
    },
  ],
  run: (input, action = 'Text to Unicode', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter text or Unicode escapes.');
    }
    if (action === 'Unicode to Text') {
      return unicodeEscapesToText(input);
    }
    return textToUnicodeEscapes(input, options.format || '\\uXXXX');
  },
};
