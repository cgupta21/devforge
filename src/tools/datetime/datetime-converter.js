/**
 * Date and Time Converter Tool
 * Comprehensive conversions between ISO 8601, Unix seconds/milliseconds,
 * UTC, and multiple target IANA time zones using native Intl APIs.
 */

export const POPULAR_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Tokyo',
  'Asia/Kolkata',
  'Australia/Sydney',
];

const NUMERIC_TIMESTAMP = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const MAX_DATE_MS = 8.64e15;

function timestampUnitFor(s) {
  const digits = s.replace(/^[+-]/, '').split(/[.eE]/)[0].length;
  if (digits === 13) return 'Milliseconds';
  if (digits === 10) return 'Seconds';
  return Math.abs(Number(s)) >= 1e11 ? 'Milliseconds' : 'Seconds';
}

function dateFromNumericTimestamp(s, unit) {
  const numeric = Number(s);
  const selectedUnit = !unit || unit === 'Auto' ? timestampUnitFor(s) : unit;
  const milliseconds =
    selectedUnit === 'Milliseconds'
      ? numeric
      : selectedUnit === 'Microseconds'
        ? numeric / 1e3
        : selectedUnit === 'Nanoseconds'
          ? numeric / 1e6
          : numeric * 1e3;

  if (!Number.isFinite(milliseconds) || Math.abs(milliseconds) > MAX_DATE_MS) {
    return new Date(NaN);
  }
  // JavaScript Date stores integer milliseconds. Smaller units are floored,
  // never advertised as exact sub-millisecond precision.
  return new Date(Math.floor(milliseconds));
}

/**
 * Converts any valid date or timestamp into structured global representations.
 * Numeric input detection preserves the original 10-digit seconds and
 * 13-digit milliseconds rules; other numeric values default to seconds unless
 * an explicit unit is supplied.
 */
export function convertDateTime(
  inputStr,
  customTimezone = '',
  timestampUnit = 'Auto',
) {
  let date;

  if (!inputStr || !inputStr.trim()) {
    throw new Error('Enter a date or timestamp.');
  }
  {
    const s = inputStr.trim();
    date = NUMERIC_TIMESTAMP.test(s)
      ? dateFromNumericTimestamp(s, timestampUnit)
      : new Date(s);
  }

  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date or timestamp: "${inputStr}"`);
  }

  const unixSeconds = Math.floor(date.getTime() / 1000);
  const unixMs = date.getTime();
  const isoUtc = date.toISOString();

  const tzRepresentations = {};
  const timezonesToFormat = [...POPULAR_TIMEZONES];

  if (customTimezone && customTimezone.trim()) {
    const cleaned = customTimezone.trim();
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: cleaned }).format(date);
    } catch {
      throw new Error(`Unsupported IANA time zone: "${cleaned}"`);
    }
    if (!timezonesToFormat.includes(cleaned)) {
      timezonesToFormat.unshift(cleaned);
    }
  }

  for (const tz of timezonesToFormat) {
    tzRepresentations[tz] = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      dateStyle: 'full',
      timeStyle: 'long',
    }).format(date);
  }

  return {
    iso8601: isoUtc,
    unixTimestampSeconds: unixSeconds,
    unixTimestampMilliseconds: unixMs,
    utcFormatted: date.toUTCString(),
    timezones: tzRepresentations,
  };
}

export const dateTimeConverterTool = {
  id: 'datetime-converter',
  name: 'Date & Time Converter',
  category: 'Date & time',
  symbol: '📅🕒',
  desc: 'Convert ISO 8601 dates and Unix timestamps into global IANA time zones using native Intl formatters.',
  actions: ['Convert Date'],
  example: '2024-01-01T00:00:00Z',
  options: [
    {
      id: 'timestampUnit',
      label: 'Timestamp Unit',
      type: 'select',
      choices: [
        'Auto',
        'Seconds',
        'Milliseconds',
        'Microseconds',
        'Nanoseconds',
      ],
      default: 'Auto',
    },
    {
      id: 'customTz',
      label: 'Custom IANA Timezone',
      type: 'text',
      default: '',
    },
  ],
  run: (input, action = 'Convert Date', options = {}) => {
    const res = convertDateTime(
      input,
      options.customTz,
      options.timestampUnit || options.unit || 'Auto',
    );
    return JSON.stringify(res, null, 2);
  },
};
