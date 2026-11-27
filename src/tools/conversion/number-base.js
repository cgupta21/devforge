/**
 * Number Base Converter Tool
 * Arbitrary-precision integer conversion between Binary (2), Octal (8),
 * Decimal (10), Hexadecimal (16), and custom bases 2-36.
 * Uses BigInt to prevent precision loss on large integers. Supports negative integers.
 */

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

export function parseBigIntBase(str, fromBase) {
  const trimmed = str.trim().toLowerCase();
  if (!trimmed) throw new Error('Enter a number to convert.');

  const isNegative = trimmed.startsWith('-');
  const clean =
    isNegative || trimmed.startsWith('+') ? trimmed.slice(1) : trimmed;

  if (!clean) throw new Error('Invalid number string.');

  // Validate allowed characters for this base
  const allowedChars = DIGITS.slice(0, fromBase);
  const regex = new RegExp(`^[${allowedChars}]+$`);
  if (!regex.test(clean)) {
    throw new Error(
      `Invalid digit in input '${trimmed}' for base ${fromBase}. Allowed characters: [${allowedChars}]`,
    );
  }

  // Convert to BigInt using arbitrary precision accumulation
  const baseBig = BigInt(fromBase);
  let result = 0n;

  for (let i = 0; i < clean.length; i++) {
    const digitValue = BigInt(DIGITS.indexOf(clean[i]));
    result = result * baseBig + digitValue;
  }

  return isNegative ? -result : result;
}

export function formatBigIntBase(value, toBase, uppercase = false) {
  if (value === 0n) return '0';

  const isNegative = value < 0n;
  let absVal = isNegative ? -value : value;
  const baseBig = BigInt(toBase);

  let digits = '';
  while (absVal > 0n) {
    const remainder = Number(absVal % baseBig);
    absVal = absVal / baseBig;
    digits = DIGITS[remainder] + digits;
  }

  const formatted = uppercase ? digits.toUpperCase() : digits;
  return isNegative ? `-${formatted}` : formatted;
}

export const numberBaseTool = {
  id: 'number-base',
  name: 'Number Base Converter',
  category: 'Data Conversion',
  symbol: '10➔2',
  desc: 'Arbitrary-precision BigInt conversion between Binary, Octal, Decimal, Hex, and bases 2–36.',
  actions: ['Convert'],
  example: '9007199254740995',
  options: [
    {
      id: 'fromBase',
      label: 'From Base',
      type: 'select',
      choices: [
        '10 (Decimal)',
        '2 (Binary)',
        '8 (Octal)',
        '16 (Hexadecimal)',
        '36',
      ],
      default: '10 (Decimal)',
    },
    {
      id: 'toBase',
      label: 'To Base',
      type: 'select',
      choices: [
        '2 (Binary)',
        '8 (Octal)',
        '10 (Decimal)',
        '16 (Hexadecimal)',
        '36',
      ],
      default: '16 (Hexadecimal)',
    },
    {
      id: 'uppercase',
      label: 'Uppercase Hex / Digits',
      type: 'checkbox',
      default: true,
    },
  ],
  run: (input, action = 'Convert', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter an integer number to convert.');
    }

    const extractBase = (val, fallback) => {
      const match = String(val).match(/^\d+/);
      return match ? parseInt(match[0], 10) : fallback;
    };

    const fromBase = extractBase(options.fromBase, 10);
    const toBase = extractBase(options.toBase, 16);

    if (fromBase < 2 || fromBase > 36 || toBase < 2 || toBase > 36) {
      throw new Error('Supported bases are between 2 and 36.');
    }

    const bigVal = parseBigIntBase(input, fromBase);
    const uppercase = options.uppercase !== false;

    // Provide detailed multi-base breakdown
    const converted = formatBigIntBase(bigVal, toBase, uppercase);

    const breakdown = {
      input: input.trim(),
      fromBase,
      toBase,
      result: converted,
      representations: {
        binary: formatBigIntBase(bigVal, 2),
        octal: formatBigIntBase(bigVal, 8),
        decimal: formatBigIntBase(bigVal, 10),
        hexadecimal: formatBigIntBase(bigVal, 16, uppercase),
        base36: formatBigIntBase(bigVal, 36, uppercase),
      },
    };

    return JSON.stringify(breakdown, null, 2);
  },
};
