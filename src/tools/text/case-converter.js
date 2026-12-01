/**
 * Case Converter Tool
 * Transforms text into 10 standard naming styles:
 * UPPERCASE, lowercase, Title Case, Sentence case, camelCase, PascalCase,
 * snake_case, kebab-case, CONSTANT_CASE, and dot.case.
 */

export function splitWords(text) {
  return (
    text
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .replace(/[-_.]+/g, ' ')
      .match(/[\p{L}\p{N}]+/gu) || []
  );
}

export function convertCase(text, targetCase) {
  if (!text) return '';

  const words = splitWords(text);
  if (words.length === 0) return text;

  switch (targetCase) {
    case 'UPPERCASE':
      return text.toUpperCase();

    case 'lowercase':
      return text.toLowerCase();

    case 'Title Case':
      return words
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');

    case 'Sentence case': {
      const lower = text.toLowerCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    }

    case 'camelCase':
      return words
        .map((w, i) =>
          i === 0
            ? w.toLowerCase()
            : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
        )
        .join('');

    case 'PascalCase':
      return words
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join('');

    case 'snake_case':
      return words.map((w) => w.toLowerCase()).join('_');

    case 'kebab-case':
      return words.map((w) => w.toLowerCase()).join('-');

    case 'CONSTANT_CASE':
      return words.map((w) => w.toUpperCase()).join('_');

    case 'dot.case':
      return words.map((w) => w.toLowerCase()).join('.');

    default:
      return text;
  }
}

export const caseConverterTool = {
  id: 'case-converter',
  name: 'Case Converter',
  category: 'Text',
  symbol: 'aA',
  desc: 'Transform strings into camelCase, PascalCase, snake_case, kebab-case, Title Case, and more.',
  actions: [
    'camelCase',
    'PascalCase',
    'snake_case',
    'kebab-case',
    'CONSTANT_CASE',
    'Title Case',
    'Sentence case',
    'UPPERCASE',
    'lowercase',
    'dot.case',
  ],
  example: 'dev_forge enterprise architecture platform',
  options: [],
  run: (input, action = 'camelCase', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter text to convert case.');
    }
    const target =
      (action === 'Convert Case' && options.style ? options.style : action) ||
      'camelCase';
    return convertCase(input, target);
  },
};
