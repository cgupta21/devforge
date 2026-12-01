/**
 * Cron Expression Builder Tool
 * Parses and builds standard 5-field cron expressions (minute, hour, day-of-month, month, day-of-week)
 * with human-readable descriptions, presets, and calculated next execution timestamps.
 */

export const CRON_PRESETS = [
  { name: 'Every minute', expr: '* * * * *' },
  { name: 'Every 5 minutes', expr: '*/5 * * * *' },
  { name: 'Every hour', expr: '0 * * * *' },
  { name: 'Every day at midnight', expr: '0 0 * * *' },
  { name: 'Every weekday at 9:00 AM', expr: '0 9 * * 1-5' },
  { name: 'Every Sunday at midnight', expr: '0 0 * * 0' },
  { name: 'First day of every month at midnight', expr: '0 0 1 * *' },
];

function validateCronField(field, minValue, maxValue, label) {
  if (field === '*') return;

  for (const part of field.split(',')) {
    if (!part) {
      throw new Error(`${label} field contains an empty value.`);
    }

    let range = part;
    let step = 1;
    if (part.includes('/')) {
      const pieces = part.split('/');
      if (pieces.length !== 2 || !/^\d+$/.test(pieces[1])) {
        throw new Error(`${label} step must be a positive integer.`);
      }
      step = Number(pieces[1]);
      if (step < 1) {
        throw new Error(`${label} step must be a positive integer.`);
      }
      range = pieces[0];
    }

    let start;
    let end;
    if (range === '*') {
      start = minValue;
      end = maxValue;
    } else if (range.includes('-')) {
      const pieces = range.split('-');
      if (
        pieces.length !== 2 ||
        !pieces.every((piece) => /^\d+$/.test(piece))
      ) {
        throw new Error(`${label} range must use integer values.`);
      }
      start = Number(pieces[0]);
      end = Number(pieces[1]);
      if (start > end) {
        throw new Error(`${label} range is reversed.`);
      }
    } else {
      if (!/^\d+$/.test(range)) {
        throw new Error(
          `${label} field supports numbers, ranges, lists and steps only.`,
        );
      }
      start = Number(range);
      end = start;
    }

    if (start < minValue || end > maxValue) {
      throw new Error(
        `${label} value must be between ${minValue} and ${maxValue}.`,
      );
    }
  }
}

export function validateCronExpression(expr) {
  if (typeof expr !== 'string' || !expr.trim()) {
    throw new Error('Provide a five-field cron expression.');
  }
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) {
    throw new Error(
      `Cron expression must have exactly 5 fields (minute, hour, dom, month, dow). Got ${fields.length}.`,
    );
  }

  validateCronField(fields[0], 0, 59, 'Minute');
  validateCronField(fields[1], 0, 23, 'Hour');
  validateCronField(fields[2], 1, 31, 'Day of month');
  validateCronField(fields[3], 1, 12, 'Month');
  validateCronField(fields[4], 0, 7, 'Day of week');
  return fields;
}

/**
 * Explains a standard 5-field cron expression in plain English.
 */
export function explainCron(expr) {
  const [min, hr, dom, mon, dow] = validateCronExpression(expr);

  let desc = 'Runs ';
  if (min === '*' && hr === '*') desc += 'every minute ';
  else if (min.startsWith('*/')) desc += `every ${min.slice(2)} minutes `;
  else if (hr === '*') desc += `at minute ${min} of every hour `;
  else desc += `at ${hr.padStart(2, '0')}:${min.padStart(2, '0')} `;

  if (dom !== '*') desc += `on day ${dom} of the month `;
  if (mon !== '*') desc += `in month ${mon} `;

  if (dow === '1-5') desc += 'every weekday (Mon-Fri) ';
  else if (dow === '0' || dow === '7') desc += 'on Sundays ';
  else if (dow !== '*') desc += `on day-of-week ${dow} `;

  return desc.trim();
}

/**
 * Parses a single cron field pattern and returns true if the value matches.
 */
function matchCronField(pattern, val, minVal, maxVal) {
  if (pattern === '*') return true;

  const parts = pattern.split(',');
  for (const part of parts) {
    if (part.includes('/')) {
      const [range, stepStr] = part.split('/');
      const step = parseInt(stepStr, 10);
      if (isNaN(step) || step <= 0) continue;

      let start = minVal;
      let end = maxVal;
      if (range !== '*') {
        if (range.includes('-')) {
          const [s, e] = range.split('-').map((n) => parseInt(n, 10));
          start = s;
          end = e;
        } else {
          start = parseInt(range, 10);
        }
      }
      if (val >= start && val <= end && (val - start) % step === 0) {
        return true;
      }
    } else if (part.includes('-')) {
      const [s, e] = part.split('-').map((n) => parseInt(n, 10));
      if (val >= s && val <= e) return true;
    } else {
      const target = parseInt(part, 10);
      if (val === target) return true;
    }
  }

  return false;
}

/**
 * Calculates upcoming real execution times for a standard 5-field cron expression.
 */
