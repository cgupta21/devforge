/**
 * Date Difference Calculator Tool
 * Calculates elapsed duration (seconds, minutes, hours, days, weeks) and calendar differences
 * between two dates with optional weekday and leap-year considerations.
 */

/**
 * Calculates differences between two dates.
 */
export function calculateDateDiff(startDateStr, endDateStr, options = {}) {
  const d1 = new Date(startDateStr);
  const d2 = new Date(endDateStr);

  if (isNaN(d1.getTime()))
    throw new Error(`Invalid start date: "${startDateStr}"`);
  if (isNaN(d2.getTime())) throw new Error(`Invalid end date: "${endDateStr}"`);

  const diffMs = Math.abs(d2.getTime() - d1.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const totalMinutes = Math.floor(totalSeconds / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  const totalDays = Math.floor(totalHours / 24);
  const totalWeeks = Math.floor(totalDays / 7);

  // Weekday counting (Monday to Friday)
  let weekdays = 0;
  let cur = new Date(Math.min(d1.getTime(), d2.getTime()));
  const end = new Date(Math.max(d1.getTime(), d2.getTime()));

  while (cur < end) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) weekdays++;
    cur.setDate(cur.getDate() + 1);
  }

  return {
    start: d1.toISOString(),
    end: d2.toISOString(),
    elapsed: {
      days: totalDays,
      weeks: totalWeeks,
      hours: totalHours,
      minutes: totalMinutes,
      seconds: totalSeconds,
    },
    calendar: {
      weekdaysOnly: weekdays,
      weekendDays: totalDays - weekdays,
    },
    note: 'Weekday counting includes Mon-Fri. Does not exclude local public holidays without a holiday calendar.',
  };
}

export const dateDifferenceTool = {
  id: 'date-difference',
  name: 'Date Difference Calculator',
  category: 'Date & time',
  symbol: '📆⏳',
  desc: 'Calculate exact elapsed duration, weeks, days, hours, and weekdays between two calendar dates.',
  actions: ['Calculate Difference'],
  example: JSON.stringify(
    {
      start: '2026-01-01T00:00:00Z',
      end: '2026-11-26T12:00:00Z',
    },
    null,
    2,
  ),
  options: [],
  run: (input, action = 'Calculate Difference', options = {}) => {
    let start = '2026-01-01T00:00:00Z';
    let end = '2026-11-26T12:00:00Z';

    if (input && input.trim()) {
      if (input.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(input);
          if (parsed.start) start = parsed.start;
          if (parsed.end) end = parsed.end;
        } catch {
          // ignore
        }
      } else {
        const parts = input
          .split(/[,;\n]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (parts.length >= 2) {
          start = parts[0];
          end = parts[1];
        } else {
          throw new Error(
            'Input must be a JSON object with "start" and "end" dates, or two comma-separated date strings.',
          );
        }
      }
    }

    const res = calculateDateDiff(start, end);
    return JSON.stringify(res, null, 2);
  },
};
