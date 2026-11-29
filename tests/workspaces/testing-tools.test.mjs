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
    await control.fill(String(value));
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
