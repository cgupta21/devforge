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
// Firefox normalizes U+0000 out of textarea values, so NUL transport checks run
// only in browsers that preserve it. The engine-level vectors remain unchanged.
const canTransportNull = browserName !== 'firefox';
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
  {
    action,
    input,
    options = {},
    defaults = {},
    alternateOptions = {},
    expected,
    filename,
  },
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

  if (Object.keys(alternateOptions).length > 0) {
    await setOptions(page, alternateOptions);
    await expect(page.locator('#status')).toContainText(
      'Options changed. Run the tool again.',
    );
    await expect(outputLocator).toHaveValue('');
  }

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

  if (canTransportNull) {
    const nullExpected = Buffer.from('\u0000A', 'utf8').toString('base64');
    expect(nullExpected).toBe('AEE=');
    expect(await runTool(page, 'Encode', '\u0000A')).toBe(nullExpected);
  }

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

test('base64url stays distinct from standard Base64 and honors padding', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'base64url',
  );

  const urlSafe = (text, padding = false) => {
    const standard = Buffer.from(text, 'utf8').toString('base64');
    const converted = standard.replace(/\+/g, '-').replace(/\//g, '_');
    return padding ? converted : converted.replace(/=+$/, '');
  };

  const safeInput = 'DevForge/URL+Safe';
  expect(Buffer.from(safeInput, 'utf8').toString('base64')).toBe(
    'RGV2Rm9yZ2UvVVJMK1NhZmU=',
  );
  expect(await runTool(page, 'Encode', safeInput, { padding: false })).toBe(
    urlSafe(safeInput),
  );
  expect(urlSafe(safeInput)).toBe('RGV2Rm9yZ2UvVVJMK1NhZmU');
  expect(await runTool(page, 'Encode', safeInput, { padding: true })).toBe(
    urlSafe(safeInput, true),
  );
  expect(urlSafe(safeInput, true)).toBe('RGV2Rm9yZ2UvVVJMK1NhZmU=');

  expect(await runTool(page, 'Encode', 'f', { padding: false })).toBe('Zg');
  expect(await runTool(page, 'Encode', 'f', { padding: true })).toBe('Zg==');
  expect(await runTool(page, 'Encode', '??>', { padding: false })).toBe('Pz8-');
  expect(await runTool(page, 'Decode', 'Pz8-')).toBe('??>');
  expect(await runTool(page, 'Decode', '8J-UpQ')).toBe('🔥');
  expect(
    await runTool(page, 'Standard to Base64URL', '+/8=', { padding: false }),
  ).toBe('-_8');
  expect(
    await runTool(page, 'Standard to Base64URL', '+/8=', { padding: true }),
  ).toBe('-_8=');
  expect(await runTool(page, 'Decode', '')).toBe('');

  await expectFailure(page, 'Decode', '!');

  const finalInput = 'a b\tc\nd';
  const finalExpected = urlSafe(finalInput);
  expect(finalExpected).toBe('YSBiCWMKZA');
  expect(await runTool(page, 'Encode', finalInput, { padding: false })).toBe(
    finalExpected,
  );

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'base64url-export.txt', finalExpected);
  await verifyCommonWorkspace(page, 'base64url', {
    action: 'Encode',
    input: finalInput,
    options: { padding: false },
    defaults: { padding: false },
    alternateOptions: { padding: true },
    expected: finalExpected,
    filename: 'base64url-export.txt',
  });
  expect(errors).toEqual([]);
});

