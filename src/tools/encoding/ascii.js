/**
 * ASCII Converter Tool
 * Converts text to decimal ASCII codes (0-127) and converts ASCII numbers back to text.
 * Rejects non-ASCII characters (>127) with clear explanations.
 */

const ASCII_CONTROL_NAMES = {
  0: 'NUL (Null)',
  1: 'SOH (Start of Heading)',
  2: 'STX (Start of Text)',
  3: 'ETX (End of Text)',
  4: 'EOT (End of Transmission)',
  7: 'BEL (Bell)',
  8: 'BS (Backspace)',
  9: 'TAB (Horizontal Tab)',
  10: 'LF (Line Feed)',
  11: 'VT (Vertical Tab)',
  13: 'CR (Carriage Return)',
  27: 'ESC (Escape)',
  32: 'SP (Space)',
  127: 'DEL (Delete)',
};

export function textToAsciiCodes(str, separator = ' ') {
  const codes = [];
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code > 127) {
      throw new Error(
        `Non-ASCII character '${str[i]}' detected at position ${i} (code ${code}). Standard ASCII only supports 7-bit values (0-127). For Unicode, use the Unicode or UTF-8 Inspector tool.`,
      );
    }
    codes.push(code);
  }
  return codes.join(separator);
}

export function asciiCodesToText(str) {
  // Matches decimal numbers separated by spaces, commas, or semicolons
  const tokens = str.trim().split(/[\s,;]+/);
  const chars = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;
    const code = Number(token);
    if (!Number.isInteger(code) || code < 0 || code > 127) {
      throw new Error(
        `Invalid ASCII code '${token}' at item ${i + 1}. ASCII decimal codes must be integers between 0 and 127.`,
      );
    }
    chars.push(String.fromCharCode(code));
  }
  return chars.join('');
}

export const asciiTool = {
  id: 'ascii',
  name: 'ASCII Converter',
  category: 'Encoding',
  symbol: '#0',
  desc: 'Convert text to decimal ASCII character codes (0-127) and codes back to text.',
  actions: ['Text to ASCII', 'ASCII to Text'],
  example: 'DevForge 2026',
  options: [
    {
      id: 'separator',
      label: 'Separator',
      type: 'select',
      choices: ['Space', 'Comma', 'Newline'],
      default: 'Space',
    },
  ],
  run: (input, action = 'Text to ASCII', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter text or ASCII codes.');
    }

    if (action === 'Text to ASCII') {
      let sep = ' ';
      if (options.separator === 'Comma') sep = ', ';
      else if (options.separator === 'Newline') sep = '\n';
      return textToAsciiCodes(input, sep);
    }

    return asciiCodesToText(input);
  },
};
