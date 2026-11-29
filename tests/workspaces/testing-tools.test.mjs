/**
 * Testing Workspace Browser Tests
 *
 * Each test drives the built application in a real browser and compares the
 * visible results with hand-written, independently known fixtures. No Testing
 * engine is imported.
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
    if ((await control.evaluate((el) => el.tagName)) === 'SELECT')
      await control.selectOption(String(value));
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
    /\bundefined\b|\bNaN\b|\[object Object\]/,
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

test('MIME Type Inspector detects signatures, validates bytes and imports local files', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'mime-inspector',
  );
  const requests = watchRequests(page);

  await expect(page.locator('#opt-filename')).toHaveValue('');
  await expect(page.locator('#opt-filename')).toHaveAttribute(
    'aria-label',
    'Source Filename',
  );
  await expect(
    page.locator('button.run[data-action="Inspect Bytes"]'),
  ).toHaveCount(1);
  await expect(page.locator('#reset')).toHaveCount(1);
  await expect(page.locator('#file')).toHaveCount(1);

  await page.locator('#opt-filename').fill('stale.png');
  await expect(page.locator('#status')).toContainText(
    'Options changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');

  await page.locator('#clear').click();
  await expect(page.locator('#input')).toHaveValue('');
  await expect(page.locator('#opt-filename')).toHaveValue('');
  await page.locator('#reset').click();
  await expect(page.locator('#opt-filename')).toHaveValue('');
  await expect(page.locator('#status')).toContainText('Defaults restored.');

  const safetyDisclaimer =
    'File signature analysis establishes format headers only and does not determine whether executable/script payloads or macro content are safe.';
  const pngOutput = await runTool(page, 'Inspect Bytes', {
    input: '89 50 4E 47 0D 0A 1A 0A',
    options: { filename: 'photo.png' },
  });
  const expectedPng = JSON.stringify(
    {
      filename: 'photo.png',
      byteLength: 8,
      initialHexSignature: '89 50 4E 47 0D 0A 1A 0A',
      detectedMimeType: 'image/png',
      signatureMatched: true,
      extensionMismatch: false,
      warning: null,
      safetyDisclaimer,
    },
    null,
    2,
  );
  expect(pngOutput).toBe(expectedPng);
  expect(
    await runTool(page, 'Inspect Bytes', {
      input: '89 50 4E 47 0D 0A 1A 0A',
      options: { filename: 'photo.png' },
    }),
  ).toBe(expectedPng);
  await expect(page.locator('#interactive-container')).toBeVisible();
  await expect(page.locator('#interactive-container')).toContainText(
    'Structured Result',
  );
  await expect(page.locator('#interactive-container')).toContainText(
    'image/png',
  );

  const pdf = JSON.parse(
    await runTool(page, 'Inspect Bytes', {
      input: 'hex:0x25,50:44-46',
      options: { filename: 'report.pdf' },
    }),
  );
  expect(pdf.detectedMimeType).toBe('application/pdf');
  expect(pdf.byteLength).toBe(4);
  expect(pdf.initialHexSignature).toBe('25 50 44 46');
  expect(pdf.extensionMismatch).toBe(false);

  const mismatch = JSON.parse(
    await runTool(page, 'Inspect Bytes', {
      input: '89 50 4E 47 0D 0A 1A 0A',
      options: { filename: 'photo.txt' },
    }),
  );
  expect(mismatch.detectedMimeType).toBe('image/png');
  expect(mismatch.extensionMismatch).toBe(true);
  expect(mismatch.warning).toBe(
    'Warning: File extension does not match the binary file signature (image/png).',
  );

  const unknown = JSON.parse(
    await runTool(page, 'Inspect Bytes', {
      input: '00 01 02 03',
      options: { filename: 'archive.png' },
    }),
  );
  expect(unknown.detectedMimeType).toBe('application/octet-stream');
  expect(unknown.signatureMatched).toBe(false);
  expect(unknown.extensionMismatch).toBe(false);

  const text = JSON.parse(
    await runTool(page, 'Inspect Bytes', {
      input: 'text:ID3AudioHeader',
      options: { filename: 'song.mp3' },
    }),
  );
  expect(text.detectedMimeType).toBe('audio/mpeg');
  expect(text.byteLength).toBe(14);

  await expectFailure(page, 'Inspect Bytes', { input: '89 50 4' });
  await expectFailure(page, 'Inspect Bytes', { input: 'not hex bytes' });
  await expectFailure(page, 'Inspect Bytes', { input: '' });
  await expectFailure(page, 'Inspect Bytes', { input: 'text:' });

  const imported = new Uint8Array(80);
  imported.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  await page.locator('#file').setInputFiles({
    name: 'chart.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(imported),
  });
  await expect(page.locator('#opt-filename')).toHaveValue('chart.jpg');
  await expect(page.locator('#status')).toContainText('Imported chart.jpg');
  expect(await page.locator('#input').inputValue()).toContain('…');
  const importedResult = JSON.parse(await runTool(page, 'Inspect Bytes', {}));
  expect(importedResult.byteLength).toBe(80);
  expect(importedResult.detectedMimeType).toBe('image/png');
  expect(importedResult.extensionMismatch).toBe(true);

  await page.locator('#example').click();
  await expect(page.locator('#input')).toHaveValue(
    '89 50 4E 47 0D 0A 1A 0A 00 00 00 0D 49 48 44 52',
  );
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );

  await runTool(page, 'Inspect Bytes', {
    input: '89 50 4E 47 0D 0A 1A 0A',
    options: { filename: 'photo.png' },
  });
  await page.locator('#opt-filename').fill('other.png');
  await expect(page.locator('#status')).toContainText(
    'Options changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');

  await runTool(page, 'Inspect Bytes', {
    input: '89 50 4E 47 0D 0A 1A 0A',
    options: { filename: 'photo.png' },
  });
  await page.locator('#input').fill('00 01 02 03');
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');

  await runTool(page, 'Inspect Bytes', {
    input: '89 50 4E 47 0D 0A 1A 0A',
    options: { filename: 'photo.png' },
  });
  await expectClipboard(context, page, expectedPng);
  await expectDownload(page, 'mime-inspector-export.json', expectedPng);
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await verifyWorkspaceLayouts(page, 'mime-inspector', browserName);
});

test('Cron Expression Builder validates fields and computes UTC executions', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'cron-builder',
    { timezoneId: 'Asia/Kolkata' },
  );
  const requests = watchRequests(page);

  await expect(page.locator('#opt-preset')).toHaveValue('(Custom Input)');
  await expect(page.locator('#opt-referenceTime')).toHaveValue('');
  await expect(
    page.locator('button.run[data-action="Explain Cron"]'),
  ).toHaveCount(1);
  await expect(page.locator('#reset')).toHaveCount(1);
  expect(await page.locator('#opt-preset option').allTextContents()).toEqual([
    '(Custom Input)',
    'Every minute',
    'Every 5 minutes',
    'Every hour',
    'Every day at midnight',
    'Every weekday at 9:00 AM',
    'Every Sunday at midnight',
    'First day of every month at midnight',
  ]);

  await page.locator('#opt-preset').selectOption('Every hour');
  await expect(page.locator('#status')).toContainText(
    'Options changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');
  await page.locator('#reset').click();
  await expect(page.locator('#opt-preset')).toHaveValue('(Custom Input)');
  await expect(page.locator('#opt-referenceTime')).toHaveValue('');
  await expect(page.locator('#status')).toContainText('Defaults restored.');

  const dialect =
    'Standard 5-field POSIX Cron (minute, hour, day-of-month, month, day-of-week)';
  const fieldLegend = {
    field1: 'minute (0 - 59)',
    field2: 'hour (0 - 23)',
    field3: 'day of month (1 - 31)',
    field4: 'month (1 - 12)',
    field5: 'day of week (0 - 6, 0 = Sunday, 7 = Sunday)',
  };
  const weekdayOutput = await runTool(page, 'Explain Cron', {
    input: '0 9 * * 1-5',
    options: { referenceTime: '2026-11-29T18:00:00Z' },
  });
  const expectedWeekday = JSON.stringify(
    {
      expression: '0 9 * * 1-5',
      dialect,
      humanReadable: 'Runs at 09:00 every weekday (Mon-Fri)',
      referenceTime: '2026-11-29T18:00:00.000Z',
      nextUpcomingExecutions: [
        '2026-11-30 09:00:00 UTC',
        '2026-12-01 09:00:00 UTC',
        '2026-12-02 09:00:00 UTC',
        '2026-12-03 09:00:00 UTC',
        '2026-12-04 09:00:00 UTC',
      ],
      scanNotice: null,
      fieldLegend,
    },
    null,
    2,
  );
  expect(weekdayOutput).toBe(expectedWeekday);
  expect(
    await runTool(page, 'Explain Cron', {
      input: '0 9 * * 1-5',
      options: { referenceTime: '2026-11-29T18:00:00Z' },
    }),
  ).toBe(expectedWeekday);
  await expect(page.locator('#interactive-container')).toBeVisible();
  await expect(page.locator('#interactive-container')).toContainText(
    'Structured Result',
  );
  await expect(page.locator('#interactive-container')).toContainText(
    '2026-11-30 09:00:00 UTC',
  );

  const sunday = JSON.parse(
    await runTool(page, 'Explain Cron', {
      input: '0 0 * * 7',
      options: { referenceTime: '2024-01-01T00:00:00Z' },
    }),
  );
  expect(sunday.humanReadable).toBe('Runs at 00:00 on Sundays');
  expect(sunday.nextUpcomingExecutions).toEqual([
    '2024-01-07 00:00:00 UTC',
    '2024-01-14 00:00:00 UTC',
    '2024-01-21 00:00:00 UTC',
    '2024-01-28 00:00:00 UTC',
    '2024-02-04 00:00:00 UTC',
  ]);

  const monthly = JSON.parse(
    await runTool(page, 'Explain Cron', {
      input: '0 0 1 * *',
      options: { referenceTime: '2024-01-15T10:30:00Z' },
    }),
  );
  expect(monthly.nextUpcomingExecutions).toEqual([
    '2024-02-01 00:00:00 UTC',
    '2024-03-01 00:00:00 UTC',
    '2024-04-01 00:00:00 UTC',
    '2024-05-01 00:00:00 UTC',
    '2024-06-01 00:00:00 UTC',
  ]);

  const stepped = JSON.parse(
    await runTool(page, 'Explain Cron', {
      input: '*/5 * * * *',
      options: { referenceTime: '2024-01-01T00:01:00Z' },
    }),
  );
  expect(stepped.nextUpcomingExecutions).toEqual([
    '2024-01-01 00:05:00 UTC',
    '2024-01-01 00:10:00 UTC',
    '2024-01-01 00:15:00 UTC',
    '2024-01-01 00:20:00 UTC',
    '2024-01-01 00:25:00 UTC',
  ]);

  const preset = JSON.parse(
    await runTool(page, 'Explain Cron', {
      input: '0 12 * * *',
      options: {
        preset: 'Every 5 minutes',
        referenceTime: '2024-01-01T00:01:00Z',
      },
    }),
  );
  expect(preset.expression).toBe('*/5 * * * *');
  expect(preset.humanReadable).toBe('Runs every 5 minutes');
  await page.locator('#opt-preset').selectOption('(Custom Input)');

  const union = JSON.parse(
    await runTool(page, 'Explain Cron', {
      input: '30 14 1,15 6 1-5',
      options: { referenceTime: '2024-05-31T23:59:00Z' },
    }),
  );
  expect(union.nextUpcomingExecutions).toEqual([
    '2024-06-01 14:30:00 UTC',
    '2024-06-03 14:30:00 UTC',
    '2024-06-04 14:30:00 UTC',
    '2024-06-05 14:30:00 UTC',
    '2024-06-06 14:30:00 UTC',
  ]);

  const impossible = JSON.parse(
    await runTool(page, 'Explain Cron', {
      input: '0 0 31 2 *',
      options: { referenceTime: '2024-01-01T00:00:00Z' },
    }),
  );
  expect(impossible.nextUpcomingExecutions).toEqual([]);
  expect(impossible.scanNotice).toBe(
    'No execution times found within the five-year scan window.',
  );

  await expectFailure(page, 'Explain Cron', { input: '' });
  await expectFailure(page, 'Explain Cron', { input: '* * * *' });
  await expectFailure(page, 'Explain Cron', { input: '60 * * * *' });
  await expectFailure(page, 'Explain Cron', { input: '0 24 * * *' });
  await expectFailure(page, 'Explain Cron', { input: '0 0 32 * *' });
  await expectFailure(page, 'Explain Cron', { input: '0 0 * * MON' });
  await expectFailure(page, 'Explain Cron', { input: '0 0 * * 8' });
  await expectFailure(page, 'Explain Cron', { input: '*/0 * * * *' });
  await expectFailure(page, 'Explain Cron', { input: '1,,2 * * * *' });
  await expectFailure(page, 'Explain Cron', {
    input: '0 9 * * 1-5',
    options: { referenceTime: '2024-02-30T00:00:00Z' },
  });
  await expectFailure(page, 'Explain Cron', {
    input: '0 9 * * 1-5',
    options: { referenceTime: 'not-a-date' },
  });

  await page.locator('#example').click();
  await expect(page.locator('#input')).toHaveValue('0 9 * * 1-5');
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );

  await runTool(page, 'Explain Cron', {
    input: '0 9 * * 1-5',
    options: { referenceTime: '2026-11-29T18:00:00Z' },
  });
  await page.locator('#input').fill('* * * * *');
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');

  await runTool(page, 'Explain Cron', {
    input: '0 9 * * 1-5',
    options: { referenceTime: '2026-11-29T18:00:00Z' },
  });
  await page.locator('#opt-referenceTime').fill('2024-01-01T00:00:00Z');
  await expect(page.locator('#status')).toContainText(
    'Options changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');

  await page.locator('#clear').click();
  await expect(page.locator('#input')).toHaveValue('');
  await expect(page.locator('#output')).toHaveValue('');
  await page.locator('#reset').click();
  await expect(page.locator('#opt-preset')).toHaveValue('(Custom Input)');
  await expect(page.locator('#opt-referenceTime')).toHaveValue('');

  await runTool(page, 'Explain Cron', {
    input: '0 9 * * 1-5',
    options: { referenceTime: '2026-11-29T18:00:00Z' },
  });
  await expectClipboard(context, page, expectedWeekday);
  await expectDownload(page, 'cron-builder-export.json', expectedWeekday);
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await verifyWorkspaceLayouts(page, 'cron-builder', browserName);
});