test('base32 matches RFC 4648 vectors and preserves UTF-8 bytes', async (t) => {
  const { page, context, errors } = await openWorkspace(t, session, 'base32');

  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const base32Expected = (text, padding = true) => {
    const bytes = Buffer.from(text, 'utf8');
    let bits = 0;
    let value = 0;
    let output = '';
    for (const byte of bytes) {
      value = (value << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        output += alphabet[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) output += alphabet[(value << (5 - bits)) & 31];
    while (padding && output.length % 8 !== 0) output += '=';
    return output;
  };

  const rfcVectors = [
    ['f', 'MY======'],
    ['fo', 'MZXQ===='],
    ['foo', 'MZXW6==='],
    ['foob', 'MZXW6YQ='],
    ['fooba', 'MZXW6YTB'],
    ['foobar', 'MZXW6YTBOI======'],
  ];
  for (const [text, expected] of rfcVectors) {
    expect(base32Expected(text)).toBe(expected);
    expect(await runTool(page, 'Encode', text, { padding: true })).toBe(
      expected,
    );
  }
  expect(await runTool(page, 'Encode', 'foobar', { padding: false })).toBe(
    'MZXW6YTBOI',
  );
  expect(await runTool(page, 'Encode', 'café', { padding: true })).toBe(
    'MNQWNQ5J',
  );
  expect(await runTool(page, 'Encode', '🔥', { padding: true })).toBe(
    '6CPZJJI=',
  );
  expect(await runTool(page, 'Encode', '')).toBe('');

  expect(await runTool(page, 'Decode', 'mzxw6ytboi======')).toBe('foobar');
  expect(await runTool(page, 'Decode', '6CPZJJI=')).toBe('🔥');
  expect(await runTool(page, 'Decode', '')).toBe('');

  await expectFailure(page, 'Decode', '1');
  await expectFailure(page, 'Decode', 'MZXW689');

  const finalInput = 'a b\tc\nd';
  const finalExpected = base32Expected(finalInput);
  expect(finalExpected).toBe('MEQGECLDBJSA====');
  expect(await runTool(page, 'Encode', finalInput, { padding: true })).toBe(
    finalExpected,
  );

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'base32-export.txt', finalExpected);
  await verifyCommonWorkspace(page, 'base32', {
    action: 'Encode',
    input: finalInput,
    options: { padding: true },
    defaults: { padding: true },
    alternateOptions: { padding: false },
    expected: finalExpected,
    filename: 'base32-export.txt',
  });
  expect(errors).toEqual([]);
});

test('base58 uses the Bitcoin alphabet and preserves leading zero bytes', async (t) => {
  const { page, context, errors } = await openWorkspace(t, session, 'base58');

  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const base58Expected = (text) => {
    const bytes = Buffer.from(text, 'utf8');
    if (bytes.length === 0) return '';
    let leadingZeros = 0;
    while (leadingZeros < bytes.length && bytes[leadingZeros] === 0) {
      leadingZeros++;
    }
    let value = 0n;
    for (const byte of bytes) value = (value << 8n) + BigInt(byte);
    let output = '';
    while (value > 0n) {
      output = alphabet[Number(value % 58n)] + output;
      value /= 58n;
    }
    return '1'.repeat(leadingZeros) + output;
  };

  expect(base58Expected('Hello World')).toBe('JxF12TrwUP45BMd');
  expect(await runTool(page, 'Encode', 'Hello World')).toBe('JxF12TrwUP45BMd');
  expect(await runTool(page, 'Decode', 'JxF12TrwUP45BMd')).toBe('Hello World');
  expect(await runTool(page, 'Encode', 'f')).toBe('2m');
  expect(await runTool(page, 'Encode', 'foo')).toBe('bQbp');
  expect(await runTool(page, 'Encode', 'DevForge')).toBe('CSXkNrYZ724');

  if (canTransportNull) {
    expect(await runTool(page, 'Encode', '\u0000')).toBe('1');
    expect(await runTool(page, 'Decode', '1')).toBe('\u0000');
    expect(await runTool(page, 'Encode', '\u0000\u0000')).toBe('11');
    expect(await runTool(page, 'Encode', '\u0000A')).toBe('128');
    expect(await runTool(page, 'Decode', '128')).toBe('\u0000A');
  }

  expect(await runTool(page, 'Encode', '🔥')).toBe('79jdWt');
  expect(await runTool(page, 'Decode', '79jdWt')).toBe('🔥');
  expect(await runTool(page, 'Encode', '')).toBe('');
  expect(await runTool(page, 'Decode', '')).toBe('');

  await expectFailure(page, 'Decode', '0OIl');

  const finalInput = 'a b\tc\nd';
  const finalExpected = base58Expected(finalInput);
  expect(await runTool(page, 'Encode', finalInput)).toBe(finalExpected);
  expect(await runTool(page, 'Decode', finalExpected)).toBe(finalInput);
  expect(await runTool(page, 'Encode', finalInput)).toBe(finalExpected);

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'base58-export.txt', finalExpected);
  await verifyCommonWorkspace(page, 'base58', {
    action: 'Encode',
    input: finalInput,
    expected: finalExpected,
    filename: 'base58-export.txt',
  });
  expect(errors).toEqual([]);
});

