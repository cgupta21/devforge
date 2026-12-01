/**
 * Nano ID Generator Tool
 * Generates compact, URL-friendly unique IDs using unbiased crypto.getRandomValues selection.
 */

import { getSecureRandomInt } from './password.js';

export const DEFAULT_NANOID_ALPHABET =
  '_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function generateNanoId(size = 21, alphabet = DEFAULT_NANOID_ALPHABET) {
  const characters = typeof alphabet === 'string' ? [...new Set(alphabet)] : [];
  if (characters.length < 2) {
    throw new Error(
      'Alphabet must be a string containing at least 2 unique characters.',
    );
  }
  if (/[\r\n]/.test(alphabet)) {
    throw new Error('Alphabet cannot contain line breaks.');
  }
  if (!Number.isInteger(size) || size < 4 || size > 256) {
    throw new Error('Nano ID size must be an integer between 4 and 256.');
  }

  let id = '';
  for (let i = 0; i < size; i++) {
    id += characters[getSecureRandomInt(characters.length)];
  }
  return id;
}

export const nanoIdTool = {
  id: 'nanoid-generator',
  name: 'Nano ID Generator',
  category: 'Generators',
  symbol: 'NID',
  desc: 'Generate secure, compact unique IDs using unbiased cryptographic random selection.',
  actions: ['Generate Nano IDs'],
  example: '5',
  options: [
    {
      id: 'size',
      label: 'ID Length',
      type: 'select',
      choices: ['16', '21 (Default)', '24', '32'],
      default: '21 (Default)',
    },
    {
      id: 'count',
      label: 'Count',
      type: 'select',
      choices: ['1', '5', '10', '25'],
      default: '5',
    },
  ],
  run: (input, action = 'Generate Nano IDs', options = {}) => {
    const sizeVal = options.size !== undefined ? options.size : '21';
    const size = sizeVal === '21 (Default)' ? 21 : Number(sizeVal);

    let count = options.count !== undefined ? Number(options.count) : 5;
    if (input && Number.isInteger(Number(input.trim()))) {
      count = Number(input.trim());
    }
    if (!Number.isInteger(count) || count < 1 || count > 100) {
      throw new Error('Count must be between 1 and 100.');
    }

    const alphabet = options.alphabet ?? DEFAULT_NANOID_ALPHABET;
    const ids = [];
    for (let i = 0; i < count; i++) {
      ids.push(generateNanoId(size, alphabet));
    }
    return ids.join('\n');
  },
};
