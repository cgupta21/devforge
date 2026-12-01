/**
 * Date & Time Workspace Browser Tests
 *
 * Each test drives the built application in a real browser and compares the
 * visible results with hand-written, independently known date and timestamp
 * fixtures. No Date & Time engine is imported.
 */

import { before, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import {
  openWorkspace,
  startWorkspaceBrowser,
  verifyWorkspaceLayouts,
} from './browser.mjs';

const browserName = process.env.DEVFORGE_TEST_BROWSER || 'chromium';
let session;

before(async (t) => {
  session = await startWorkspaceBrowser(t, browserName, {
    origin: process.env.DEVFORGE_WORKSPACE_ORIGIN,
  });
});

async function setOptions(page, options = {}) {
  for (const [id, value] of Object.entries(options)) {
    const control = page.locator(`#opt-${id}`);
    expect(await control.count(), `option #opt-${id}`).toBe(1);
    const type = await control.getAttribute('type');
    if (type === null) await control.selectOption(String(value));
    else await control.fill(String(value));
  }
}

async function runTool(page, action, { input, options = {} } = {}) {
  if (input !== undefined) await page.locator('#input').fill(input);
  await setOptions(page, options);
  await page.locator(`button.run[data-action="${action}"]`).click();
  await expect(page.locator('#status')).toContainText('Completed', {
    timeout: 15000,
  });
  const output = await page.locator('#output').inputValue();
  expect(output, 'output must not contain placeholder values').not.toMatch(
    /\bundefined\b|\bNaN\b|Invalid Date|\[object Object\]/,
  );
  return output;
}

async function expectFailure(page, action, { input = '', options = {} } = {}) {
  await page.locator('#input').fill(input);
  await setOptions(page, options);
  await page.locator(`button.run[data-action="${action}"]`).click();
  await expect(page.locator('#status')).toContainText('Error:', {
    timeout: 15000,
  });
  await expect(page.locator('#output')).toHaveValue('');
  await expect(page.locator('#interactive-container')).toBeHidden();
}

async function expectClipboard(context, page, expected) {
  if (browserName !== 'chromium') return;
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#copy').click();
  await expect(page.locator('#status')).toContainText('Copied to clipboard');
  const normalize = (value) => value.replace(/\r\n/g, '\n');
  expect(
    normalize(await page.evaluate(() => navigator.clipboard.readText())),
  ).toBe(normalize(expected));
}

async function expectDownload(page, filename, expected) {
  const pending = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe(filename);
  const normalize = (value) => value.replace(/\r\n/g, '\n');
  expect(normalize(await readFile(await download.path(), 'utf8'))).toBe(
    normalize(expected),
  );
}

function watchRequests(page) {
  const requests = [];
  page.on('request', (request) => requests.push(request.url()));
  return requests;
}

async function expectLocalOnly(page, requests) {
  const resources = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter((url) => !url.startsWith(location.origin)),
  );
  const external = [...requests, ...resources].filter(
    (url) => !url.startsWith(session.origin) && !url.startsWith('data:'),
  );
  expect(external).toEqual([]);
}

async function expectStaleAndReset(page, defaults) {
  await setOptions(page, defaults);
  await page.locator('#input').fill('stale input');
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');

  await page.locator('#clear').click();
  await expect(page.locator('#input')).toHaveValue('');
  await expect(page.locator('#output')).toHaveValue('');

  await page.locator('#reset').click();
  for (const [id, value] of Object.entries(defaults)) {
    await expect(page.locator(`#opt-${id}`)).toHaveValue(String(value));
  }
  await expect(page.locator('#output')).toHaveValue('');
  await expect(page.locator('#status')).toContainText('Defaults restored.');
}