test('hex encodes exact UTF-8 bytes with case and separator options', async (t) => {
  const { page, context, errors } = await openWorkspace(t, session, 'hex');
  const bytes = (text) => Buffer.from(text, 'utf8').toString('hex');

  expect(bytes('DevForge')).toBe('446576466f726765');
  expect(await runTool(page, 'Encode', 'DevForge')).toBe(bytes('DevForge'));
  expect(await runTool(page, 'Encode', 'DevForge', { case: 'UPPERCASE' })).toBe(
    '446576466F726765',
  );
  expect(
    await runTool(page, 'Encode', 'DevForge', {
      case: 'lowercase',
      separator: 'Space',
    }),
  ).toBe('44 65 76 46 6f 72 67 65');
  expect(
    await runTool(page, 'Encode', 'DevForge', {
      case: 'lowercase',
      separator: 'Colon',
    }),
  ).toBe('44:65:76:46:6f:72:67:65');
  expect(
    await runTool(page, 'Encode', 'DevForge', {
      case: 'lowercase',
      separator: '0x prefix',
    }),
  ).toBe('0x44 0x65 0x76 0x46 0x6f 0x72 0x67 0x65');
  expect(
    await runTool(page, 'Encode', 'DevForge', {
      case: 'UPPERCASE',
      separator: '0x prefix',
    }),
  ).toBe('0x44 0x65 0x76 0x46 0x6F 0x72 0x67 0x65');

  await setOptions(page, { case: 'lowercase', separator: 'None' });

  if (canTransportNull) {
    expect(await runTool(page, 'Encode', '\u0000A')).toBe('0041');
  }
  expect(bytes('🔥')).toBe('f09f94a5');
  expect(await runTool(page, 'Encode', '🔥')).toBe('f09f94a5');
  expect(await runTool(page, 'Decode', 'f09f94a5')).toBe('🔥');
  if (canTransportNull) {
    expect(await runTool(page, 'Decode', '0041')).toBe('\u0000A');
  }
  expect(await runTool(page, 'Decode', '44:65:76:46:6f:72:67:65')).toBe(
    'DevForge',
  );
  expect(
    await runTool(page, 'Decode', '0x44 0x65 0x76 0x46 0x6F 0x72 0x67 0x65'),
  ).toBe('DevForge');

  await expectFailure(page, 'Encode', '   ');
  await expectFailure(page, 'Decode', '446');
  await expectFailure(page, 'Decode', 'zz');

  const finalInput = 'a b\tc\nd';
  const finalExpected = bytes(finalInput);
  expect(finalExpected).toBe('61206209630a64');
  expect(await runTool(page, 'Encode', finalInput)).toBe(finalExpected);
  expect(await runTool(page, 'Decode', finalExpected)).toBe(finalInput);
  expect(await runTool(page, 'Encode', finalInput)).toBe(finalExpected);

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'hex-export.txt', finalExpected);
  await verifyCommonWorkspace(page, 'hex', {
    action: 'Encode',
    input: finalInput,
    options: { case: 'lowercase', separator: 'None' },
    defaults: { case: 'lowercase', separator: 'None' },
    alternateOptions: { case: 'UPPERCASE', separator: 'Colon' },
    expected: finalExpected,
    filename: 'hex-export.txt',
  });
  expect(errors).toEqual([]);
});

