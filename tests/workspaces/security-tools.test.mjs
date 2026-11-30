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
  constants,
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  pbkdf2Sync,
  randomBytes,
  sign,
  verify,
} from 'node:crypto';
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

function buildHmacJwt(header, payload, secret, digest = 'sha256') {
  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(
    JSON.stringify(payload),
  )}`;
  const signature = createHmac(digest, secret).update(signingInput).digest();
  return `${signingInput}.${base64url(signature)}`;
}

function buildAesEnvelope(plaintext, password, iterations = 10000) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = pbkdf2Sync(password, salt, iterations, 32, 'sha256');
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  return {
    devforge: 'AES-256-GCM-ENVELOPE',
    version: 1,
    cipher: 'AES-256-GCM',
    kdf: 'PBKDF2-HMAC-SHA-256',
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    ciphertext: Buffer.concat([ciphertext, cipher.getAuthTag()]).toString(
      'base64',
    ),
    iterations,
  };
}

async function expectClipboard(context, page, expected) {
  if (browserName !== 'chromium') return;
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const normalize = (value) => value.replace(/\r\n/g, '\n');
  expect(
    normalize(await page.evaluate(() => navigator.clipboard.readText())),
  ).toBe(normalize(expected));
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

test('jwt-decoder displays independent claims and never claims verification', async (t) => {
  const { page, errors } = await openWorkspace(t, session, 'jwt-decoder');
  const token = page.locator('#jd-token');
  const output = page.locator('#jd-output');
  const badge = page.locator('#jd-badge');
  const status = page.locator('#jd-status');
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    sub: 'decoder-user',
    iss: 'https://issuer.example',
    aud: 'independent-suite',
    exp: 2000000000,
    nbf: 1700000000,
  };
  const signed = buildHmacJwt(header, payload, 'decoder-only-secret');
  const signature = signed.split('.')[2];

  await token.fill(signed);
  await page.locator('#jd-run').click();
  await expect(badge).toHaveText('DECODED — NOT VERIFIED');
  await expect(status).toContainText('NOT been verified');
  const result = JSON.parse(await output.inputValue());
  expect(result.header).toEqual(header);
  expect(result.payload).toEqual(payload);
  expect(result.claims.issuer).toBe(payload.iss);
  expect(result.claims.subject).toBe(payload.sub);
  expect(result.claims.audience).toBe(payload.aud);
  expect(result.claims.expirationTime.unix).toBe(payload.exp);
  expect(result.signature.base64Url).toBe(signature);
  expect(result.signature.length).toBe(signature.length);
  expect(result.unverifiedDisclaimer).toMatch(/does NOT verify/i);
  expect(result.valid).toBeUndefined();
  expect(result.verified).toBeUndefined();

  await token.fill('only.two');
  await page.locator('#jd-run').click();
  await expect(status).toContainText('Error: Malformed JWT');
  expect(await output.inputValue()).toBe('');

  await page.locator('#jd-clear').click();
  expect(await token.inputValue()).toBe('');
  await page.locator('#jd-reset').click();
  expect(await token.inputValue()).not.toBe('');
  expect(await output.inputValue()).toBe('');
  await expect(badge).toBeHidden();

  await verifyWorkspaceLayouts(page, 'jwt-decoder', browserName);
  expect(errors).toEqual([]);
});

test('jwt-verifier enforces signatures, claims, expiry and algorithm policy', async (t) => {
  const { page, errors } = await openWorkspace(t, session, 'jwt-verifier');
  const token = page.locator('#jv-token');
  const key = page.locator('#jv-key');
  const keyFormat = page.locator('#jv-key-format');
  const algorithm = page.locator('#jv-algorithm');
  const issuer = page.locator('#jv-issuer');
  const output = page.locator('#jv-output');
  const badge = page.locator('#jv-badge');
  const status = page.locator('#jv-status');
  const secret = 'browser-verification-secret';
  const futureExp = Math.floor(Date.now() / 1000) + 3600;

  await page.locator('#jv-run').click();
  await expect(badge).toHaveText('VERIFIED');
  let result = JSON.parse(await output.inputValue());
  expect(result.valid).toBe(true);
  expect(result.signatureValid).toBe(true);
  expect(result.algorithm).toBe('HS256');
  expect(result.status).toMatch(/AUTHENTIC/);

  await token.fill(
    buildHmacJwt(
      { alg: 'HS256', typ: 'JWT' },
      {
        sub: 'verifier-user',
        iss: 'https://issuer.example',
        aud: 'browser-suite',
        exp: futureExp,
      },
      secret,
    ),
  );
  await key.fill(secret);
  await algorithm.selectOption('HS256');
  await issuer.fill('https://issuer.example');
  await page.locator('#jv-audience').fill('browser-suite');
  await page.locator('#jv-run').click();
  await expect(badge).toHaveText('VERIFIED');
  result = JSON.parse(await output.inputValue());
  expect(result.valid).toBe(true);
  expect(result.claimsValidation.issuerMatch).toBe(true);
  expect(result.claimsValidation.audienceMatch).toBe(true);
  expect(result.claimsValidation.expired).toBe(false);

  await key.fill('wrong-secret');
  await page.locator('#jv-run').click();
  await expect(badge).toHaveText('SIGNATURE INVALID');
  result = JSON.parse(await output.inputValue());
  expect(result.signatureValid).toBe(false);
  expect(result.valid).toBe(false);
  expect(result.status).toMatch(/FORGED \/ INVALID/);

  await key.fill(secret);
  await token.fill(
    buildHmacJwt(
      { alg: 'HS256', typ: 'JWT' },
      { sub: 'expired-user', exp: Math.floor(Date.now() / 1000) - 3600 },
      secret,
    ),
  );
  await page.locator('#jv-run').click();
  await expect(badge).toHaveText('EXPIRED');
  result = JSON.parse(await output.inputValue());
  expect(result.signatureValid).toBe(true);
  expect(result.valid).toBe(false);
  expect(result.claimsValidation.expired).toBe(true);
  await expect(status).toContainText('Verification failed: EXPIRED');

  await token.fill(
    buildHmacJwt(
      { alg: 'HS256', typ: 'JWT' },
      { sub: 'claims-user', iss: 'https://actual.example', exp: futureExp },
      secret,
    ),
  );
  await page.locator('#jv-run').click();
  await expect(status).toContainText('Verification failed: CLAIMS MISMATCH');
  result = JSON.parse(await output.inputValue());
  expect(result.signatureValid).toBe(true);
  expect(result.valid).toBe(false);
  expect(result.status).toMatch(/CLAIMS MISMATCH/);

  await algorithm.selectOption('RS256');
  await page.locator('#jv-run').click();
  await expect(status).toContainText('Error: Algorithm Mismatch');
  expect(await output.inputValue()).toBe('');

  await algorithm.selectOption('Auto-detect');
  await token.fill(
    `${base64url(JSON.stringify({ alg: 'none' }))}.${base64url(
      JSON.stringify({ sub: 'unsigned' }),
    )}.`,
  );
  await page.locator('#jv-run').click();
  await expect(status).toContainText(
    'Error: Unsecured algorithm "none" is rejected',
  );
  expect(await output.inputValue()).toBe('');

  await keyFormat.selectOption('Hex');
  await token.fill(
    buildHmacJwt(
      { alg: 'HS512', typ: 'JWT' },
      { sub: 'hex-key-user', exp: futureExp },
      Buffer.from('0b'.repeat(20), 'hex'),
      'sha512',
    ),
  );
  await key.fill('0b'.repeat(20));
  await issuer.fill('');
  await page.locator('#jv-audience').fill('');
  await algorithm.selectOption('HS512');
  await page.locator('#jv-run').click();
  await expect(badge).toHaveText('VERIFIED');
  result = JSON.parse(await output.inputValue());
  expect(result.algorithm).toBe('HS512');
  expect(result.valid).toBe(true);

  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const rsHeader = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const rsPayload = base64url(
    JSON.stringify({ sub: 'rsa-user', iss: 'devforge', exp: futureExp }),
  );
  const rsSigningInput = `${rsHeader}.${rsPayload}`;
  const rsSignature = sign(
    'sha256',
    Buffer.from(rsSigningInput),
    privateKey,
  ).toString('base64url');
  await token.fill(`${rsSigningInput}.${rsSignature}`);
  await key.fill(publicKey);
  await keyFormat.selectOption('PEM (RSA)');
  await algorithm.selectOption('RS256');
  await issuer.fill('devforge');
  await page.locator('#jv-audience').fill('');
  await page.locator('#jv-run').click();
  await expect(badge).toHaveText('VERIFIED');
  result = JSON.parse(await output.inputValue());
  expect(result.algorithm).toBe('RS256');
  expect(result.signatureValid).toBe(true);
  expect(result.valid).toBe(true);

  await page.locator('#jv-reset').click();
  expect(await keyFormat.inputValue()).toBe('UTF-8');
  expect(await algorithm.inputValue()).toBe('Auto-detect');
  await expect(badge).toBeHidden();

  await verifyWorkspaceLayouts(page, 'jwt-verifier', browserName);
  expect(errors).toEqual([]);
});

function decryptEnvelope(envelope, password) {
  const salt = Buffer.from(envelope.salt, 'base64');
  const iv = Buffer.from(envelope.iv, 'base64');
  const body = Buffer.from(envelope.ciphertext, 'base64');
  const key = pbkdf2Sync(password, salt, envelope.iterations, 32, 'sha256');
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(body.subarray(body.length - 16));
  return Buffer.concat([
    decipher.update(body.subarray(0, body.length - 16)),
    decipher.final(),
  ]).toString('utf8');
}

test('aes-encrypt produces independently decryptable authenticated envelopes', async (t) => {
  const { page, errors } = await openWorkspace(t, session, 'aes-encrypt');
  const plaintext = page.locator('#ae-plaintext');
  const password = page.locator('#ae-password');
  const iterations = page.locator('#ae-iterations');
  const output = page.locator('#ae-output');
  const badge = page.locator('#ae-badge');
  const secret = 'AES-browser-password-2026!';
  const message = 'DevForge AES browser vector — 安全 🔐';

  await plaintext.fill(message);
  await password.fill(secret);
  await iterations.selectOption('100000 (Legacy Compatibility)');
  await page.locator('#ae-run').click();
  await expect(badge).toHaveText('AUTHENTICATED ENVELOPE');
  const envelopeText = await output.inputValue();
  const envelope = JSON.parse(envelopeText);
  expect(envelope.devforge).toBe('AES-256-GCM-ENVELOPE');
  expect(envelope.version).toBe(1);
  expect(envelope.cipher).toBe('AES-256-GCM');
  expect(envelope.kdf).toBe('PBKDF2-HMAC-SHA-256');
  expect(envelope.iterations).toBe(100000);
  expect(Buffer.from(envelope.salt, 'base64')).toHaveLength(16);
  expect(Buffer.from(envelope.iv, 'base64')).toHaveLength(12);
  expect(decryptEnvelope(envelope, secret)).toBe(message);
  expect(envelopeText).not.toContain(secret);
  expect(JSON.stringify(envelope)).not.toMatch(/password|passphrase|derived/i);

  await plaintext.fill('Second independently verified payload');
  await page.locator('#ae-run').click();
  await expect(output).not.toHaveValue('');
  await expect(output).not.toHaveValue(envelopeText);
  const second = JSON.parse(await output.inputValue());
  expect(second.salt).not.toBe(envelope.salt);
  expect(second.iv).not.toBe(envelope.iv);
  expect(decryptEnvelope(second, secret)).toBe(
    'Second independently verified payload',
  );

  await password.fill('short');
  await page.locator('#ae-run').click();
  await expect(page.locator('#ae-status')).toContainText(
    'Error: Passphrase must be at least 8 characters long.',
  );
  expect(await output.inputValue()).toBe('');

  await page.locator('#ae-reset').click();
  expect(await iterations.inputValue()).toBe(
    '600000 (Recommended Secure Default)',
  );
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'aes-encrypt', browserName);
  expect(errors).toEqual([]);
});

test('aes-decrypt authenticates independent envelopes and rejects tampering', async (t) => {
  const { page, errors } = await openWorkspace(t, session, 'aes-decrypt');
  const envelopeInput = page.locator('#ad-envelope');
  const password = page.locator('#ad-password');
  const output = page.locator('#ad-output');
  const badge = page.locator('#ad-badge');
  const status = page.locator('#ad-status');
  const secret = 'independent-decrypt-password';
  const message = 'Independently encrypted plaintext — 验证';
  const envelope = buildAesEnvelope(message, secret, 10000);

  await envelopeInput.fill(JSON.stringify(envelope, null, 2));
  await password.fill(secret);
  await page.locator('#ad-run').click();
  await expect(output).toHaveValue(message);
  await expect(badge).toHaveText('AUTHENTICATED');
  await expect(status).toContainText('Authentication tag verified');

  await password.fill('wrong-password');
  await page.locator('#ad-run').click();
  await expect(status).toContainText('Error: Decryption Failed');
  expect(await output.inputValue()).toBe('');

  const tamperedBytes = Buffer.from(envelope.ciphertext, 'base64');
  tamperedBytes[tamperedBytes.length - 1] ^= 1;
  await password.fill(secret);
  await envelopeInput.fill(
    JSON.stringify(
      { ...envelope, ciphertext: tamperedBytes.toString('base64') },
      null,
      2,
    ),
  );
  await page.locator('#ad-run').click();
  await expect(status).toContainText('Error: Decryption Failed');
  expect(await output.inputValue()).toBe('');

  await envelopeInput.fill(
    JSON.stringify({ ...envelope, iterations: 2000001 }, null, 2),
  );
  await page.locator('#ad-run').click();
  await expect(status).toContainText('Error: Untrusted envelope');

  await envelopeInput.fill(
    JSON.stringify({ ...envelope, version: 2 }, null, 2),
  );
  await page.locator('#ad-run').click();
  await expect(status).toContainText('Error: Unsupported envelope format');

  await envelopeInput.fill('{not valid json');
  await page.locator('#ad-run').click();
  await expect(status).toContainText('Error: Malformed input JSON');

  await page.locator('#ad-reset').click();
  expect(await output.inputValue()).toBe('');
  expect(await envelopeInput.inputValue()).toContain('AES-256-GCM-ENVELOPE');
  await expect(badge).toBeHidden();

  await verifyWorkspaceLayouts(page, 'aes-decrypt', browserName);
  expect(errors).toEqual([]);
});

test('password-strength reproduces documented arithmetic and pattern penalties', async (t) => {
  const { page, errors } = await openWorkspace(t, session, 'password-strength');
  const password = page.locator('#ps-password');
  const output = page.locator('#ps-output');
  const badge = page.locator('#ps-badge');
  const meter = page.locator('#ps-meter');
  const initialPassword = await password.inputValue();

  await expect(page.locator('#ps-meter span')).toHaveCount(4);

  await password.fill('password123');
  await page.locator('#ps-run').click();
  await expect(output).not.toHaveValue('');
  let result = JSON.parse(await output.inputValue());
  expect(result.length).toBe(11);
  expect(result.poolSize).toBe(36);
  expect(result.entropyBits).toBe(57);
  expect(result.score).toBe(1);
  expect(result.label).toBe('Weak');
  expect(result.characterSets).toEqual({
    lowercase: true,
    uppercase: false,
    numbers: true,
    symbols: false,
  });
  expect(result.patternsDetected).toEqual([
    'Dictionary word or popular pattern detected',
  ]);
  await expect(badge).toHaveText('Weak');
  await expect(meter).toHaveClass(/score-1/);
  await expect(meter).toHaveAttribute(
    'aria-label',
    'Password strength score 1 of 4: Weak',
  );

  await password.fill('C0rr3ct-H0rs3-B@tt3ry-St@pl3!');
  await page.locator('#ps-run').click();
  await expect(output).not.toHaveValue('');
  result = JSON.parse(await output.inputValue());
  expect(result.length).toBe(29);
  expect(result.poolSize).toBe(94);
  expect(result.entropyBits).toBe(190);
  expect(result.score).toBe(4);
  expect(result.label).toBe('Very Strong');
  expect(result.patternsDetected).toEqual([]);
  await expect(meter).toHaveClass(/score-4/);

  await password.fill('Abcdefghijklmno!42');
  await page.locator('#ps-run').click();
  await expect(output).not.toHaveValue('');
  result = JSON.parse(await output.inputValue());
  expect(result.entropyBits).toBe(118);
  expect(result.score).toBe(2);
  expect(result.label).toBe('Fair');
  expect(result.patternsDetected).toEqual([
    'Sequential characters detected (e.g. "1234", "abcd")',
  ]);

  await password.fill('');
  await page.locator('#ps-run').click();
  await expect(page.locator('#ps-status')).toContainText(
    'Error: Password input is required.',
  );
  expect(await output.inputValue()).toBe('');

  await page.locator('#ps-reset').click();
  expect(await password.inputValue()).toBe(initialPassword);
  await expect(badge).toBeHidden();

  await verifyWorkspaceLayouts(page, 'password-strength', browserName);
  expect(errors).toEqual([]);
});

function assertRsaKeyPair(publicPem, privatePem, expectedBits) {
  const publicKey = createPublicKey(publicPem);
  const privateKey = createPrivateKey(privatePem);
  expect(publicKey.asymmetricKeyType).toBe('rsa');
  expect(privateKey.asymmetricKeyType).toBe('rsa');
  expect(publicKey.asymmetricKeyDetails.modulusLength).toBe(expectedBits);
  expect(privateKey.asymmetricKeyDetails.modulusLength).toBe(expectedBits);
  const message = Buffer.from('independent RSA keypair validation');
  const signature = sign('sha256', message, {
    key: privateKey,
    padding: constants.RSA_PKCS1_PSS_PADDING,
    saltLength: 32,
  });
  expect(
    verify(
      'sha256',
      message,
      {
        key: publicKey,
        padding: constants.RSA_PKCS1_PSS_PADDING,
        saltLength: 32,
      },
      signature,
    ),
  ).toBe(true);
}

test('rsa-keygen produces valid, matching RSA-PSS keypairs at 2048 and 3072 bits', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'rsa-keygen',
  );
  const size = page.locator('#rk-size');
  const publicOutput = page.locator('#rk-public');
  const privateOutput = page.locator('#rk-private');
  const badge = page.locator('#rk-badge');
  const status = page.locator('#rk-status');

  await page.locator('#rk-run').click();
  await expect(publicOutput).not.toHaveValue('');
  await expect(badge).toHaveText('RSA-PSS 2048-bit');
  assertRsaKeyPair(
    await publicOutput.inputValue(),
    await privateOutput.inputValue(),
    2048,
  );

  await page.locator('#rk-copy-public').click();
  await expect(status).toContainText('Public key copied');
  await expectClipboard(context, page, await publicOutput.inputValue());

  await size.selectOption('3072');
  await expect(publicOutput).toHaveValue('');
  await page.locator('#rk-run').click();
  await expect(publicOutput).not.toHaveValue('');
  await expect(badge).toHaveText('RSA-PSS 3072-bit');
  assertRsaKeyPair(
    await publicOutput.inputValue(),
    await privateOutput.inputValue(),
    3072,
  );

  await page.locator('#rk-clear').click();
  expect(await publicOutput.inputValue()).toBe('');
  expect(await privateOutput.inputValue()).toBe('');
  await page.locator('#rk-reset').click();
  expect(await size.inputValue()).toBe('2048');
  await expect(badge).toBeHidden();

  await verifyWorkspaceLayouts(page, 'rsa-keygen', browserName);
  expect(errors).toEqual([]);
});

test('rsa-keygen generates a real 4096-bit RSA-PSS keypair in the browser', async (t) => {
  const { page, errors } = await openWorkspace(t, session, 'rsa-keygen');
  const size = page.locator('#rk-size');
  const publicOutput = page.locator('#rk-public');
  const privateOutput = page.locator('#rk-private');
  const badge = page.locator('#rk-badge');
  const status = page.locator('#rk-status');

  const started = Date.now();
  await size.selectOption('4096');
  await page.locator('#rk-run').click();
  await expect(publicOutput).not.toHaveValue('', { timeout: 180000 });
  await expect(badge).toHaveText('RSA-PSS 4096-bit', { timeout: 180000 });
  await expect(status).toContainText('4096-bit keypair generated locally', {
    timeout: 180000,
  });
  const durationMs = Date.now() - started;

  const publicPem = await publicOutput.inputValue();
  const privatePem = await privateOutput.inputValue();
  assertRsaKeyPair(publicPem, privatePem, 4096);

  const publicKey = createPublicKey(publicPem);
  const privateKey = createPrivateKey(privatePem);
  expect(publicKey.asymmetricKeyDetails.modulusLength).toBe(4096);
  expect(privateKey.asymmetricKeyDetails.modulusLength).toBe(4096);
  expect(publicPem).toMatch(/^-----BEGIN PUBLIC KEY-----/);
  expect(privatePem).toMatch(/^-----BEGIN PRIVATE KEY-----/);
  console.log(
    `RSA_4096_BROWSER_OK browser=${browserName} durationMs=${durationMs}`,
  );
  expect(errors).toEqual([]);
});

test('rsa-signature interoperates with Node RSA-PSS and rejects tampering', async (t) => {
  const { page, errors } = await openWorkspace(t, session, 'rsa-signature');
  const operation = page.locator('#rs-operation');
  const message = page.locator('#rs-message');
  const hash = page.locator('#rs-hash');
  const outputFormat = page.locator('#rs-output-format');
  const privateKeyInput = page.locator('#rs-private-key');
  const publicKeyInput = page.locator('#rs-public-key');
  const signatureInput = page.locator('#rs-signature');
  const inputFormat = page.locator('#rs-input-format');
  const output = page.locator('#rs-output');
  const badge = page.locator('#rs-badge');
  const status = page.locator('#rs-status');
  const text = 'RSA-PSS browser vector — 签名 ✓';
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const nodeSignature256 = sign('sha256', Buffer.from(text), {
    key: privateKey,
    padding: constants.RSA_PKCS1_PSS_PADDING,
    saltLength: 32,
  }).toString('hex');

  await message.fill(text);
  await privateKeyInput.fill(privateKey);
  await page.locator('#rs-run').click();
  await expect(output).not.toHaveValue('');
  await expect(badge).toHaveText('RSA-PSS SHA-256');
  const browserSignature = await output.inputValue();
  expect(browserSignature).toMatch(/^[0-9a-f]{512}$/);
  expect(
    verify(
      'sha256',
      Buffer.from(text),
      {
        key: publicKey,
        padding: constants.RSA_PKCS1_PSS_PADDING,
        saltLength: 32,
      },
      Buffer.from(browserSignature, 'hex'),
    ),
  ).toBe(true);

  await hash.selectOption('SHA-512');
  await outputFormat.selectOption('base64');
  await page.locator('#rs-run').click();
  await expect(output).not.toHaveValue('');
  await expect(output).not.toHaveValue(browserSignature);
  await expect(badge).toHaveText('RSA-PSS SHA-512');
  await expect(status).toContainText('base64');
  expect(
    verify(
      'sha512',
      Buffer.from(text),
      {
        key: publicKey,
        padding: constants.RSA_PKCS1_PSS_PADDING,
        saltLength: 64,
      },
      Buffer.from(await output.inputValue(), 'base64'),
    ),
  ).toBe(true);

  await operation.selectOption('Verify Signature');
  await hash.selectOption('SHA-256');
  await publicKeyInput.fill(publicKey);
  await signatureInput.fill(nodeSignature256);
  await inputFormat.selectOption('hex');
  await page.locator('#rs-run').click();
  await expect(output).not.toHaveValue('');
  await expect(badge).toHaveText('AUTHENTIC');
  let result = JSON.parse(await output.inputValue());
  expect(result.valid).toBe(true);
  expect(result.algorithm).toBe('RSA-PSS-SHA-256');
  expect(result.messageLength).toBe(text.length);

  const tampered = Buffer.from(nodeSignature256, 'hex');
  tampered[0] ^= 1;
  await signatureInput.fill(tampered.toString('hex'));
  await page.locator('#rs-run').click();
  await expect(output).not.toHaveValue('');
  await expect(badge).toHaveText('INVALID');
  result = JSON.parse(await output.inputValue());
  expect(result.valid).toBe(false);

  await signatureInput.fill('');
  await page.locator('#rs-run').click();
  await expect(status).toContainText(
    'Error: Signature string is required for verification.',
  );
  expect(await output.inputValue()).toBe('');

  await page.locator('#rs-reset').click();
  expect(await operation.inputValue()).toBe('Sign Message');
  await expect(badge).toBeHidden();

  await verifyWorkspaceLayouts(page, 'rsa-signature', browserName);
  expect(errors).toEqual([]);
});
