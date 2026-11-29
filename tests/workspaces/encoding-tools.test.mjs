/**
 * Encoding Workspace Browser Tests
 *
 * Each test drives the built application in a real browser and compares the
 * visible output with an expected value derived independently of the tool
 * implementation under test. Node Buffer, encodeURIComponent/encodeURI,
 * published RFC vectors, hand-written RFC 4648/Base58 tables and explicit
 * string constants are used; no Encoding engine is imported.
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
    if (type === 'checkbox') {
      await control.setChecked(Boolean(value));
    } else {
      await control.selectOption(String(value));
    }
  }
}

async function runTool(page, action, input, options = {}) {
  await page.locator('#input').fill(input);
  await setOptions(page, options);
  await page.locator(`button.run[data-action="${action}"]`).click();
  await expect(page.locator('#status')).toContainText('Completed', {
    timeout: 15000,
  });
  return page.locator('#output').inputValue();
}

async function expectFailure(page, action, input, options = {}) {
  await page.locator('#input').fill(input);
  await setOptions(page, options);
  await page.locator(`button.run[data-action="${action}"]`).click();
  await expect(page.locator('#status')).toContainText('Error:', {
    timeout: 15000,
  });
  await expect(page.locator('#output')).toHaveValue('');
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
  expect(await readFile(await download.path(), 'utf8')).toBe(expected);
}

async function verifyCommonWorkspace(
  page,
  id,
  { action, input, options = {}, defaults = {}, expected, filename },
) {
  await expect(page.locator('#reset')).toHaveCount(1);
  await expect(page.locator('#swap')).toHaveCount(1);

  const inputLocator = page.locator('#input');
  const outputLocator = page.locator('#output');
  const beforeInput = await inputLocator.inputValue();
  const beforeOutput = await outputLocator.inputValue();
  expect(beforeOutput).toBe(expected);

  await page.locator('#swap').click();
  await expect(inputLocator).toHaveValue(beforeOutput);
  await expect(outputLocator).toHaveValue(beforeInput);
  await expect(page.locator('#status')).toContainText(
    'Input and output swapped',
  );
  await page.locator('#swap').click();
  await expect(inputLocator).toHaveValue(beforeInput);
  await expect(outputLocator).toHaveValue(beforeOutput);

  await inputLocator.fill(`${beforeInput} STALE`);
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  await expect(outputLocator).toHaveValue('');

  await page.locator('#clear').click();
  await expect(inputLocator).toHaveValue('');
  await expect(outputLocator).toHaveValue('');

  await page.locator('#reset').click();
  for (const [optionId, value] of Object.entries(defaults)) {
    const control = page.locator(`#opt-${optionId}`);
    if ((await control.getAttribute('type')) === 'checkbox') {
      await expect(control).toBeChecked({ checked: Boolean(value) });
    } else {
      await expect(control).toHaveValue(String(value));
    }
  }
  await expect(outputLocator).toHaveValue('');

  expect(await runTool(page, action, input, options)).toBe(expected);
  await verifyWorkspaceLayouts(page, id, browserName);
}

test('base64 encodes UTF-8 and null bytes and decodes independently', async (t) => {
  const { page, context, errors } = await openWorkspace(t, session, 'base64');
  const controlInput = 'a b\tc\nd';
  const controlExpected = Buffer.from(controlInput, 'utf8').toString('base64');
  expect(controlExpected).toBe('YSBiCWMKZA==');
  expect(await runTool(page, 'Encode', controlInput)).toBe(controlExpected);

  const nullExpected = Buffer.from('\u0000A', 'utf8').toString('base64');
  expect(nullExpected).toBe('AEE=');
  expect(await runTool(page, 'Encode', '\u0000A')).toBe(nullExpected);

  expect(await runTool(page, 'Decode', '8J+UpQ==')).toBe('🔥');
  expect(await runTool(page, 'Decode', 'SGVs bG8=')).toBe('Hello');
  expect(await runTool(page, 'Encode', '')).toBe('');

  await expectFailure(page, 'Decode', '!!!not-base64');
  await expectFailure(page, 'Decode', '+/8=');

  const finalInput = 'DevForge 2026';
  const finalExpected = Buffer.from(finalInput, 'utf8').toString('base64');
  expect(finalExpected).toBe('RGV2Rm9yZ2UgMjAyNg==');
  expect(await runTool(page, 'Encode', finalInput)).toBe(finalExpected);

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'base64-export.txt', finalExpected);
  await verifyCommonWorkspace(page, 'base64', {
    action: 'Encode',
    input: finalInput,
    expected: finalExpected,
    filename: 'base64-export.txt',
  });
  expect(errors).toEqual([]);
});
