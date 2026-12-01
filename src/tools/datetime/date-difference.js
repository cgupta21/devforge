/**
 * Date Difference Calculator Tool
 * Calculates elapsed duration (seconds, minutes, hours, days, weeks) and
 * calendar differences between two dates, with weekday counts.
 */

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})[Tt ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|z|[+-]\d{2}:\d{2})?$/;
const DAY_MS = 86_400_000;

function isLeapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year, month) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function makeUtcDate(year, month, day, hour, minute, second, millisecond) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, millisecond);
  return date;
}

/**
 * Strictly parses ISO date-only or ISO date-time values. Date-only values and
 * date-times without an explicit offset are interpreted as UTC. Locale-specific
 * strings such as 03/04/2024 are intentionally rejected.
 */
function parseStrictDate(value, label) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${label} is required.`);
  }
  const text = value.trim();
  const dateOnly = text.match(DATE_ONLY);
  const dateTime = dateOnly ? null : text.match(DATE_TIME);
  const parts = dateOnly || dateTime;
  if (!parts) {
    throw new Error(
      `${label} must be an ISO date (YYYY-MM-DD) or ISO date-time with an optional timezone.`,
    );
  }

  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new Error(`Invalid calendar date for ${label}: "${text}"`);
  }

  let hour = 0;
  let minute = 0;
  let second = 0;
  let millisecond = 0;
  let offset = 'Z';

  if (dateTime) {
    hour = Number(parts[4]);
    minute = Number(parts[5]);
    second = parts[6] === undefined ? 0 : Number(parts[6]);
    millisecond = parts[7] ? Math.floor(Number(`0.${parts[7]}`) * 1000) : 0;
    offset = parts[8] || 'Z';
    if (hour > 23 || minute > 59 || second > 59) {
      throw new Error(`Invalid time component for ${label}: "${text}"`);
    }
    if (offset !== 'Z' && offset !== 'z') {
      const offsetHours = Number(offset.slice(1, 3));
      const offsetMinutes = Number(offset.slice(4, 6));
      if (offsetHours > 23 || offsetMinutes > 59) {
        throw new Error(`Invalid timezone offset for ${label}: "${text}"`);
      }
    }
  }

  const utcDate = makeUtcDate(
    year,
    month,
    day,
    hour,
    minute,
    second,
    millisecond,
  );
  if (!dateOnly && offset !== 'Z' && offset !== 'z') {
    return new Date(text.replace(' ', 'T'));
  }
  return utcDate;
}

/**
 * Calculates differences between two dates.
 */
export function calculateDateDiff(startDateStr, endDateStr) {
  const d1 = parseStrictDate(startDateStr, 'Start date');
  const d2 = parseStrictDate(endDateStr, 'End date');

  const diffMs = Math.abs(d2.getTime() - d1.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const totalMinutes = Math.floor(totalSeconds / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  const elapsedDays = Math.floor(totalHours / 24);
  const totalWeeks = Math.floor(elapsedDays / 7);

  const startCalendarDay = makeUtcDate(
    d1.getUTCFullYear(),
    d1.getUTCMonth() + 1,
    d1.getUTCDate(),
    0,
    0,
    0,
    0,
  ).getTime();
  const endCalendarDay = makeUtcDate(
    d2.getUTCFullYear(),
    d2.getUTCMonth() + 1,
    d2.getUTCDate(),
    0,
    0,
    0,
    0,
  ).getTime();
  const calendarDays = Math.abs(endCalendarDay - startCalendarDay) / DAY_MS;

  // Weekday counting is performed on UTC calendar days so results do not
  // depend on the browser's local timezone.
  let weekdays = 0;
  let cur = Math.min(startCalendarDay, endCalendarDay);
  const last = Math.max(startCalendarDay, endCalendarDay);
  while (cur < last) {
    const day = new Date(cur).getUTCDay();
    if (day !== 0 && day !== 6) weekdays++;
    cur += DAY_MS;
  }

  return {
    start: d1.toISOString(),
    end: d2.toISOString(),
    reversed: d2.getTime() < d1.getTime(),
    elapsed: {
      days: elapsedDays,
      weeks: totalWeeks,
      hours: totalHours,
      minutes: totalMinutes,
      seconds: totalSeconds,
    },
    calendar: {
      calendarDays,
      weekdaysOnly: weekdays,
      weekendDays: calendarDays - weekdays,
    },
    note: 'Calendar days and weekdays are counted on UTC date boundaries; elapsed time uses absolute milliseconds.',
  };
}

export const dateDifferenceTool = {
  id: 'date-difference',
  name: 'Date Difference Calculator',
  category: 'Date & time',
  symbol: '📆⏳',
  desc: 'Calculate exact elapsed duration, calendar days, weeks and weekdays between two ISO dates.',
  actions: ['Calculate Difference'],
  example: JSON.stringify({ start: '2024-02-28', end: '2024-03-01' }, null, 2),
  options: [
    { id: 'start', label: 'Start Date', type: 'date', default: '' },
    { id: 'end', label: 'End Date', type: 'date', default: '' },
  ],
  run: (input, action = 'Calculate Difference', options = {}) => {
    let start = options?.start;
    let end = options?.end;

    if (!start && !end) {
      const text = (input || '').trim();
      if (!text) {
        throw new Error('Enter a start and end date.');
      }
      if (text.startsWith('{')) {
        let parsed;
        try {
          parsed = JSON.parse(text);
        } catch {
          throw new Error('Start/end JSON could not be parsed.');
        }
        start = parsed.start;
        end = parsed.end;
      } else {
        const parts = text
          .split(/[,;\n]+/)
          .map((value) => value.trim())
          .filter(Boolean);
        if (parts.length !== 2) {
          throw new Error(
            'Input must be a JSON object with "start" and "end" dates, or two comma-separated ISO dates.',
          );
        }
        [start, end] = parts;
      }
    }

    const res = calculateDateDiff(start, end);
    return JSON.stringify(res, null, 2);
  },
};
