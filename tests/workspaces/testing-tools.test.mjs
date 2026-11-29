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
import QRCode from 'qrcode';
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
    (url) =>
      !url.startsWith(session.origin) &&
      !url.startsWith('data:') &&
      !url.startsWith('blob:'),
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

test('Mock Data Generator validates schemas and exports deterministic fixtures', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'mock-data-generator',
  );
  const requests = watchRequests(page);
  const normalize = (value) => value.replace(/\r\n/g, '\n');
  const jsonText = (value) => JSON.stringify(value, null, 2);

  await expect(page.locator('#opt-format')).toHaveValue('JSON Array');
  expect(await page.locator('#opt-format option').allTextContents()).toEqual([
    'JSON Array',
    'CSV (Sanitized)',
    'SQL INSERT Statements',
  ]);
  await expect(page.getByLabel('Export Format')).toBeVisible();
  await expect(
    page.locator('button.run[data-action="Generate Data"]'),
  ).toHaveCount(1);
  await expect(page.locator('#reset')).toHaveCount(1);

  await page.locator('#opt-format').selectOption('CSV (Sanitized)');
  await expect(page.locator('#status')).toContainText(
    'Options changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');
  await page.locator('#reset').click();
  await expect(page.locator('#opt-format')).toHaveValue('JSON Array');
  await expect(page.locator('#status')).toContainText('Defaults restored.');

  const expectedDefault = [
    {
      id: 1,
      firstName: 'Sam',
      lastName: 'Miller',
      email: 'sam1@example.com',
      active: true,
    },
    {
      id: 2,
      firstName: 'Avery',
      lastName: 'Anderson',
      email: 'avery2@example.com',
      active: false,
    },
    {
      id: 3,
      firstName: 'Jordan',
      lastName: 'Anderson',
      email: 'jordan3@example.com',
      active: true,
    },
    {
      id: 4,
      firstName: 'Dakota',
      lastName: 'Taylor',
      email: 'dakota4@example.com',
      active: false,
    },
    {
      id: 5,
      firstName: 'Morgan',
      lastName: 'Smith',
      email: 'morgan5@example.com',
      active: true,
    },
  ];
  const defaultOutput = normalize(
    await runTool(page, 'Generate Data', { input: '' }),
  );
  expect(defaultOutput).toBe(jsonText(expectedDefault));
  expect(JSON.parse(defaultOutput)).toEqual(expectedDefault);
  expect(await page.locator('#interactive-container')).toBeVisible();
  expect(await page.locator('.net-summary-table tbody tr')).toHaveCount(5);

  const seededConfig = JSON.stringify({
    count: 3,
    seed: 'fixed-seed',
    schema: {
      id: 'id',
      firstName: 'firstName',
      lastName: 'lastName',
      email: 'email',
      city: 'city',
      active: 'boolean',
      n: 'integer',
      tag: 'phone',
    },
  });
  const expectedSeeded = [
    {
      id: 1,
      firstName: 'Dakota',
      lastName: 'Johnson',
      email: 'dakota1@example.com',
      city: 'Blüdhaven',
      active: true,
      n: 480,
      tag: '+1-555-1001',
    },
    {
      id: 2,
      firstName: 'Sam',
      lastName: 'Wilson',
      email: 'sam2@example.com',
      city: 'Gotham',
      active: true,
      n: 420,
      tag: '+1-555-1002',
    },
    {
      id: 3,
      firstName: 'Riley',
      lastName: 'Jones',
      email: 'riley3@example.com',
      city: 'Coast City',
      active: true,
      n: 441,
      tag: '+1-555-1003',
    },
  ];
  expect(
    normalize(await runTool(page, 'Generate Data', { input: seededConfig })),
  ).toBe(jsonText(expectedSeeded));
  expect(
    normalize(await runTool(page, 'Generate Data', { input: seededConfig })),
  ).toBe(jsonText(expectedSeeded));

  const typedConfig = JSON.stringify({
    count: 2,
    seed: 'type-seed',
    schema: {
      id: 'id',
      name: 'firstName',
      alias: 'username',
      blob: { type: 'string', length: 6 },
      score: { type: 'integer', min: 5, max: 7 },
      flag: 'boolean',
      empty: 'null',
      tags: {
        type: 'array',
        length: 2,
        items: { type: 'integer', min: 1, max: 3 },
      },
      profile: { type: 'nested', schema: { city: 'city', active: 'boolean' } },
      code: 'uuid',
      day: 'date',
      phone: 'phone',
      choice: { type: 'enum', values: ['=1+1', '@evil', 'plain'] },
    },
  });
  const typedOutput = normalize(
    await runTool(page, 'Generate Data', { input: typedConfig }),
  );
  const typed = JSON.parse(typedOutput);
  expect(typed).toEqual([
    {
      id: 1,
      name: 'Casey',
      alias: 'casey1',
      blob: '38WKtC',
      score: 7,
      flag: false,
      empty: null,
      tags: [2, 2],
      profile: { city: 'Central City', active: false },
      code: '4043b8e3-8421-4e82-95a0-147a1e6d12d4',
      day: '2025-01-28',
      phone: '+1-555-1001',
      choice: '=1+1',
    },
    {
      id: 2,
      name: 'Alex',
      alias: 'alex2',
      blob: 'wGWYPf',
      score: 5,
      flag: false,
      empty: null,
      tags: [3, 2],
      profile: { city: 'Gotham', active: false },
      code: 'b2b745b6-dcc4-48e6-9c92-0728a9cbc4d4',
      day: '2024-05-21',
      phone: '+1-555-1002',
      choice: 'plain',
    },
  ]);
  expect(typed[0].blob).toHaveLength(6);
  expect(typed[0].score).toBeGreaterThanOrEqual(5);
  expect(typed[0].score).toBeLessThanOrEqual(7);
  expect(typed[0].tags).toHaveLength(2);
  expect(typed[0].empty).toBeNull();
  expect(await page.locator('#interactive-container')).toContainText('profile');

  const formulaConfig = JSON.stringify({
    count: 3,
    seed: 'csv-seed',
    schema: {
      id: 'id',
      formula: { type: 'enum', values: ['=1+1', '@evil', '+bad'] },
      quote: { type: 'enum', values: ["O'Reilly", 'say "hi"', 'plain'] },
      nested: { type: 'array', length: 1, items: 'boolean' },
      nothing: 'null',
    },
  });
  const expectedCsv = [
    'id,formula,quote,nested,nothing',
    '"1","\'+bad","say ""hi""","[true]",""',
    '"2","\'+bad","O\'Reilly","[false]",""',
    '"3","\'@evil","say ""hi""","[true]",""',
  ].join('\n');
  const csvOutput = normalize(
    await runTool(page, 'Generate Data', {
      input: formulaConfig,
      options: { format: 'CSV (Sanitized)' },
    }),
  );
  expect(csvOutput).toBe(expectedCsv);
  await expectDownload(page, 'mock-data-generator-export.csv', expectedCsv);
  await expect(page.locator('#interactive-container')).toBeHidden();

  const expectedSql = [
    "INSERT INTO mock_table (id, formula, quote, nested, nothing) VALUES (1, '+bad', 'say \"hi\"', '[true]', NULL);",
    "INSERT INTO mock_table (id, formula, quote, nested, nothing) VALUES (2, '+bad', 'O''Reilly', '[false]', NULL);",
    "INSERT INTO mock_table (id, formula, quote, nested, nothing) VALUES (3, '@evil', 'say \"hi\"', '[true]', NULL);",
  ].join('\n');
  const sqlOutput = normalize(
    await runTool(page, 'Generate Data', {
      input: formulaConfig,
      options: { format: 'SQL INSERT Statements' },
    }),
  );
  expect(sqlOutput).toBe(expectedSql);
  await expectDownload(page, 'mock-data-generator-export.sql', expectedSql);

  const differentSeed = JSON.stringify({
    count: 2,
    seed: 'other-seed',
    schema: { n: 'integer' },
  });
  const sameSeed = JSON.stringify({
    count: 2,
    seed: 'same-seed',
    schema: { n: 'integer' },
  });
  expect(
    normalize(
      await runTool(page, 'Generate Data', {
        input: sameSeed,
        options: { format: 'JSON Array' },
      }),
    ),
  ).toBe(jsonText([{ n: 793 }, { n: 32 }]));
  expect(
    normalize(
      await runTool(page, 'Generate Data', {
        input: differentSeed,
        options: { format: 'JSON Array' },
      }),
    ),
  ).toBe(jsonText([{ n: 353 }, { n: 124 }]));

  const maxOutput = normalize(
    await runTool(page, 'Generate Data', {
      input: JSON.stringify({
        count: 100,
        seed: 'max-seed',
        schema: { id: 'id' },
      }),
    }),
  );
  const maxRows = JSON.parse(maxOutput);
  expect(maxRows).toHaveLength(100);
  expect(maxRows[0]).toEqual({ id: 1 });
  expect(maxRows[99]).toEqual({ id: 100 });
  expect(await page.locator('#interactive-container')).toBeVisible();
  await expect(page.locator('.net-summary-table tbody tr')).toHaveCount(20);
  await expect(page.locator('#interactive-container')).toContainText(
    'Showing first 20 of 100 records. Full data remains in the output editor and export.',
  );

  await expectFailure(page, 'Generate Data', { input: '{' });
  await expectFailure(page, 'Generate Data', { input: '[]' });
  await expectFailure(page, 'Generate Data', {
    input: JSON.stringify({ count: 0, schema: { id: 'id' } }),
  });
  await expectFailure(page, 'Generate Data', {
    input: JSON.stringify({ count: 101, schema: { id: 'id' } }),
  });
  await expectFailure(page, 'Generate Data', {
    input: JSON.stringify({ count: 1.5, schema: { id: 'id' } }),
  });
  await expectFailure(page, 'Generate Data', {
    input: JSON.stringify({ count: '5', schema: { id: 'id' } }),
  });
  await expectFailure(page, 'Generate Data', {
    input: JSON.stringify({ seed: 42, schema: { id: 'id' } }),
  });
  await expectFailure(page, 'Generate Data', {
    input: JSON.stringify({ schema: { '=1+1': 'id' } }),
  });
  await expectFailure(page, 'Generate Data', {
    input: JSON.stringify({ schema: { bad: 'unknown' } }),
  });
  await expectFailure(page, 'Generate Data', {
    input: JSON.stringify({
      schema: { bad: { type: 'integer', min: 10, max: 5 } },
    }),
  });
  await expectFailure(page, 'Generate Data', {
    input: JSON.stringify({ schema: { bad: { type: 'string', length: 65 } } }),
  });
  await expectFailure(page, 'Generate Data', {
    input: JSON.stringify({
      schema: { bad: { type: 'array', length: 11, items: 'id' } },
    }),
  });
  await expectFailure(page, 'Generate Data', {
    input: JSON.stringify({ schema: { bad: { type: 'enum', values: [] } } }),
  });
  await page.locator('#input').fill('');
  await page.evaluate(() => {
    const select = document.querySelector('#opt-format');
    select.value = 'not-an-option';
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.locator('button.run[data-action="Generate Data"]').click();
  await expect(page.locator('#status')).toContainText('Error:', {
    timeout: 15000,
  });
  await expect(page.locator('#output')).toHaveValue('');
  await page.locator('#reset').click();

  await page.locator('#example').click();
  await expect(page.locator('#input')).toHaveValue(/devforge-2026/);
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );

  await runTool(page, 'Generate Data', { input: seededConfig });
  await page.locator('#input').fill('{"count":1,"schema":{"id":"id"}}');
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');

  await runTool(page, 'Generate Data', { input: seededConfig });
  await page.locator('#opt-format').selectOption('CSV (Sanitized)');
  await expect(page.locator('#status')).toContainText(
    'Options changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');

  await page.locator('#clear').click();
  await expect(page.locator('#input')).toHaveValue('');
  await expect(page.locator('#output')).toHaveValue('');
  await page.locator('#reset').click();
  await expect(page.locator('#opt-format')).toHaveValue('JSON Array');

  const finalOutput = normalize(
    await runTool(page, 'Generate Data', { input: seededConfig }),
  );
  await expectClipboard(context, page, finalOutput);
  await expectDownload(page, 'mock-data-generator-export.json', finalOutput);
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await verifyWorkspaceLayouts(page, 'mock-data-generator', browserName);
});