test('binary maps labels to byte conversions and honors separators', async (t) => {
  const { page, context, errors } = await openWorkspace(t, session, 'binary');
  const separator = { Space: ' ', None: '', Comma: ',', Hyphen: '-' };
  const binaryExpected = (text, option = 'Space') =>
    Array.from(Buffer.from(text, 'utf8'), (byte) =>
      byte.toString(2).padStart(8, '0'),
    ).join(separator[option]);

  expect(binaryExpected('A')).toBe('01000001');
  expect(binaryExpected('Hi', 'None')).toBe('0100100001101001');
  expect(await runTool(page, 'Encode', 'A', { separator: 'Space' })).toBe(
    '01000001',
  );
  expect(await runTool(page, 'Encode', 'Hi', { separator: 'None' })).toBe(
    '0100100001101001',
  );
  expect(await runTool(page, 'Encode', 'Hi', { separator: 'Comma' })).toBe(
    '01001000,01101001',
  );
  expect(await runTool(page, 'Encode', 'Hi', { separator: 'Hyphen' })).toBe(
    '01001000-01101001',
  );
  expect(await runTool(page, 'Encode', '🔥', { separator: 'Space' })).toBe(
    '11110000 10011111 10010100 10100101',
  );

  expect(await runTool(page, 'Decode', '01001000 01101001')).toBe('Hi');
  expect(await runTool(page, 'Decode', '01001000,01101001')).toBe('Hi');
  expect(await runTool(page, 'Decode', '01001000-01101001')).toBe('Hi');
  expect(
    await runTool(page, 'Decode', '11110000 10011111 10010100 10100101'),
  ).toBe('🔥');

  await expectFailure(page, 'Encode', '   ', { separator: 'Space' });
  await expectFailure(page, 'Decode', '0100');
  await expectFailure(page, 'Decode', '01000002');

  const finalInput = 'a b\tc\nd';
  const finalExpected = binaryExpected(finalInput);
  expect(finalExpected).toBe(
    '01100001 00100000 01100010 00001001 01100011 00001010 01100100',
  );
  expect(
    await runTool(page, 'Encode', finalInput, { separator: 'Space' }),
  ).toBe(finalExpected);
  expect(await runTool(page, 'Decode', finalExpected)).toBe(finalInput);
  expect(
    await runTool(page, 'Encode', finalInput, { separator: 'Space' }),
  ).toBe(finalExpected);

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'binary-export.txt', finalExpected);
  await verifyCommonWorkspace(page, 'binary', {
    action: 'Encode',
    input: finalInput,
    options: { separator: 'Space' },
    defaults: { separator: 'Space' },
    alternateOptions: { separator: 'None' },
    expected: finalExpected,
    filename: 'binary-export.txt',
  });
  expect(errors).toEqual([]);
});

test('ascii enforces the 7-bit range and preserves control codes', async (t) => {
  const { page, context, errors } = await openWorkspace(t, session, 'ascii');
  const codes = (text) =>
    Array.from(text, (char) => char.charCodeAt(0)).join(' ');

  expect(codes('DevForge 2026')).toBe(
    '68 101 118 70 111 114 103 101 32 50 48 50 54',
  );
  expect(
    await runTool(page, 'Encode', 'DevForge 2026', { separator: 'Space' }),
  ).toBe(codes('DevForge 2026'));
  expect(await runTool(page, 'Encode', 'Dev', { separator: 'Comma' })).toBe(
    '68, 101, 118',
  );
  expect(await runTool(page, 'Encode', 'Dev', { separator: 'Newline' })).toBe(
    '68\n101\n118',
  );
  expect(
    await runTool(page, 'Encode', 'a b\tc\nd', { separator: 'Space' }),
  ).toBe('97 32 98 9 99 10 100');
  if (canTransportNull) {
    expect(
      await runTool(page, 'Encode', '\u0000A', { separator: 'Space' }),
    ).toBe('0 65');
  }

  expect(await runTool(page, 'Decode', '72 101 108 108 111')).toBe('Hello');
  expect(await runTool(page, 'Decode', '72,101,108')).toBe('Hel');
  expect(await runTool(page, 'Decode', '72;101;108')).toBe('Hel');
  if (canTransportNull) {
    expect(await runTool(page, 'Decode', '0 65')).toBe('\u0000A');
  }

  await expectFailure(page, 'Encode', 'café', { separator: 'Space' });
  await expectFailure(page, 'Encode', '   ', { separator: 'Space' });
  await expectFailure(page, 'Decode', '128');
  await expectFailure(page, 'Decode', '-1');
  await expectFailure(page, 'Decode', '12.5');

  const finalInput = 'Hello, DevForge!';
  const finalExpected = codes(finalInput);
  expect(finalExpected).toBe(
    '72 101 108 108 111 44 32 68 101 118 70 111 114 103 101 33',
  );
  expect(
    await runTool(page, 'Encode', finalInput, { separator: 'Space' }),
  ).toBe(finalExpected);
  expect(await runTool(page, 'Decode', finalExpected)).toBe(finalInput);
  expect(
    await runTool(page, 'Encode', finalInput, { separator: 'Space' }),
  ).toBe(finalExpected);

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'ascii-export.txt', finalExpected);
  await verifyCommonWorkspace(page, 'ascii', {
    action: 'Encode',
    input: finalInput,
    options: { separator: 'Space' },
    defaults: { separator: 'Space' },
    alternateOptions: { separator: 'Comma' },
    expected: finalExpected,
    filename: 'ascii-export.txt',
  });
  expect(errors).toEqual([]);
});

