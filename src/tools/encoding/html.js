/**
 * HTML Encoder and Decoder Tool
 * Pure JavaScript implementation safe for Web Workers and Node.js.
 * Never executes decoded HTML; renders strictly as safe plain text.
 */

const NAMED_ENTITIES = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': '\u00A0',
  '&copy;': '©',
  '&reg;': '®',
  '&trade;': '™',
  '&euro;': '€',
  '&pound;': '£',
  '&yen;': '¥',
  '&cent;': '¢',
  '&sect;': '§',
  '&deg;': '°',
  '&plusmn;': '±',
  '&para;': '¶',
  '&middot;': '·',
  '&times;': '×',
  '&divide;': '÷',
  '&ndash;': '–',
  '&mdash;': '—',
  '&lsquo;': '‘',
  '&rsquo;': '’',
  '&ldquo;': '“',
  '&rdquo;': '”',
  '&bull;': '•',
  '&hellip;': '…',
  '&prime;': '′',
  '&Prime;': '″',
  '&larr;': '←',
  '&uarr;': '↑',
  '&rarr;': '→',
  '&darr;': '↓',
  '&harr;': '↔',
  '&infin;': '∞',
  '&ne;': '≠',
  '&le;': '≤',
  '&ge;': '≥',
};

export function encodeHtml(str, mode = 'special') {
  if (typeof str !== 'string') return '';
  if (mode === 'all') {
    // Decimal entities for all characters
    return Array.from(str)
      .map((char) => `&#${char.codePointAt(0)};`)
      .join('');
  }
  // Standard HTML special characters
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function decodeHtml(str) {
  if (typeof str !== 'string') return '';

  return str.replace(
    /&([a-zA-Z]+|#\d+|#[xX][0-9a-fA-F]+);/g,
    (match, entity) => {
      // Check named entity
      const lowerMatch = match.toLowerCase();
      if (NAMED_ENTITIES[match] !== undefined) return NAMED_ENTITIES[match];
      if (NAMED_ENTITIES[lowerMatch] !== undefined)
        return NAMED_ENTITIES[lowerMatch];

      // Decimal entity (e.g. &#60;)
      if (
        entity.startsWith('#') &&
        !entity.startsWith('#x') &&
        !entity.startsWith('#X')
      ) {
        const code = parseInt(entity.slice(1), 10);
        if (!isNaN(code) && code >= 0 && code <= 0x10ffff) {
          try {
            return String.fromCodePoint(code);
          } catch {
            return match;
          }
        }
      }

      // Hexadecimal entity (e.g. &#x3c;)
      if (entity.startsWith('#x') || entity.startsWith('#X')) {
        const code = parseInt(entity.slice(2), 16);
        if (!isNaN(code) && code >= 0 && code <= 0x10ffff) {
          try {
            return String.fromCodePoint(code);
          } catch {
            return match;
          }
        }
      }

      return match;
    },
  );
}

export const htmlTool = {
  id: 'html-entities',
  name: 'HTML Entity Encoder/Decoder',
  category: 'Encoding',
  symbol: '&lt;',
  desc: 'Encode and decode HTML entities, named symbols, decimal and hexadecimal code points safely.',
  actions: ['Encode', 'Decode'],
  example:
    '<div class="banner">DevForge & Tools — © 2026 "Fast" & \'Safe\'</div>',
  options: [
    {
      id: 'mode',
      label: 'Encode Mode',
      type: 'select',
      choices: ['Special Characters', 'All Characters (Numeric)'],
      default: 'Special Characters',
    },
  ],
  run: (input, action = 'Encode', options = {}) => {
    if (typeof input !== 'string') {
      throw new Error('Input must be text.');
    }
    if (action === 'Decode') {
      return decodeHtml(input);
    }
    const mode =
      options.mode === 'All Characters (Numeric)' ? 'all' : 'special';
    return encodeHtml(input, mode);
  },
};
