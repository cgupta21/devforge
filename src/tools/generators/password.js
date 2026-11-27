/**
 * Cryptographically Secure Password Generator Tool
 * Uses crypto.getRandomValues with unbiased character selection.
 * Guarantees chosen character sets, supports ambiguity exclusion and custom exclusions.
 */

const CHAR_SETS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?',
};

const AMBIGUOUS_CHARS = 'iIlL1oO0`~\'"';

export function getSecureRandomInt(max) {
  // Unbiased uniform integer selection in [0, max - 1]
  const range = max;
  const maxUint32 = 0x100000000;
  const limit = maxUint32 - (maxUint32 % range);
  const buffer = new Uint32Array(1);

  while (true) {
    crypto.getRandomValues(buffer);
    if (buffer[0] < limit) {
      return buffer[0] % range;
    }
  }
}

export function generatePassword(options = {}) {
  const length = Number(options.length || 20);
  if (!Number.isInteger(length) || length < 8 || length > 128) {
    throw new Error('Password length must be an integer between 8 and 128.');
  }

  const useUpper = options.uppercase !== false;
  const useLower = options.lowercase !== false;
  const useNums = options.numbers !== false;
  const useSymbols = options.symbols !== false;

  if (!useUpper && !useLower && !useNums && !useSymbols) {
    throw new Error('At least one character category must be enabled.');
  }

  let pool = '';
  const guaranteed = [];

  const avoidAmbiguous = Boolean(options.excludeAmbiguous);
  const customExclude = String(options.customExclude || '');

  const filterChars = (setStr) => {
    let s = setStr;
    if (avoidAmbiguous) {
      s = s
        .split('')
        .filter((c) => !AMBIGUOUS_CHARS.includes(c))
        .join('');
    }
    if (customExclude) {
      s = s
        .split('')
        .filter((c) => !customExclude.includes(c))
        .join('');
    }
    return s;
  };

  if (useUpper) {
    const s = filterChars(CHAR_SETS.uppercase);
    if (s) {
      pool += s;
      guaranteed.push(s[getSecureRandomInt(s.length)]);
    }
  }
  if (useLower) {
    const s = filterChars(CHAR_SETS.lowercase);
    if (s) {
      pool += s;
      guaranteed.push(s[getSecureRandomInt(s.length)]);
    }
  }
  if (useNums) {
    const s = filterChars(CHAR_SETS.numbers);
    if (s) {
      pool += s;
      guaranteed.push(s[getSecureRandomInt(s.length)]);
    }
  }
  if (useSymbols) {
    const s = filterChars(CHAR_SETS.symbols);
    if (s) {
      pool += s;
      guaranteed.push(s[getSecureRandomInt(s.length)]);
    }
  }

  if (!pool) {
    throw new Error(
      'Impossible configuration: All character sets have been disabled or excluded.',
    );
  }

  const chars = [...guaranteed];
  while (chars.length < length) {
    chars.push(pool[getSecureRandomInt(pool.length)]);
  }

  // Fisher-Yates shuffle with crypto.getRandomValues
  for (let i = chars.length - 1; i > 0; i--) {
    const j = getSecureRandomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

export const passwordGeneratorTool = {
  id: 'password-generator',
  name: 'Secure Password Generator',
  category: 'Generators',
  symbol: '***',
  desc: 'Generate strong, cryptographically unbiased passwords with configurable character sets.',
  actions: ['Generate Passwords'],
  example: '5',
  options: [
    {
      id: 'length',
      label: 'Length',
      type: 'select',
      choices: ['16', '20', '24', '32', '48', '64'],
      default: '20',
    },
    {
      id: 'count',
      label: 'Count',
      type: 'select',
      choices: ['1', '5', '10', '20'],
      default: '5',
    },
    {
      id: 'uppercase',
      label: 'Include Uppercase (A-Z)',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'lowercase',
      label: 'Include Lowercase (a-z)',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'numbers',
      label: 'Include Numbers (0-9)',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'symbols',
      label: 'Include Symbols (!@#$...)',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'excludeAmbiguous',
      label: 'Exclude Ambiguous Characters (il1Lo0O)',
      type: 'checkbox',
      default: false,
    },
  ],
  run: (input, action = 'Generate Passwords', options = {}) => {
    let count = Number(options.count || 5);
    if (input && Number.isInteger(Number(input.trim()))) {
      count = Number(input.trim());
    }
    if (count < 1 || count > 100) {
      throw new Error('Count must be between 1 and 100.');
    }

    const passwords = [];
    for (let i = 0; i < count; i++) {
      passwords.push(generatePassword(options));
    }

    return passwords.join('\n');
  },
};
