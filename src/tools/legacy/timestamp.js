const UNITS = [
  'Auto',
  'Seconds',
  'Milliseconds',
  'Microseconds',
  'Nanoseconds',
];
const OUTPUT_UNITS = ['Seconds', 'Milliseconds', 'Microseconds', 'Nanoseconds'];
const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const ISO_DATE =
  /^\d{4}-\d{2}-\d{2}(?:[Tt ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|z|[+-]\d{2}:\d{2})?)?$/;
const MAX_DATE_MS = 8.64e15;

const MS_DIVISOR = {
  Milliseconds: 1n,
  Microseconds: 1000n,
  Nanoseconds: 1_000_000n,
};

function floorDiv(value, divisor) {
  const quotient = value / divisor;
  return value < 0n && value % divisor !== 0n ? quotient - 1n : quotient;
}

function detectUnit(text) {
  const digits = text.replace(/^[+-]/, '').split(/[.eE]/)[0].length;
  if (digits === 13) return 'Milliseconds';
  if (digits === 10) return 'Seconds';
  return Math.abs(Number(text)) >= 1e11 ? 'Milliseconds' : 'Seconds';
}

function normalizedUnit(value, allowed, fallback) {
  const unit = value || fallback;
  if (!allowed.includes(unit)) {
    throw new Error(`Unsupported timestamp unit: "${unit}"`);
  }
  return unit;
}

function numericToMs(text, requestedUnit) {
  const unit =
    !requestedUnit || requestedUnit === 'Auto'
      ? detectUnit(text)
      : requestedUnit;
  const divisor = MS_DIVISOR[unit];
  let milliseconds;

  if (/^[+-]?\d+$/.test(text)) {
    const whole = BigInt(text);
    milliseconds =
      unit === 'Seconds' ? whole * 1000n : floorDiv(whole, divisor);
  } else {
    const numeric = Number(text);
    if (!Number.isFinite(numeric)) {
      throw new Error('Enter a finite Unix timestamp.');
    }
    milliseconds = Math.floor(
      unit === 'Milliseconds'
        ? numeric
        : unit === 'Microseconds'
          ? numeric / 1000
          : unit === 'Nanoseconds'
            ? numeric / 1_000_000
            : numeric * 1000,
    );
  }

  if (milliseconds < -MAX_DATE_MS || milliseconds > MAX_DATE_MS) {
    throw new Error(
      'Timestamp is outside the supported JavaScript Date range.',
    );
  }
  return Number(milliseconds);
}

function isoToMs(text) {
  if (!ISO_DATE.test(text)) {
    throw new Error('Invalid date. Use an ISO date with an explicit timezone.');
  }
  let normalized = text.replace(' ', 'T');
  // A date-time without an explicit timezone is interpreted as UTC so the
  // result is deterministic and matches the documented explicit-timezone
  // contract. Date-only forms are already UTC per ISO 8601 and are unchanged.
  if (normalized.includes('T') && !/(?:z|[+-]\d{2}:\d{2})$/i.test(normalized)) {
    normalized += 'Z';
  }
  const milliseconds = Date.parse(normalized);
  if (!Number.isFinite(milliseconds)) {
    throw new Error('Invalid date. Use an ISO date with an explicit timezone.');
  }
  return milliseconds;
}

function msToUnit(milliseconds, unit) {
  const value = BigInt(milliseconds);
  if (unit === 'Milliseconds') return String(value);
  if (unit === 'Microseconds') return String(value * 1000n);
  if (unit === 'Nanoseconds') return String(value * 1_000_000n);
  return String(floorDiv(value, 1000n));
}

export const timestampTool = {
  id: 'timestamp',
  name: 'Unix Timestamp',
  category: 'Date & time',
  symbol: '◷',
  desc: 'Convert Unix timestamps in seconds, milliseconds, microseconds or nanoseconds to and from ISO dates.',
  actions: ['To ISO', 'To Unix'],
  example: '1704067200',
  options: [
    {
      id: 'inputUnit',
      label: 'Input Unit (To ISO)',
      type: 'select',
      choices: UNITS,
      default: 'Auto',
      hint: 'Auto uses 10 digits for seconds and 13 digits for milliseconds.',
    },
    {
      id: 'outputUnit',
      label: 'Output Unit (To Unix)',
      type: 'select',
      choices: OUTPUT_UNITS,
      default: 'Seconds',
      hint: 'Microsecond and nanosecond outputs are scaled from millisecond precision.',
    },
  ],
  run: (input, action = 'To ISO', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Enter a timestamp or date.');
    }
    const text = input.trim();

    if (action === 'To ISO' || action === 'Convert') {
      if (!NUMBER.test(text)) {
        throw new Error('Enter Unix seconds.');
      }
      const unit = normalizedUnit(
        options?.inputUnit || options?.unit,
        UNITS,
        'Auto',
      );
      return new Date(numericToMs(text, unit)).toISOString();
    }

    if (action === 'To Unix') {
      const unit = normalizedUnit(
        options?.outputUnit || options?.unit,
        OUTPUT_UNITS,
        'Seconds',
      );
      return msToUnit(isoToMs(text), unit);
    }

    throw new Error(`Unsupported operation: "${action}"`);
  },
};
