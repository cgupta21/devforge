/**
 * Security Workspace Browser Tests
 *
 * Each test drives the built application in a real browser and compares the
 * visible result with an independently computed cryptographic value from
 * node:crypto or a published standards vector. No expected value is produced
 * by the tool implementation under test.
 */

import { before, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  generateKeyPairSync,
  pbkdf2Sync,
  sign,
  verify,
} from 'node:crypto';
import { constants } from 'node:crypto';
import { expect } from '@playwright/test';
import {
  openWorkspace,
  startWorkspaceBrowser,
  verifyWorkspaceLayouts,
} from './browser.mjs';

const browserName = process.env.DEVFORGE_TEST_BROWSER || 'chromium';
let session;
before(async (test) => {
  session = await startWorkspaceBrowser(test, browserName, {
    origin: process.env.DEVFORGE_WORKSPACE_ORIGIN,
  });
});

const base64url = (input) => Buffer.from(input).toString('base64url');

async function expectClipboard(context, page, expected) {
  if (browserName !== 'chromium') return;
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    expected,
  );
}

test('hash generates the FIPS 180-4 SHA-256 vector for abc', async (t) => {
  const { page, context, errors } = await openWorkspace(t, session, 'hash');
  const input = page.locator('#hash-message');
  const output = page.locator('#hash-output');
  const status = page.locator('#hash-status');

  await input.fill('abc');
  await page.locator('#hash-run').click();
  await expect(output).toHaveValue(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
  await expect(status).toContainText('digest generated');
  await expect(page.locator('#hash-badge')).toHaveText('SHA-256');

  await page.locator('#hash-copy').click();
  await expect(status).toHaveText('Copied to clipboard.');
  await expectClipboard(context, page, await output.inputValue());

  await input.fill('DevForge — 安全 🚀');
  await page.locator('#hash-run').click();
  await expect(output).toHaveValue(
    createHash('sha256').update('DevForge — 安全 🚀', 'utf8').digest('hex'),
  );

  await page.locator('#hash-clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  await page.locator('#hash-reset').click();
  expect(await input.inputValue()).toBe('DevForge');
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'hash', browserName);
  expect(errors).toEqual([]);
});

test('multi-hash computes independently verified SHA-1/256/384/512 in every format', async (t) => {
  const { page, errors } = await openWorkspace(t, session, 'multi-hash');
  const input = page.locator('#mh-message');
  const format = page.locator('#mh-format');
  const output = page.locator('#mh-output');
  const message = 'abc';
  const expectedHex = (algorithm, encoding = 'hex') =>
    createHash(algorithm.toLowerCase().replace('-', ''))
      .update(message, 'utf8')
      .digest(encoding);

  await input.fill(message);
  await page.locator('#mh-run').click();
  await expect(output).toHaveValue(/"format": "Hex \(lowercase\)"/);
  let result = JSON.parse(await output.inputValue());
  expect(result.secure.sha256.digest).toBe(expectedHex('SHA-256'));
  expect(result.secure.sha384.digest).toBe(expectedHex('SHA-384'));
  expect(result.secure.sha512.digest).toBe(expectedHex('SHA-512'));
  expect(result.legacy.sha1.digest).toBe(expectedHex('SHA-1'));
  expect(result.legacy.sha1.warning).toMatch(/Legacy and insecure/i);

  await format.selectOption('Hex (UPPERCASE)');
  await page.locator('#mh-run').click();
  await expect(output).toHaveValue(/"format": "Hex \(UPPERCASE\)"/);
  result = JSON.parse(await output.inputValue());
  expect(result.hashes['SHA-256']).toBe(expectedHex('SHA-256').toUpperCase());
  expect(result.hashes['SHA-1 (Legacy / Insecure for collisions)']).toBe(
    expectedHex('SHA-1').toUpperCase(),
  );

  await format.selectOption('Base64');
  await page.locator('#mh-run').click();
  await expect(output).toHaveValue(/"format": "Base64"/);
  result = JSON.parse(await output.inputValue());
  for (const algorithm of ['SHA-256', 'SHA-384', 'SHA-512']) {
    expect(result.hashes[algorithm]).toBe(expectedHex(algorithm, 'base64'));
  }
  expect(result.legacy.sha1.digest).toBe(expectedHex('SHA-1', 'base64'));

  await input.fill('   ');
  await page.locator('#mh-run').click();
  await expect(page.locator('#mh-status')).toContainText(
    'Error: Input is empty. Enter text to hash.',
  );
  expect(await output.inputValue()).toBe('');

  await page.locator('#mh-reset').click();
  expect(await format.inputValue()).toBe('Hex (lowercase)');
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'multi-hash', browserName);
  expect(errors).toEqual([]);
});