test('Date & Time Converter maps epoch units, timezones and DST correctly', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'datetime-converter',
    { timezoneId: 'UTC' },
  );
  const requests = watchRequests(page);

  await expect(page.locator('#opt-timestampUnit')).toHaveValue('Auto');
  await expect(page.locator('#opt-customTz')).toHaveValue('');
  await expect(
    page.locator('button.run[data-action="Convert Date"]'),
  ).toHaveCount(1);
  await expect(page.locator('#now')).toHaveCount(1);
  await expect(page.locator('#reset')).toHaveCount(1);

  await page.locator('#opt-timestampUnit').selectOption('Seconds');
  await expect(page.locator('#status')).toContainText(
    'Options changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');
  await expectStaleAndReset(page, { timestampUnit: 'Auto', customTz: '' });

  const epochOutput = await runTool(page, 'Convert Date', {
    input: '0',
    options: { timestampUnit: 'Seconds', customTz: '' },
  });
  const epoch = JSON.parse(epochOutput);
  expect(epoch.iso8601).toBe('1970-01-01T00:00:00.000Z');
  expect(epoch.unixTimestampSeconds).toBe(0);
  expect(epoch.unixTimestampMilliseconds).toBe(0);
  expect(epoch.utcFormatted).toBe('Thu, 01 Jan 1970 00:00:00 GMT');
  expect(
    await runTool(page, 'Convert Date', {
      input: '0',
      options: { timestampUnit: 'Seconds', customTz: '' },
    }),
  ).toBe(epochOutput);

  const oneSecond = JSON.parse(
    await runTool(page, 'Convert Date', { input: '1' }),
  );
  expect(oneSecond.iso8601).toBe('1970-01-01T00:00:01.000Z');
  expect(oneSecond.unixTimestampMilliseconds).toBe(1000);
  const beforeEpoch = JSON.parse(
    await runTool(page, 'Convert Date', { input: '-1' }),
  );
  expect(beforeEpoch.iso8601).toBe('1969-12-31T23:59:59.000Z');
  expect(beforeEpoch.unixTimestampSeconds).toBe(-1);
  expect(beforeEpoch.unixTimestampMilliseconds).toBe(-1000);

  const modern = JSON.parse(
    await runTool(page, 'Convert Date', { input: '1704067200' }),
  );
  expect(modern.iso8601).toBe('2024-01-01T00:00:00.000Z');
  expect(modern.unixTimestampSeconds).toBe(1704067200);
  expect(modern.unixTimestampMilliseconds).toBe(1704067200000);

  const year2038 = JSON.parse(
    await runTool(page, 'Convert Date', { input: '2147483647' }),
  );
  expect(year2038.iso8601).toBe('2038-01-19T03:14:07.000Z');
  const after2038 = JSON.parse(
    await runTool(page, 'Convert Date', { input: '2147483648' }),
  );
  expect(after2038.iso8601).toBe('2038-01-19T03:14:08.000Z');

  const zones = JSON.parse(
    await runTool(page, 'Convert Date', {
      input: '2024-01-01T00:00:00Z',
      options: { customTz: 'Asia/Kathmandu' },
    }),
  );
  expect(zones.timezones['UTC']).toContain('January 1, 2024');
  expect(zones.timezones['UTC']).toContain('12:00:00');
  expect(zones.timezones['Asia/Kolkata']).toContain('5:30:00');
  expect(zones.timezones['Asia/Kathmandu']).toContain('5:45:00');
  expect(zones.timezones['Asia/Tokyo']).toContain('9:00:00');
  expect(zones.timezones['America/New_York']).toContain('December 31, 2023');
  expect(zones.timezones['America/New_York']).toContain('7:00:00');
  expect(zones.timezones['America/Los_Angeles']).toContain('4:00:00');

  const summer = JSON.parse(
    await runTool(page, 'Convert Date', { input: '2024-07-01T00:00:00Z' }),
  );
  expect(summer.timezones['America/New_York']).toContain('June 30, 2024');
  expect(summer.timezones['America/New_York']).toContain('8:00:00');
  expect(summer.timezones['America/Los_Angeles']).toContain('5:00:00');

  const springBefore = JSON.parse(
    await runTool(page, 'Convert Date', {
      input: '2024-03-10T06:59:00Z',
    }),
  );
  const springAfter = JSON.parse(
    await runTool(page, 'Convert Date', {
      input: '2024-03-10T07:00:00Z',
    }),
  );
  expect(springBefore.timezones['America/New_York']).toContain('1:59:00');
  expect(springAfter.timezones['America/New_York']).toContain('3:00:00');

  const autumnFirst = JSON.parse(
    await runTool(page, 'Convert Date', {
      input: '2024-11-03T05:30:00Z',
    }),
  );
  const autumnSecond = JSON.parse(
    await runTool(page, 'Convert Date', {
      input: '2024-11-03T06:30:00Z',
    }),
  );
  expect(autumnFirst.timezones['America/New_York']).toContain('1:30:00');
  expect(autumnSecond.timezones['America/New_York']).toContain('1:30:00');
  expect(autumnFirst.timezones['America/New_York']).not.toBe(
    autumnSecond.timezones['America/New_York'],
  );

  expect(
    JSON.parse(
      await runTool(page, 'Convert Date', {
        input: '1000000',
        options: { timestampUnit: 'Microseconds' },
      }),
    ).iso8601,
  ).toBe('1970-01-01T00:00:01.000Z');
  expect(
    JSON.parse(
      await runTool(page, 'Convert Date', {
        input: '1000000000',
        options: { timestampUnit: 'Nanoseconds' },
      }),
    ).iso8601,
  ).toBe('1970-01-01T00:00:01.000Z');

  await expectFailure(page, 'Convert Date', { input: '' });
  await expectFailure(page, 'Convert Date', { input: 'not-a-date' });
  await expectFailure(page, 'Convert Date', {
    input: '0',
    options: { customTz: 'Mars/Olympus' },
  });

  await setOptions(page, { timestampUnit: 'Auto', customTz: '' });
  await page.clock.install({ time: new Date('2024-01-01T00:00:00.000Z') });
  await page.clock.setFixedTime(new Date('2024-01-01T00:00:00.000Z'));
  await page.locator('#now').click();
  await expect(page.locator('#input')).toHaveValue('1704067200');
  await expect(page.locator('#status')).toContainText(
    'Current UTC time loaded.',
  );
  expect(
    JSON.parse(await runTool(page, 'Convert Date', { input: '1704067200' }))
      .iso8601,
  ).toBe('2024-01-01T00:00:00.000Z');

  await page.locator('#example').click();
  await expect(page.locator('#input')).toHaveValue('2024-01-01T00:00:00Z');
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  expect(
    JSON.parse(await runTool(page, 'Convert Date', {})).unixTimestampSeconds,
  ).toBe(1704067200);

  await runTool(page, 'Convert Date', {
    input: '0',
    options: { timestampUnit: 'Seconds', customTz: '' },
  });
  await expectClipboard(context, page, epochOutput);
  await expectDownload(page, 'datetime-converter-export.json', epochOutput);
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await verifyWorkspaceLayouts(page, 'datetime-converter', browserName);
});

