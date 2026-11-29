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

test('file-checksum hashes text and local binary files with independent digests', async (t) => {
  const { page, errors } = await openWorkspace(t, session, 'file-checksum');
  const content = page.locator('#fc-content');
  const algorithm = page.locator('#fc-algorithm');
  const expected = page.locator('#fc-expected');
  const output = page.locator('#fc-output');
  const text = 'DevForge Release Asset v4.0.0\nSigned Build Output';

  const digest = (value, algo, encoding = 'hex') =>
    createHash(algo.toLowerCase().replace('-', ''))
      .update(value, 'utf8')
      .digest(encoding);

  await page.locator('#fc-run').click();
  await expect(output).toHaveValue(/"status": "CALCULATED"/);
  let result = JSON.parse(await output.inputValue());
  expect(result.checksum).toBe(digest(text, 'SHA-256'));
  expect(result.isMatch).toBeNull();

  for (const algo of ['SHA-384', 'SHA-512']) {
    await algorithm.selectOption(algo);
    await page.locator('#fc-run').click();
    await expect(output).toHaveValue(/"status": "CALCULATED"/);
    result = JSON.parse(await output.inputValue());
    expect(result.checksum).toBe(digest(text, algo));
  }

  await algorithm.selectOption('SHA-256');
  await expected.fill(digest(text, 'SHA-256').toUpperCase());
  await page.locator('#fc-run').click();
  await expect(page.locator('#fc-badge')).toHaveText('MATCH');
  result = JSON.parse(await output.inputValue());
  expect(result.isMatch).toBe(true);
  expect(result.status).toBe('MATCH');

  await expected.fill('00'.repeat(32));
  await page.locator('#fc-run').click();
  await expect(page.locator('#fc-badge')).toHaveText('MISMATCH');
  result = JSON.parse(await output.inputValue());
  expect(result.isMatch).toBe(false);

  await expected.fill('');
  const binary = Buffer.from([0, 1, 2, 255, 254, 128, 65, 66]);
  await page.locator('#fc-file').setInputFiles({
    name: 'sample.bin',
    mimeType: 'application/octet-stream',
    buffer: binary,
  });
  await expect(page.locator('#fc-file-name')).toContainText('8 bytes');
  await page.locator('#fc-run').click();
  await expect(output).toHaveValue(/"status": "CALCULATED"/);
  result = JSON.parse(await output.inputValue());
  expect(result.checksum).toBe(
    createHash('sha256').update(binary).digest('hex'),
  );
  expect(result.byteCount).toBe(8);

  await page.locator('#fc-clear').click();
  expect(await content.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  await page.locator('#fc-reset').click();
  expect(await content.inputValue()).toBe(text);
  expect(await algorithm.inputValue()).toBe('SHA-256');

  await verifyWorkspaceLayouts(page, 'file-checksum', browserName);
  expect(errors).toEqual([]);
});

test('hmac-generator matches RFC 4231 vectors in every algorithm and format', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'hmac-generator',
  );
  const message = page.locator('#hg-message');
  const key = page.locator('#hg-key');
  const keyFormat = page.locator('#hg-key-format');
  const algorithm = page.locator('#hg-algorithm');
  const outputFormat = page.locator('#hg-output-format');
  const output = page.locator('#hg-output');
  const rfcVectors = {
    'SHA-256':
      'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
    'SHA-384':
      'afd03944d84895626b0825f4ab46907f15f9dadbe4101ec682aa034c7cebc59cfaea9ea9076ede7f4af152e8b2fa9cb6',
    'SHA-512':
      '87aa7cdea5ef619d4ff0b4241a1d6cb02379f4e2ce4ec2787ad0b30545e17cdedaa833b7d6b8a702038b274eaea3f4e4be9d914eeb61f1702e696c203a126854',
  };

  await expect(output).toHaveValue('');
  await page.locator('#hg-run').click();
  await expect(output).toHaveValue(
    createHmac('sha256', 'devforge_shared_secret_key_2026')
      .update('DevForge Authenticated Payload')
      .digest('hex'),
  );

  await message.fill('Hi There');
  await key.fill('0b'.repeat(20));
  await keyFormat.selectOption('Hex');
  for (const [algo, expected] of Object.entries(rfcVectors)) {
    await algorithm.selectOption(algo);
    await page.locator('#hg-run').click();
    await expect(output).toHaveValue(expected);
  }

  await algorithm.selectOption('SHA-256');
  await outputFormat.selectOption('Hex (UPPERCASE)');
  await page.locator('#hg-run').click();
  await expect(output).toHaveValue(rfcVectors['SHA-256'].toUpperCase());

  await outputFormat.selectOption('Base64');
  await page.locator('#hg-run').click();
  await expect(output).toHaveValue(
    Buffer.from(rfcVectors['SHA-256'], 'hex').toString('base64'),
  );

  await page.locator('#hg-copy').click();
  await expect(page.locator('#hg-status')).toHaveText('Copied to clipboard.');
  await expectClipboard(
    context,
    page,
    Buffer.from(rfcVectors['SHA-256'], 'hex').toString('base64'),
  );

  await key.fill('not-hex');
  await page.locator('#hg-run').click();
  await expect(page.locator('#hg-status')).toContainText('Error:');
  expect(await output.inputValue()).toBe('');

  await page.locator('#hg-reset').click();
  expect(await message.inputValue()).toBe('DevForge Authenticated Payload');
  expect(await key.inputValue()).toBe('devforge_shared_secret_key_2026');
  await expect(page.locator('#hg-badge')).toBeHidden();

  // An in-flight run must never repopulate output after the form is edited.
  await page.evaluate(() => {
    document.querySelector('#hg-run').click();
    const field = document.querySelector('#hg-message');
    field.value = 'superseded input';
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(500);
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'hmac-generator', browserName);
  expect(errors).toEqual([]);
});

