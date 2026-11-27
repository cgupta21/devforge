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

/**
 * Converts any valid date or timestamp into structured global representations.
 */
export function convertDateTime(inputStr, customTimezone = '') {
  let date;

  if (!inputStr || !inputStr.trim()) {
    date = new Date();
  } else {
    const s = inputStr.trim();
    if (/^\d{10}$/.test(s)) {
      date = new Date(parseInt(s, 10) * 1000);
    } else if (/^\d{13}$/.test(s)) {
      date = new Date(parseInt(s, 10));
    } else {
      date = new Date(s);
    }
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
    if (!timezonesToFormat.includes(cleaned)) {
      timezonesToFormat.unshift(cleaned);
    }
  }

  for (const tz of timezonesToFormat) {
    try {
      tzRepresentations[tz] = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        dateStyle: 'full',
        timeStyle: 'long',
      }).format(date);
    } catch {
      tzRepresentations[tz] = `Error: Unsupported IANA time zone "${tz}"`;
    }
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
  example: '2026-11-26T12:00:00Z',
  options: [
    {
      id: 'customTz',
      label: 'Custom IANA Timezone',
      type: 'text',
      default: '',
    },
  ],
  run: (input, action = 'Convert Date', options = {}) => {
    const res = convertDateTime(input, options.customTz);
    return JSON.stringify(res, null, 2);
  },
};