export function getNextCronExecutions(expr, count = 5, fromDate = null) {
  const [minField, hrField, domField, monField, dowField] =
    validateCronExpression(expr);

  const executions = [];
  let d = fromDate ? new Date(fromDate) : new Date();
  if (Number.isNaN(d.getTime())) {
    throw new Error('Reference time must be a valid date and time.');
  }
  d.setUTCSeconds(0, 0);

  // Advance by 1 minute to start checking from next minute
  d = new Date(d.getTime() + 60000);

  // Maximum scan depth: 5 years (to prevent infinite loops on impossible dates like Feb 30)
  const maxIterations = 500000;
  let iterations = 0;

  while (executions.length < count && iterations < maxIterations) {
    iterations++;

    const month = d.getUTCMonth() + 1; // 1-12
    if (!matchCronField(monField, month, 1, 12)) {
      d.setUTCMonth(d.getUTCMonth() + 1, 1);
      d.setUTCHours(0, 0, 0, 0);
      continue;
    }

    const dom = d.getUTCDate(); // 1-31
    const dow = d.getUTCDay(); // 0-6 (0=Sun)
    const domMatch = matchCronField(domField, dom, 1, 31);
    const dowMatch =
      matchCronField(dowField, dow, 0, 6) ||
      (dow === 0 && matchCronField(dowField, 7, 1, 7));

    let dayMatches = false;
    if (domField === '*' && dowField === '*') {
      dayMatches = true;
    } else if (domField !== '*' && dowField === '*') {
      dayMatches = domMatch;
    } else if (domField === '*' && dowField !== '*') {
      dayMatches = dowMatch;
    } else {
      // Both specified: POSIX standard union
      dayMatches = domMatch || dowMatch;
    }

    if (!dayMatches) {
      d.setUTCDate(d.getUTCDate() + 1);
      d.setUTCHours(0, 0, 0, 0);
      continue;
    }

    const hour = d.getUTCHours();
    if (!matchCronField(hrField, hour, 0, 23)) {
      d.setUTCHours(d.getUTCHours() + 1, 0, 0, 0);
      continue;
    }

    const minute = d.getUTCMinutes();
    if (!matchCronField(minField, minute, 0, 59)) {
      d.setUTCMinutes(d.getUTCMinutes() + 1, 0, 0);
      continue;
    }

    // Found match
    executions.push(d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC');
    d = new Date(d.getTime() + 60000);
  }

  return executions;
}

export const cronBuilderTool = {
  id: 'cron-builder',
  name: 'Cron Expression Builder',
  category: 'Testing',
  symbol: '⏱📅',
  desc: 'Build, validate, and explain standard 5-field cron schedule expressions with next execution times.',
  actions: ['Explain Cron'],
  example: '0 9 * * 1-5',
  options: [
    {
      id: 'preset',
      label: 'Standard Presets',
      type: 'select',
      choices: ['(Custom Input)', ...CRON_PRESETS.map((p) => p.name)],
      default: '(Custom Input)',
    },
  ],
  run: (input, action = 'Explain Cron', options = {}) => {
    if (typeof input !== 'string' || !input.trim()) {
      throw new Error('Provide a five-field cron expression.');
    }
    let expr = input.trim();
    if (options.preset && options.preset !== '(Custom Input)') {
      const match = CRON_PRESETS.find((p) => p.name === options.preset);
      if (match) expr = match.expr;
    }

    const referenceTime =
      typeof options.referenceTime === 'string' && options.referenceTime.trim()
        ? options.referenceTime.trim()
        : null;
    if (referenceTime) {
      const milliseconds = Date.parse(referenceTime);
      if (!Number.isFinite(milliseconds)) {
        throw new Error('Reference time must be a valid ISO date and time.');
      }
      const normalized = new Date(milliseconds).toISOString();
      if (
        /^\d{4}-\d{2}-\d{2}T/.test(referenceTime) &&
        referenceTime.slice(0, 10) !== normalized.slice(0, 10)
      ) {
        throw new Error('Reference time must be a valid calendar date.');
      }
    }

    const explanation = explainCron(expr);
    const nextTimes = getNextCronExecutions(expr, 5, referenceTime);

    return JSON.stringify(
      {
        expression: expr,
        dialect:
          'Standard 5-field POSIX Cron (minute, hour, day-of-month, month, day-of-week)',
        humanReadable: explanation,
        referenceTime: referenceTime
          ? new Date(referenceTime).toISOString()
          : 'Current browser time',
        nextUpcomingExecutions: nextTimes,
        scanNotice: nextTimes.length
          ? null
          : 'No execution times found within the five-year scan window.',
        fieldLegend: {
          field1: 'minute (0 - 59)',
          field2: 'hour (0 - 23)',
          field3: 'day of month (1 - 31)',
          field4: 'month (1 - 12)',
          field5: 'day of week (0 - 6, 0 = Sunday, 7 = Sunday)',
        },
      },
      null,
      2,
    );
  },
};