test('unicode converts code points and escapes without executing them', async (t) => {
  const { page, context, errors } = await openWorkspace(t, session, 'unicode');
  const sample = 'Aé日🔥';

  expect(await runTool(page, 'To Escapes', sample, { format: '\\uXXXX' })).toBe(
    '\\u0041\\u00E9\\u65E5\\uD83D\\uDD25',
  );
  expect(
    await runTool(page, 'To Escapes', sample, { format: '\\u{XXXXX}' }),
  ).toBe('\\u{41}\\u{E9}\\u{65E5}\\u{1F525}');
  expect(await runTool(page, 'To Escapes', sample, { format: 'U+XXXX' })).toBe(
    'U+0041 U+00E9 U+65E5 U+1F525',
  );
  expect(
    await runTool(page, 'To Escapes', 'a b\tc\nd', { format: '\\uXXXX' }),
  ).toBe('\\u0061\\u0020\\u0062\\u0009\\u0063\\u000A\\u0064');

  expect(
    await runTool(page, 'To Text', '\\u0041 \\u{00E9} U+65E5 \\uD83D\\uDD25', {
      format: '\\uXXXX',
    }),
  ).toBe('A é 日 🔥');
  expect(await runTool(page, 'To Text', 'U+0041 U+00E9', {})).toBe('A é');

  await expectFailure(page, 'To Escapes', '   ', { format: '\\uXXXX' });
  await expectFailure(page, 'To Text', '\\u{110000}', {});

  const finalInput = sample;
  const finalExpected = '\\u0041\\u00E9\\u65E5\\uD83D\\uDD25';
  expect(
    await runTool(page, 'To Escapes', finalInput, { format: '\\uXXXX' }),
  ).toBe(finalExpected);
  expect(
    await runTool(page, 'To Text', finalExpected, { format: '\\uXXXX' }),
  ).toBe(finalInput);
  expect(
    await runTool(page, 'To Escapes', finalInput, { format: '\\uXXXX' }),
  ).toBe(finalExpected);

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'unicode-export.txt', finalExpected);
  await verifyCommonWorkspace(page, 'unicode', {
    action: 'To Escapes',
    input: finalInput,
    options: { format: '\\uXXXX' },
    defaults: { format: '\\uXXXX' },
    alternateOptions: { format: '\\u{XXXXX}' },
    expected: finalExpected,
    filename: 'unicode-export.txt',
  });
  expect(errors).toEqual([]);
});

test('html entities encode safely and decode as inert text', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'html-entities',
  );
  const sample = '<div class="brand">DevForge & Tools</div>';
  expect(
    await runTool(page, 'Encode', sample, { mode: 'Special Characters' }),
  ).toBe('&lt;div class=&quot;brand&quot;&gt;DevForge &amp; Tools&lt;/div&gt;');
  expect(
    await runTool(page, 'Encode', 'A&<🔥', {
      mode: 'All Characters (Numeric)',
    }),
  ).toBe('&#65;&#38;&#60;&#128293;');
  expect(await runTool(page, 'Encode', '')).toBe('');

  const decodedEntities =
    '&amp; &lt; &gt; &quot; &#39; &apos; &nbsp; &copy; &reg; &trade; &euro; &#x1F525; &#128293;';
  const decodedExpected = `& < > " ' ' ${String.fromCharCode(160)} © ® ™ € 🔥 🔥`;
  expect(await runTool(page, 'Decode', decodedEntities, {})).toBe(
    decodedExpected,
  );
  expect(await runTool(page, 'Decode', '&bogus; keep', {})).toBe(
    '&bogus; keep',
  );
  expect(await runTool(page, 'Decode', '', {})).toBe('');

  const attack = '&lt;img src=x onerror=window.__dfXss=1&gt;';
  const inert = '<img src=x onerror=window.__dfXss=1>';
  expect(await runTool(page, 'Decode', attack, {})).toBe(inert);
  expect(await page.locator('#output').inputValue()).toBe(inert);
  expect(await page.locator('#output').innerHTML()).not.toContain('<img');
  expect(await page.locator('img[src="x"]').count()).toBe(0);
  expect(await page.evaluate(() => window.__dfXss)).toBeUndefined();

  const finalInput = sample;
  const finalExpected =
    '&lt;div class=&quot;brand&quot;&gt;DevForge &amp; Tools&lt;/div&gt;';
  expect(
    await runTool(page, 'Encode', finalInput, { mode: 'Special Characters' }),
  ).toBe(finalExpected);

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'html-entities-export.html', finalExpected);
  await verifyCommonWorkspace(page, 'html-entities', {
    action: 'Encode',
    input: finalInput,
    options: { mode: 'Special Characters' },
    defaults: { mode: 'Special Characters' },
    alternateOptions: { mode: 'All Characters (Numeric)' },
    expected: finalExpected,
    filename: 'html-entities-export.html',
  });
  expect(errors).toEqual([]);
});