test('Date Difference Calculator rejects invalid calendar dates and computes UTC differences', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'date-difference',
    { timezoneId: 'UTC' },
  );
  const requests = watchRequests(page);

  await expect(page.locator('#opt-start')).toHaveValue('');
  await expect(page.locator('#opt-end')).toHaveValue('');
  await expect(page.locator('#opt-start')).toHaveAttribute(
    'aria-label',
    'Start Date',
  );
  await expect(page.locator('#opt-end')).toHaveAttribute(
    'aria-label',
    'End Date',
  );
  await expect(
    page.locator('button.run[data-action="Calculate Difference"]'),
  ).toHaveCount(1);
  await expect(page.locator('#now')).toHaveCount(0);
  await expect(page.locator('#reset')).toHaveCount(1);

  await page.locator('#opt-start').fill('2000-01-01');
  await expect(page.locator('#status')).toContainText(
    'Options changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');
  await expectStaleAndReset(page, { start: '', end: '' });

  const leapOutput = await runTool(page, 'Calculate Difference', {
    options: { start: '2024-02-28', end: '2024-03-01' },
  });
  const expectedLeap = JSON.stringify(
    {
      start: '2024-02-28T00:00:00.000Z',
      end: '2024-03-01T00:00:00.000Z',
      reversed: false,
      elapsed: {
        days: 2,
        weeks: 0,
        hours: 48,
        minutes: 2880,
        seconds: 172800,
      },
      calendar: {
        calendarDays: 2,
        weekdaysOnly: 2,
        weekendDays: 0,
      },
      note: 'Calendar days and weekdays are counted on UTC date boundaries; elapsed time uses absolute milliseconds.',
    },
    null,
    2,
  );
  expect(leapOutput).toBe(expectedLeap);
  expect(
    await runTool(page, 'Calculate Difference', {
      options: { start: '2024-02-28', end: '2024-03-01' },
    }),
  ).toBe(expectedLeap);

  const nonLeap = JSON.parse(
    await runTool(page, 'Calculate Difference', {
      options: { start: '2023-02-28', end: '2023-03-01' },
    }),
  );
  expect(nonLeap.calendar.calendarDays).toBe(1);
  expect(nonLeap.elapsed.hours).toBe(24);
  expect(nonLeap.calendar.weekdaysOnly).toBe(1);

  const year2000 = JSON.parse(
    await runTool(page, 'Calculate Difference', {
      options: { start: '2000-02-29', end: '2000-03-01' },
    }),
  );
  expect(year2000.start).toBe('2000-02-29T00:00:00.000Z');
  expect(year2000.calendar.calendarDays).toBe(1);

  const reversed = JSON.parse(
    await runTool(page, 'Calculate Difference', {
      options: { start: '2024-03-01', end: '2024-02-28' },
    }),
  );
  expect(reversed.reversed).toBe(true);
  expect(reversed.calendar.calendarDays).toBe(2);
  const identical = JSON.parse(
    await runTool(page, 'Calculate Difference', {
      options: { start: '2024-01-01', end: '2024-01-01' },
    }),
  );
  expect(identical.elapsed.seconds).toBe(0);
  expect(identical.calendar.weekdaysOnly).toBe(0);

  await expectFailure(page, 'Calculate Difference', {
    options: { start: '1900-02-29', end: '1900-03-01' },
  });
  await expectFailure(page, 'Calculate Difference', {
    options: { start: '2100-02-29', end: '2100-03-01' },
  });
  await expectFailure(page, 'Calculate Difference', {
    options: { start: '2024-02-30', end: '2024-03-01' },
  });
  await expectFailure(page, 'Calculate Difference', {
    input: '03/04/2024,2024-03-05',
  });
  await expectFailure(page, 'Calculate Difference', {
    input: '{bad json',
  });
  await expectFailure(page, 'Calculate Difference');

  await page.locator('#file').setInputFiles({
    name: 'dates.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"start":"2024-02-28","end":"2024-03-01"}'),
  });
  await expect(page.locator('#opt-start')).toHaveValue('2024-02-28');
  await expect(page.locator('#opt-end')).toHaveValue('2024-03-01');
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  expect(await runTool(page, 'Calculate Difference', {})).toBe(expectedLeap);

  await page.locator('#example').click();
  await expect(page.locator('#opt-start')).toHaveValue('2024-02-28');
  await expect(page.locator('#opt-end')).toHaveValue('2024-03-01');
  expect(await runTool(page, 'Calculate Difference', {})).toBe(expectedLeap);

  await expectClipboard(context, page, expectedLeap);
  await expectDownload(page, 'date-difference-export.json', expectedLeap);
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await verifyWorkspaceLayouts(page, 'date-difference', browserName);
});