test('QR Code Reader decodes imported images and data URLs locally', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'qr-reader',
  );
  const requests = watchRequests(page);
  const normalize = (value) => value.replace(/\r\n/g, '\n');

  await expect(page.locator('#file')).toHaveAttribute('accept', 'image/*');
  await expect(
    page.locator('button.run[data-action="Decode QR Code"]'),
  ).toHaveCount(1);
  await expect(page.locator('#reset')).toHaveCount(1);
  await expectFailure(page, 'Decode QR Code', { input: '' });

  const expectedFixture = {
    detected: true,
    data: 'DevForge-QR-42',
    location: {
      topRightCorner: { x: 100, y: 16 },
      topLeftCorner: { x: 16, y: 16 },
      bottomRightCorner: { x: 100, y: 100 },
      bottomLeftCorner: { x: 16, y: 100 },
      topRightFinderPattern: { x: 86, y: 30 },
      topLeftFinderPattern: { x: 30, y: 30 },
      bottomLeftFinderPattern: { x: 30, y: 86 },
      bottomRightAlignmentPattern: { x: 74, y: 74 },
    },
  };
  const expectedFixtureText = JSON.stringify(expectedFixture, null, 2);

  await page.locator('#example').click();
  await expect(page.locator('#input')).toHaveValue(/^data:image\/png;base64,/);
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  const exampleOutput = normalize(
    await runTool(page, 'Decode QR Code', {
      input: await page.locator('#input').inputValue(),
    }),
  );
  expect(exampleOutput).toBe(expectedFixtureText);
  expect(JSON.parse(exampleOutput)).toEqual(expectedFixture);
  expect(
    normalize(
      await runTool(page, 'Decode QR Code', {
        input: await page.locator('#input').inputValue(),
      }),
    ),
  ).toBe(expectedFixtureText);
  await expect(page.locator('#interactive-container')).toBeVisible();
  await expect(page.locator('#interactive-container')).toContainText(
    'Structured Result',
  );
  await expect(page.locator('#interactive-container')).toContainText(
    'DevForge-QR-42',
  );

  const unicodeBuffer = await QRCode.toBuffer('Café 東京 🚀', {
    type: 'png',
    errorCorrectionLevel: 'M',
    margin: 4,
    scale: 4,
    color: { dark: '#000000', light: '#FFFFFF' },
  });
  await page.locator('#file').setInputFiles({
    name: 'unicode-qr.png',
    mimeType: 'image/png',
    buffer: unicodeBuffer,
  });
  await expect(page.locator('#status')).toContainText(
    'Imported unicode-qr.png',
  );
  await expect(page.locator('#input')).toHaveValue(
    /unicode-qr\.png \(132x132\)/,
  );
  const unicodeOutput = normalize(await runTool(page, 'Decode QR Code'));
  const unicode = JSON.parse(unicodeOutput);
  expect(unicode.detected).toBe(true);
  expect(unicode.data).toBe('Café 東京 🚀');
  expect(unicode.location).toEqual({
    topRightCorner: { x: 116, y: 16 },
    topLeftCorner: { x: 16, y: 16 },
    bottomRightCorner: { x: 116, y: 116 },
    bottomLeftCorner: { x: 16, y: 116 },
    topRightFinderPattern: { x: 102, y: 30 },
    topLeftFinderPattern: { x: 30, y: 30 },
    bottomLeftFinderPattern: { x: 30, y: 102 },
    bottomRightAlignmentPattern: { x: 90, y: 90 },
  });

  await page.locator('#input').fill('changed after decode');
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');
  await expectFailure(page, 'Decode QR Code', {
    input: 'changed after decode',
  });

  const blankPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );
  await page.locator('#file').setInputFiles({
    name: 'blank.png',
    mimeType: 'image/png',
    buffer: blankPng,
  });
  await expect(page.locator('#status')).toContainText('Imported blank.png');
  await page.locator('button.run[data-action="Decode QR Code"]').click();
  await expect(page.locator('#status')).toContainText(
    'Error: No QR code detected in the provided image buffer.',
    { timeout: 15000 },
  );
  await expect(page.locator('#output')).toHaveValue('');

  await page.locator('#file').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('not an image'),
  });
  await expect(page.locator('#status')).toContainText('Select an image file.');

  await page.locator('#clear').click();
  await expect(page.locator('#input')).toHaveValue('');
  await expect(page.locator('#output')).toHaveValue('');
  await page.locator('#reset').click();
  await expect(page.locator('#status')).toContainText('Defaults restored.');

  await page.locator('#example').click();
  const finalOutput = normalize(
    await runTool(page, 'Decode QR Code', {
      input: await page.locator('#input').inputValue(),
    }),
  );
  expect(finalOutput).toBe(expectedFixtureText);
  await expectClipboard(context, page, finalOutput);
  await expectDownload(page, 'qr-reader-export.json', finalOutput);
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await verifyWorkspaceLayouts(page, 'qr-reader', browserName);
});