test('utf8 inspector reports independent code points, bytes and graphemes', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'utf8-inspector',
  );
  const inspectExpected = (text) => {
    const points = Array.from(text);
    const segmenter = new Intl.Segmenter(undefined, {
      granularity: 'grapheme',
    });
    const hex = (byte) => byte.toString(16).toUpperCase().padStart(2, '0');
    const binary = (byte) => byte.toString(2).padStart(8, '0');
    return {
      summary: {
        totalCharacters: text.length,
        codePointCount: points.length,
        graphemeClusterCount: Array.from(segmenter.segment(text)).length,
        totalUtf8Bytes: Buffer.byteLength(text, 'utf8'),
      },
      characters: points.map((char, index) => {
        const code = char.codePointAt(0);
        const bytes = Array.from(Buffer.from(char, 'utf8'));
        const units = [];
        for (let i = 0; i < char.length; i++) {
          const value = char.charCodeAt(i);
          units.push(`0x${value.toString(16).toUpperCase().padStart(4, '0')}`);
        }
        return {
          index: index + 1,
          char,
          codePoint: `U+${code.toString(16).toUpperCase().padStart(4, '0')}`,
          decimal: code,
          utf8Hex: bytes.map(hex).join(' '),
          utf8Binary: bytes.map(binary).join(' '),
          utf8ByteCount: bytes.length,
          utf16Units: units.join(' '),
        };
      }),
    };
  };

  const sample = 'Aé🔥';
  const sampleReport = inspectExpected(sample);
  expect(sampleReport.summary).toEqual({
    totalCharacters: 4,
    codePointCount: 3,
    graphemeClusterCount: 3,
    totalUtf8Bytes: 7,
  });
  expect(sampleReport.characters[2].utf8Hex).toBe('F0 9F 94 A5');
  expect(sampleReport.characters[2].utf16Units).toBe('0xD83D 0xDD25');
  expect(await runTool(page, 'Inspect UTF-8', sample)).toBe(
    JSON.stringify(sampleReport, null, 2),
  );

  const whitespaceReport = inspectExpected('a b\tc\nd');
  expect(whitespaceReport.summary).toEqual({
    totalCharacters: 7,
    codePointCount: 7,
    graphemeClusterCount: 7,
    totalUtf8Bytes: 7,
  });
  expect(await runTool(page, 'Inspect UTF-8', 'a b\tc\nd')).toBe(
    JSON.stringify(whitespaceReport, null, 2),
  );

  if (canTransportNull) {
    const nullReport = inspectExpected('\u0000');
    expect(nullReport.characters[0].decimal).toBe(0);
    expect(nullReport.characters[0].utf8Hex).toBe('00');
    expect(await runTool(page, 'Inspect UTF-8', '\u0000')).toBe(
      JSON.stringify(nullReport, null, 2),
    );
  }

  await expectFailure(page, 'Inspect UTF-8', '');

  const finalInput = sample;
  const finalExpected = JSON.stringify(sampleReport, null, 2);
  expect(await runTool(page, 'Inspect UTF-8', finalInput)).toBe(finalExpected);

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'utf8-inspector-export.json', finalExpected);
  await verifyCommonWorkspace(page, 'utf8-inspector', {
    action: 'Inspect UTF-8',
    input: finalInput,
    expected: finalExpected,
    filename: 'utf8-inspector-export.json',
  });
  expect(errors).toEqual([]);
});