test('Unix Timestamp honors explicit units in a non-UTC browser context', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'timestamp',
    { timezoneId: 'Asia/Kolkata' },
  );
  const requests = watchRequests(page);

  await expect(page.locator('#opt-inputUnit')).toHaveValue('Auto');
  await expect(page.locator('#opt-outputUnit')).toHaveValue('Seconds');
  await expect(page.locator('button.run')).toHaveCount(2);
  await expect(page.locator('button.run[data-action="To ISO"]')).toHaveCount(1);
  await expect(page.locator('button.run[data-action="To Unix"]')).toHaveCount(
    1,
  );
  await expect(page.locator('#now')).toHaveCount(1);
  await expect(page.locator('#reset')).toHaveCount(1);

  await page.locator('#opt-outputUnit').selectOption('Milliseconds');
  await expect(page.locator('#status')).toContainText(
    'Options changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');
  await expectStaleAndReset(page, {
    inputUnit: 'Auto',
    outputUnit: 'Seconds',
  });

  const epochIso = await runTool(page, 'To ISO', {
    input: '0',
    options: { inputUnit: 'Seconds' },
  });
  expect(epochIso).toBe('1970-01-01T00:00:00.000Z');
  expect(
    await runTool(page, 'To ISO', {
      input: '0',
      options: { inputUnit: 'Seconds' },
    }),
  ).toBe(epochIso);
  expect(await runTool(page, 'To ISO', { input: '1' })).toBe(
    '1970-01-01T00:00:01.000Z',
  );
  expect(await runTool(page, 'To ISO', { input: '-1' })).toBe(
    '1969-12-31T23:59:59.000Z',
  );
  expect(
    await runTool(page, 'To ISO', {
      input: '1000',
      options: { inputUnit: 'Milliseconds' },
    }),
  ).toBe('1970-01-01T00:00:01.000Z');
  expect(
    await runTool(page, 'To ISO', {
      input: '1000000',
      options: { inputUnit: 'Microseconds' },
    }),
  ).toBe('1970-01-01T00:00:01.000Z');
  expect(
    await runTool(page, 'To ISO', {
      input: '1000000000',
      options: { inputUnit: 'Nanoseconds' },
    }),
  ).toBe('1970-01-01T00:00:01.000Z');
  expect(
    await runTool(page, 'To ISO', {
      input: '0.5',
      options: { inputUnit: 'Seconds' },
    }),
  ).toBe('1970-01-01T00:00:00.500Z');
  expect(
    await runTool(page, 'To ISO', {
      input: '1000000000000000000',
      options: { inputUnit: 'Nanoseconds' },
    }),
  ).toBe('2001-09-09T01:46:40.000Z');
  expect(
    await runTool(page, 'To ISO', {
      input: '2147483647',
      options: { inputUnit: 'Seconds' },
    }),
  ).toBe('2038-01-19T03:14:07.000Z');

  expect(
    await runTool(page, 'To Unix', {
      input: '2024-01-01T00:00:00.000Z',
      options: { outputUnit: 'Seconds' },
    }),
  ).toBe('1704067200');
  expect(
    await runTool(page, 'To Unix', {
      input: '2024-01-01T00:00:00.000Z',
      options: { outputUnit: 'Milliseconds' },
    }),
  ).toBe('1704067200000');
  expect(
    await runTool(page, 'To Unix', {
      input: '2024-01-01T00:00:00.000Z',
      options: { outputUnit: 'Microseconds' },
    }),
  ).toBe('1704067200000000');
  expect(
    await runTool(page, 'To Unix', {
      input: '2024-01-01T00:00:00.000Z',
      options: { outputUnit: 'Nanoseconds' },
    }),
  ).toBe('1704067200000000000');
  expect(
    await runTool(page, 'To Unix', {
      input: '1969-12-31T23:59:59.000Z',
      options: { outputUnit: 'Seconds' },
    }),
  ).toBe('-1');
  expect(
    await runTool(page, 'To Unix', {
      input: '2038-01-19T03:14:07.000Z',
      options: { outputUnit: 'Seconds' },
    }),
  ).toBe('2147483647');

  await expectFailure(page, 'To ISO', { input: '' });
  await expectFailure(page, 'To ISO', { input: 'not-a-number' });
  await expectFailure(page, 'To Unix', { input: '' });
  await expectFailure(page, 'To Unix', { input: '03/04/2024' });

  await page.locator('#opt-inputUnit').selectOption('Milliseconds');
  await page.clock.install({ time: new Date('2024-01-01T00:00:00.000Z') });
  await page.clock.setFixedTime(new Date('2024-01-01T00:00:00.000Z'));
  await page.locator('#now').click();
  await expect(page.locator('#input')).toHaveValue('1704067200000');
  await expect(page.locator('#status')).toContainText(
    'Current UTC time loaded.',
  );
  expect(
    await runTool(page, 'To ISO', {
      options: { inputUnit: 'Milliseconds' },
    }),
  ).toBe('2024-01-01T00:00:00.000Z');
  await setOptions(page, { inputUnit: 'Auto' });

  await page.locator('#file').setInputFiles({
    name: 'timestamp.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('1704067200000'),
  });
  await expect(page.locator('#input')).toHaveValue('1704067200000');
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  expect(
    await runTool(page, 'To ISO', {
      options: { inputUnit: 'Milliseconds' },
    }),
  ).toBe('2024-01-01T00:00:00.000Z');
  await setOptions(page, { inputUnit: 'Auto' });

  await page.locator('#example').click();
  await expect(page.locator('#input')).toHaveValue('1704067200');
  expect(await runTool(page, 'To ISO', {})).toBe('2024-01-01T00:00:00.000Z');

  await runTool(page, 'To ISO', { input: '0' });
  await expectClipboard(context, page, epochIso);
  await expectDownload(page, 'timestamp-export.txt', epochIso);
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await verifyWorkspaceLayouts(page, 'timestamp', browserName);
});