test('Regex Tester isolates execution and reports matches, replacements and assertions', async (t) => {
  const { page, context, errors } = await openWorkspace(t, session, 'regex');
  const requests = watchRequests(page);
  const normalize = (value) => value.replace(/\r\n/g, '\n');
  const jsonText = (value) => JSON.stringify(value, null, 2);
  const runRegex = async (
    action,
    config,
    options = {},
    statusText = 'Completed',
  ) => {
    await page
      .locator('#input')
      .fill(typeof config === 'string' ? config : JSON.stringify(config));
    await setOptions(page, options);
    await page.locator(`button.run[data-action="${action}"]`).click();
    await expect(page.locator('#status')).toContainText(statusText, {
      timeout: 15000,
    });
    return normalize(await page.locator('#output').inputValue());
  };

  expect(
    await page
      .locator('button.run')
      .evaluateAll((buttons) => buttons.map((button) => button.dataset.action)),
  ).toEqual(['Test Regex', 'Replace Matches', 'Assert Matches']);
  await expect(page.locator('#opt-maxMatches')).toHaveValue('100');
  expect(
    await page.locator('#opt-maxMatches option').allTextContents(),
  ).toEqual(['25', '50', '100', '200']);
  await expect(page.getByLabel('Max Matches')).toBeVisible();
  await expect(page.locator('#reset')).toHaveCount(1);

  const basicConfig = { pattern: '\\d+', flags: 'g', text: 'Item 42 and 99' };
  const basicExpected = {
    operation: 'test',
    pattern: '\\d+',
    flags: 'g',
    maxMatches: 100,
    matchCount: 2,
    truncated: false,
    matches: [
      { match: '42', index: 5, captures: [], named: null },
      { match: '99', index: 12, captures: [], named: null },
    ],
  };
  const basicOutput = await runRegex('Test Regex', basicConfig);
  expect(basicOutput).toBe(jsonText(basicExpected));
  expect(JSON.parse(basicOutput)).toEqual(basicExpected);
  expect(await runRegex('Test Regex', basicConfig)).toBe(
    jsonText(basicExpected),
  );
  await expect(page.locator('#interactive-container')).toBeVisible();
  await expect(page.locator('#interactive-container')).toContainText(
    'Structured Result',
  );
  await expect(page.locator('#interactive-container')).toContainText('42');

  const groups = JSON.parse(
    await runRegex('Test Regex', {
      pattern: '(\\w+)@(\\w+\\.com)',
      flags: 'gi',
      text: 'Mail Ada@devforge.com and BOB@EXAMPLE.COM',
    }),
  );
  expect(
    groups.matches.map(({ match, index, captures }) => ({
      match,
      index,
      captures,
    })),
  ).toEqual([
    {
      match: 'Ada@devforge.com',
      index: 5,
      captures: ['Ada', 'devforge.com'],
    },
    {
      match: 'BOB@EXAMPLE.COM',
      index: 26,
      captures: ['BOB', 'EXAMPLE.COM'],
    },
  ]);

  const named = JSON.parse(
    await runRegex('Test Regex', {
      pattern: '(?<user>\\w+)@(?<domain>example\\.com)',
      flags: 'g',
      text: 'ada@example.com, grace@example.com',
    }),
  );
  expect(named.matches[0].named).toEqual({
    user: 'ada',
    domain: 'example.com',
  });
  expect(named.matches[1].named).toEqual({
    user: 'grace',
    domain: 'example.com',
  });

  const emoji = JSON.parse(
    await runRegex('Test Regex', {
      pattern: '\\u{1F680}',
      flags: 'gu',
      text: '🚀 launch 🚀',
    }),
  );
  expect(emoji.matches).toEqual([
    { match: '🚀', index: 0, captures: [], named: null },
    { match: '🚀', index: 10, captures: [], named: null },
  ]);

  const multiline = JSON.parse(
    await runRegex('Test Regex', {
      pattern: '^DevForge$',
      flags: 'gm',
      text: 'other\nDevForge\nmore',
    }),
  );
  expect(multiline.matches).toEqual([
    { match: 'DevForge', index: 6, captures: [], named: null },
  ]);
  const dotall = JSON.parse(
    await runRegex('Test Regex', {
      pattern: 'a.b',
      flags: 's',
      text: 'a\nb',
    }),
  );
  expect(dotall.matches[0].match).toBe('a\nb');
  const sticky = JSON.parse(
    await runRegex('Test Regex', {
      pattern: '\\d+',
      flags: 'y',
      text: '42 7',
    }),
  );
  expect(sticky.matchCount).toBe(1);
  expect(sticky.matches[0].match).toBe('42');
  const zeroLength = JSON.parse(
    await runRegex('Test Regex', {
      pattern: 'a*',
      flags: 'g',
      text: 'baab',
    }),
  );
  expect(
    zeroLength.matches.map(({ match, index }) => ({ match, index })),
  ).toEqual([
    { match: '', index: 0 },
    { match: 'aa', index: 1 },
    { match: '', index: 3 },
    { match: '', index: 4 },
  ]);

  const limitedOutput = await runRegex(
    'Test Regex',
    { pattern: 'a', flags: 'g', text: 'a'.repeat(30) },
    { maxMatches: '25' },
  );
  const limited = JSON.parse(limitedOutput);
  expect(limited.maxMatches).toBe(25);
  expect(limited.matchCount).toBe(25);
  expect(limited.truncated).toBe(true);
  await setOptions(page, { maxMatches: '100' });

  expect(
    await runRegex('Replace Matches', {
      pattern: '(\\w+)@(\\w+\\.com)',
      flags: 'g',
      text: 'Ada@devforge.com and bob@example.com',
      replacement: '[$2 | $1]',
    }),
  ).toBe(
    jsonText({
      operation: 'replace',
      pattern: '(\\w+)@(\\w+\\.com)',
      flags: 'g',
      replacement: '[$2 | $1]',
      result: '[devforge.com | Ada] and [example.com | bob]',
    }),
  );
  const firstOnly = JSON.parse(
    await runRegex('Replace Matches', {
      pattern: 'cat',
      flags: '',
      text: 'cat cat',
      replacement: 'dog',
    }),
  );
  expect(firstOnly.result).toBe('dog cat');
  const namedReplace = JSON.parse(
    await runRegex('Replace Matches', {
      pattern: '(?<year>\\d{4})-(?<month>\\d{2})',
      flags: 'g',
      text: '2026-11',
      replacement: '$<month>/$<year>',
    }),
  );
  expect(namedReplace.result).toBe('11/2026');

  const passedOutput = await runRegex(
    'Assert Matches',
    { ...basicConfig, expect: { count: 2, matches: ['42', '99'] } },
    {},
    'Assertion passed',
  );
  const passed = JSON.parse(passedOutput);
  expect(passed.assertion).toEqual({
    status: 'passed',
    checks: { count: true, matches: true },
  });
  expect(passed.actualMatches).toEqual(['42', '99']);
  await expect(page.locator('#interactive-container')).toContainText('passed');

  const failedOutput = await runRegex(
    'Assert Matches',
    { ...basicConfig, expect: { count: 3 } },
    {},
    'Assertion failed',
  );
  const failed = JSON.parse(failedOutput);
  expect(failed.assertion).toEqual({
    status: 'failed',
    checks: { count: false, matches: null },
  });
  await expect(page.locator('#status')).toHaveClass(/error/);

  await expectFailure(page, 'Test Regex', { input: '' });
  await expectFailure(page, 'Test Regex', { input: '{' });
  await expectFailure(page, 'Test Regex', { input: '[]' });
  await expectFailure(page, 'Test Regex', {
    input: JSON.stringify({ pattern: 'a' }),
  });
  await expectFailure(page, 'Test Regex', {
    input: JSON.stringify({ pattern: 'a', text: 'a', flags: 'gg' }),
  });
  await expectFailure(page, 'Test Regex', {
    input: JSON.stringify({ pattern: '(', text: 'abc' }),
  });
  await expectFailure(page, 'Replace Matches', {
    input: JSON.stringify({ pattern: 'a', text: 'aaa' }),
  });
  await expectFailure(page, 'Assert Matches', {
    input: JSON.stringify({ pattern: 'a', text: 'aaa', expect: {} }),
  });

  await page.locator('#input').fill(
    JSON.stringify({
      pattern: '(a+)+$',
      flags: '',
      text: 'a'.repeat(34) + '!',
    }),
  );
  await page.locator('button.run[data-action="Test Regex"]').click();
  await expect(page.locator('#status')).toContainText(
    'Operation exceeded the safety time limit.',
    { timeout: 15000 },
  );
  await expect(page.locator('#output')).toHaveValue('');
  expect(await runRegex('Test Regex', basicConfig)).toBe(
    jsonText(basicExpected),
  );

  await page.locator('#input').fill('{"pattern":"x","flags":"","text":"y"}');
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');
  await runRegex('Test Regex', basicConfig);
  await setOptions(page, { maxMatches: '25' });
  await expect(page.locator('#status')).toContainText(
    'Options changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');
  await page.locator('#reset').click();
  await expect(page.locator('#opt-maxMatches')).toHaveValue('100');
  await expect(page.locator('#status')).toContainText('Defaults restored.');
  await page.locator('#clear').click();
  await expect(page.locator('#input')).toHaveValue('');
  await expect(page.locator('#output')).toHaveValue('');

  await page.locator('#example').click();
  await expect(page.locator('#input')).toHaveValue(/Item 42 and 99/);
  const finalOutput = normalize(
    await runTool(page, 'Test Regex', {
      input: await page.locator('#input').inputValue(),
    }),
  );
  expect(finalOutput).toBe(jsonText(basicExpected));
  await expectClipboard(context, page, finalOutput);
  await expectDownload(page, 'regex-export.json', finalOutput);
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await verifyWorkspaceLayouts(page, 'regex', browserName);
});