test('url distinguishes component, full URI and form encoding', async (t) => {
  const { page, context, errors } = await openWorkspace(t, session, 'url');
  const component = 'Component (encodeURIComponent)';
  const fullUri = 'Full URI (encodeURI)';

  const componentInput = 'a b&c=1';
  const componentExpected = 'a%20b%26c%3D1';
  const formExpected = new URLSearchParams({ q: componentInput }).toString();
  expect(formExpected).toBe('q=a+b%26c%3D1');
  expect(componentExpected).not.toBe(formExpected.slice(2));
  expect(
    await runTool(page, 'Encode', componentInput, { mode: component }),
  ).toBe(componentExpected);
  expect(await runTool(page, 'Encode', componentInput, { mode: fullUri })).toBe(
    'a%20b&c=1',
  );
  expect(
    await runTool(page, 'Decode', componentExpected, { mode: component }),
  ).toBe(componentInput);
  expect(await runTool(page, 'Decode', 'a+b%20c', { mode: component })).toBe(
    'a+b c',
  );
  expect(
    await runTool(page, 'Decode', 'https://example.com/?q=a%20b%26c%3D1', {
      mode: fullUri,
    }),
  ).toBe('https://example.com/?q=a b%26c%3D1');

  const uriInput = 'https://example.com/a path?q=hello world&tag=🔥';
  const uriExpected =
    'https://example.com/a%20path?q=hello%20world&tag=%F0%9F%94%A5';
  expect(await runTool(page, 'Encode', uriInput, { mode: fullUri })).toBe(
    uriExpected,
  );
  expect(await runTool(page, 'Decode', uriExpected, { mode: fullUri })).toBe(
    uriInput,
  );
  expect(await runTool(page, 'Encode', uriInput, { mode: component })).toBe(
    'https%3A%2F%2Fexample.com%2Fa%20path%3Fq%3Dhello%20world%26tag%3D%F0%9F%94%A5',
  );

  expect(await runTool(page, 'Encode', 'café/🔥', { mode: component })).toBe(
    'caf%C3%A9%2F%F0%9F%94%A5',
  );
  expect(await runTool(page, 'Encode', 'café/🔥', { mode: fullUri })).toBe(
    'caf%C3%A9/%F0%9F%94%A5',
  );
  expect(await runTool(page, 'Encode', 'a b\tc\nd', { mode: component })).toBe(
    'a%20b%09c%0Ad',
  );
  if (canTransportNull) {
    expect(await runTool(page, 'Encode', '\u0000', { mode: component })).toBe(
      '%00',
    );
  }
  expect(
    await runTool(page, 'Decode', '%E4%BD%A0%E5%A5%BD%20%E2%9C%93', {
      mode: component,
    }),
  ).toBe('你好 ✓');
  expect(await runTool(page, 'Encode', '', { mode: component })).toBe('');
  expect(await runTool(page, 'Decode', '', { mode: component })).toBe('');

  await expectFailure(page, 'Decode', '%E0%A4%A', { mode: component });
  await expectFailure(page, 'Decode', '%ZZ', { mode: fullUri });

  const finalInput = 'https://example.com/?q=DevForge 2026 & tag=🔥';
  const finalExpected =
    'https%3A%2F%2Fexample.com%2F%3Fq%3DDevForge%202026%20%26%20tag%3D%F0%9F%94%A5';
  expect(await runTool(page, 'Encode', finalInput, { mode: component })).toBe(
    finalExpected,
  );
  expect(
    await runTool(page, 'Decode', finalExpected, { mode: component }),
  ).toBe(finalInput);
  expect(await runTool(page, 'Encode', finalInput, { mode: component })).toBe(
    finalExpected,
  );

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'url-export.txt', finalExpected);
  await verifyCommonWorkspace(page, 'url', {
    action: 'Encode',
    input: finalInput,
    options: { mode: component },
    defaults: { mode: component },
    alternateOptions: { mode: fullUri },
    expected: finalExpected,
    filename: 'url-export.txt',
  });
  expect(errors).toEqual([]);
});