test('hmac-verifier accepts independent signatures and rejects tampering', async (t) => {
  const { page, errors } = await openWorkspace(t, session, 'hmac-verifier');
  const message = page.locator('#hv-message');
  const key = page.locator('#hv-key');
  const signature = page.locator('#hv-signature');
  const signatureFormat = page.locator('#hv-signature-format');
  const keyFormat = page.locator('#hv-key-format');
  const algorithm = page.locator('#hv-algorithm');
  const output = page.locator('#hv-output');

  await page.locator('#hv-run').click();
  await expect(page.locator('#hv-badge')).toHaveText('AUTHENTIC');
  await expect(page.locator('#hv-status')).toContainText('authentic');
  let result = JSON.parse(await output.inputValue());
  expect(result.valid).toBe(true);
  expect(result.status).toBe('AUTHENTIC');

  await message.fill('tampered payload');
  await page.locator('#hv-run').click();
  await expect(page.locator('#hv-badge')).toHaveText('INVALID');
  result = JSON.parse(await output.inputValue());
  expect(result.valid).toBe(false);
  expect(result.status).toBe('INVALID');

  const independent = 'authenticated payload';
  const binaryKeyHex = '0b'.repeat(20);
  const signature512 = createHmac('sha512', Buffer.from(binaryKeyHex, 'hex'))
    .update(independent)
    .digest('base64');

  await message.fill(independent);
  await key.fill(binaryKeyHex);
  await keyFormat.selectOption('Hex');
  await algorithm.selectOption('SHA-512');
  await signatureFormat.selectOption('base64');
  await signature.fill(signature512);
  await page.locator('#hv-run').click();
  await expect(page.locator('#hv-badge')).toHaveText('AUTHENTIC');
  result = JSON.parse(await output.inputValue());
  expect(result.algorithm).toBe('HMAC-SHA-512');
  expect(result.valid).toBe(true);

  await key.fill('wrong-secret');
  await keyFormat.selectOption('UTF-8');
  await page.locator('#hv-run').click();
  await expect(page.locator('#hv-badge')).toHaveText('INVALID');

  await signature.fill('');
  await page.locator('#hv-run').click();
  await expect(page.locator('#hv-status')).toContainText(
    'Error: Both secretKey and signature are required',
  );
  expect(await output.inputValue()).toBe('');

  await page.locator('#hv-reset').click();
  expect(await message.inputValue()).toBe('DevForge Authenticated Payload');
  expect(await signatureFormat.inputValue()).toBe('hex');
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'hmac-verifier', browserName);
  expect(errors).toEqual([]);
});
