/**
 * Networking Workspace Browser Tests
 *
 * Each test drives the built application in a real browser and compares the
 * visible output with expectations derived independently of the Networking
 * engines: published HTTP/RFC tables, native URL and URLSearchParams, Node
 * Buffer/crypto, explicit address arithmetic and hand-written request strings.
 * No Networking engine is imported.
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
    if (type === 'checkbox') await control.setChecked(Boolean(value));
    else await control.selectOption(String(value));
  }
}

async function runTool(page, action, input, options = {}) {
  await page.locator('#input').fill(input);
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

async function expectFailure(page, action, input, options = {}) {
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
  expect(await readFile(await download.path(), 'utf8')).toBe(expected);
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
  await expect(page.locator('#swap')).toHaveCount(0);

  if (Object.keys(alternateOptions).length > 0) {
    await setOptions(page, alternateOptions);
    await expect(page.locator('#status')).toContainText(
      'Options changed. Run the tool again.',
    );
    await expect(page.locator('#output')).toHaveValue('');
  }

  await page.locator('#input').fill(`${input} STALE`);
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');

  await page.locator('#clear').click();
  await expect(page.locator('#input')).toHaveValue('');
  await expect(page.locator('#output')).toHaveValue('');

  await page.locator('#reset').click();
  for (const [optionId, value] of Object.entries(defaults)) {
    const control = page.locator(`#opt-${optionId}`);
    if ((await control.getAttribute('type')) === 'checkbox') {
      await expect(control).toBeChecked({ checked: Boolean(value) });
    } else {
      await expect(control).toHaveValue(String(value));
    }
  }
  await expect(page.locator('#output')).toHaveValue('');

  expect(await runTool(page, action, input, options)).toBe(expected);
  expect(await runTool(page, action, input, options)).toBe(expected);
  await verifyWorkspaceLayouts(page, id, browserName);
}

test('HTTP Request Builder exports exact snippets and masks credentials', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'http-request-builder',
  );
  const requests = watchRequests(page);

  // Published POSIX single-quote escaping: every apostrophe becomes '\''.
  const shellQuote = (value) => `'${String(value).replace(/'/g, "'\\''")}'`;
  expect(shellQuote("X-Quote: it's")).toBe("'X-Quote: it'\\''s'");

  const config = {
    url: 'https://api.devforge.local/v1/items?active=true',
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'X-Quote': "it's",
    },
    auth: { type: 'bearer', token: 'secret_token_123' },
    body: { name: 'DevForge', active: true },
  };
  const input = JSON.stringify(config);
  const maskedHeaders = {
    ...config.headers,
    Authorization: 'Bearer ••••••••',
  };
  const bodyJson = '{"name":"DevForge","active":true}';
  const expectedCurl = [
    'curl -X PATCH',
    `-H ${shellQuote('Content-Type: application/json')}`,
    `-H ${shellQuote("X-Quote: it's")}`,
    `-H ${shellQuote('Authorization: Bearer ••••••••')}`,
    `-d ${shellQuote(bodyJson)}`,
    shellQuote(config.url),
  ].join(' \\\n  ');
  const fetchOptions = {
    method: 'PATCH',
    headers: maskedHeaders,
    body: bodyJson,
  };
  const expectedFetch = `const response = await fetch(${JSON.stringify(config.url)}, ${JSON.stringify(fetchOptions, null, 2)});\nconst data = await response.json();\nconsole.log(data);`;
  const expectedPython = `import requests\n\nurl = ${JSON.stringify(config.url)}\nheaders = ${JSON.stringify(maskedHeaders, null, 4)}\njson_data = ${JSON.stringify(config.body, null, 4)}\nresponse = requests.patch(url, headers=headers, json=json_data)\nprint(response.status_code)\nprint(response.json())`;

  expect(await runTool(page, 'Generate Code', input)).toBe(expectedCurl);
  expect(
    await runTool(page, 'Generate Code', input, {
      target: 'JavaScript Fetch',
    }),
  ).toBe(expectedFetch);
  expect(
    await runTool(page, 'Generate Code', input, { target: 'Python Requests' }),
  ).toBe(expectedPython);
  const all = await runTool(page, 'Generate Code', input, {
    target: 'All Snippets',
  });
  expect(all).toContain('# cURL\n' + expectedCurl);
  expect(all).toContain('// JavaScript Fetch\n' + expectedFetch);
  expect(all).toContain('# Python Requests\n' + expectedPython);
  expect(all).not.toContain('secret_token_123');

  // Basic credentials are UTF-8 encoded in every snippet, not btoa(latin1).
  const basicInput = JSON.stringify({
    url: 'https://api.devforge.local/v1/basic',
    method: 'GET',
    auth: { type: 'basic', username: 'café', password: 'sécret' },
  });
  const unmaskedBasic = `Basic ${Buffer.from('café:sécret', 'utf8').toString('base64')}`;
  const maskedBasic = `Basic ${Buffer.from('café:••••••••', 'utf8').toString('base64')}`;
  for (const target of [
    'cURL Command',
    'JavaScript Fetch',
    'Python Requests',
    'All Snippets',
  ]) {
    const output = await runTool(page, 'Generate Code', basicInput, {
      target,
      maskAuth: false,
    });
    expect(output, target).toContain(unmaskedBasic);
  }
  const maskedAll = await runTool(page, 'Generate Code', basicInput, {
    target: 'All Snippets',
    maskAuth: true,
  });
  expect(maskedAll).toContain(maskedBasic);
  expect(maskedAll).not.toContain('sécret');

  const finalInput = JSON.stringify({
    url: 'https://api.devforge.local/v1/items',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    auth: { type: 'bearer', token: 'devforge_jwt_token_sample_12345' },
    body: { name: 'DevForge Microservice', environment: 'production' },
  });
  const finalExpected = [
    'curl -X POST',
    "-H 'Content-Type: application/json'",
    "-H 'Authorization: Bearer ••••••••'",
    '-d \'{"name":"DevForge Microservice","environment":"production"}\'',
    "'https://api.devforge.local/v1/items'",
  ].join(' \\\n  ');
  expect(
    await runTool(page, 'Generate Code', finalInput, {
      target: 'cURL Command',
      maskAuth: true,
    }),
  ).toBe(finalExpected);

  await expectFailure(page, 'Generate Code', '{not json');
  expect(
    await runTool(page, 'Generate Code', finalInput, {
      target: 'cURL Command',
      maskAuth: true,
    }),
  ).toBe(finalExpected);

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'http-request-builder-export.txt', finalExpected);
  await verifyCommonWorkspace(page, 'http-request-builder', {
    action: 'Generate Code',
    input: finalInput,
    defaults: { target: 'cURL Command', maskAuth: true },
    alternateOptions: { target: 'Python Requests' },
    expected: finalExpected,
    filename: 'http-request-builder-export.txt',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('cURL Converter parses quoted commands without executing them', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'curl-converter',
  );
  const requests = watchRequests(page);

  const url = 'https://api.devforge.local/v1/auth/login';
  const headers = {
    'Content-Type': 'application/json',
    'X-Label': "it's ready",
  };
  const body = '{"user":"café","pass":"sécret"}';
  const command = [
    `curl -X POST '${url}' \\`,
    "  -H 'Content-Type: application/json' \\",
    "  -H 'X-Label: it'\\''s ready' \\",
    `  -d '${body}'`,
  ].join('\n');
  const expectedParsed = {
    method: 'POST',
    url,
    headers,
    body,
    unsupportedFlags: [],
  };
  const expectedJson = JSON.stringify(expectedParsed, null, 2);
  const expectedFetch = `const response = await fetch(${JSON.stringify(url)}, ${JSON.stringify({ method: 'POST', headers, body }, null, 2)});\nconst data = await response.text();\nconsole.log(data);`;
  const expectedPython = `import requests\n\nurl = ${JSON.stringify(url)}\nheaders = ${JSON.stringify(headers, null, 4)}\njson_data = ${JSON.stringify(JSON.parse(body), null, 4)}\nresponse = requests.post(url, headers=headers, json=json_data)\nprint(response.status_code)\nprint(response.text)`;

  expect(
    await runTool(page, 'Convert cURL', command, {
      targetLanguage: 'Structured JSON',
    }),
  ).toBe(expectedJson);
  expect(
    await runTool(page, 'Convert cURL', command, {
      targetLanguage: 'JavaScript Fetch',
    }),
  ).toBe(expectedFetch);
  expect(
    await runTool(page, 'Convert cURL', command, {
      targetLanguage: 'Python Requests',
    }),
  ).toBe(expectedPython);

  const inferred = await runTool(
    page,
    'Convert cURL',
    "curl -d 'x=1' 'https://api.devforge.local/v1/inferred'",
    { targetLanguage: 'Structured JSON' },
  );
  expect(JSON.parse(inferred)).toEqual({
    method: 'POST',
    url: 'https://api.devforge.local/v1/inferred',
    headers: {},
    body: 'x=1',
    unsupportedFlags: [],
  });

  const unsupported = await runTool(
    page,
    'Convert cURL',
    "curl -k 'https://api.devforge.local/v1/insecure'",
    { targetLanguage: 'Structured JSON' },
  );
  expect(JSON.parse(unsupported).unsupportedFlags).toEqual(['-k']);

  const basic = await runTool(
    page,
    'Convert cURL',
    "curl -u 'café:sécret' 'https://api.devforge.local/v1/basic'",
    { targetLanguage: 'Structured JSON' },
  );
  expect(JSON.parse(basic).headers.Authorization).toBe(
    `Basic ${Buffer.from('café:sécret', 'utf8').toString('base64')}`,
  );

  await expectFailure(page, 'Convert cURL', '');
  await expectFailure(page, 'Convert cURL', 'wget https://devforge.local');
  await expectFailure(page, 'Convert cURL', 'curl -X GET');

  const finalCommand = [
    "curl -X POST 'https://api.devforge.local/v1/auth/login' \\",
    "  -H 'Content-Type: application/json' \\",
    '  -d \'{"user":"admin","pass":"secret"}\'',
  ].join('\n');
  const finalExpected = JSON.stringify(
    {
      method: 'POST',
      url: 'https://api.devforge.local/v1/auth/login',
      headers: { 'Content-Type': 'application/json' },
      body: '{"user":"admin","pass":"secret"}',
      unsupportedFlags: [],
    },
    null,
    2,
  );
  expect(
    await runTool(page, 'Convert cURL', finalCommand, {
      targetLanguage: 'Structured JSON',
    }),
  ).toBe(finalExpected);

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'curl-converter-export.txt', finalExpected);
  await verifyCommonWorkspace(page, 'curl-converter', {
    action: 'Convert cURL',
    input: finalCommand,
    options: { targetLanguage: 'Structured JSON' },
    defaults: { targetLanguage: 'JavaScript Fetch' },
    alternateOptions: { targetLanguage: 'Python Requests' },
    expected: finalExpected,
    filename: 'curl-converter-export.txt',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('HTTP Status Reference searches RFC 9110 records and filters categories', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'http-status-reference',
  );
  const requests = watchRequests(page);

  // Published IETF status codes; the count and order are fixed reference data.
  const allCodes = [
    100, 101, 103, 200, 201, 202, 204, 206, 301, 302, 304, 307, 308, 400, 401,
    403, 404, 405, 408, 409, 410, 413, 415, 422, 429, 500, 501, 502, 503, 504,
  ];
  expect(allCodes).toHaveLength(30);

  const allOutput = await runTool(page, 'Search Reference', '');
  expect(JSON.parse(allOutput).map((item) => item.code)).toEqual(allCodes);
  await expect(page.locator('.net-summary-table tbody tr')).toHaveCount(30);

  const clientOutput = await runTool(page, 'Search Reference', '', {
    category: '4xx Client Error',
  });
  expect(JSON.parse(clientOutput).map((item) => item.code)).toEqual([
    400, 401, 403, 404, 405, 408, 409, 410, 413, 415, 422, 429,
  ]);

  const serverOutput = await runTool(page, 'Search Reference', '', {
    category: '5xx Server Error',
  });
  expect(JSON.parse(serverOutput).map((item) => item.code)).toEqual([
    500, 501, 502, 503, 504,
  ]);

  const timeoutOutput = await runTool(page, 'Search Reference', 'timeout', {
    category: 'All Categories',
  });
  expect(JSON.parse(timeoutOutput).map((item) => item.code)).toEqual([
    408, 504,
  ]);

  expect(
    await runTool(page, 'Search Reference', '999', {
      category: 'All Categories',
    }),
  ).toBe('No HTTP status codes found matching "999".');

  const missing = {
    code: 404,
    phrase: 'Not Found',
    category: 'Client Error',
    meaning: 'Server cannot find target requested resource.',
    spec: 'RFC 9110 §15.5.5',
  };
  const finalExpected = JSON.stringify([missing], null, 2);
  expect(
    await runTool(page, 'Search Reference', '404', {
      category: 'All Categories',
    }),
  ).toBe(finalExpected);
  await expect(page.locator('.net-summary-table tbody tr')).toHaveCount(1);
  await expect(
    page.locator('.net-summary-table tbody tr td:nth-child(2)').first(),
  ).toHaveText('Not Found');

  await expectClipboard(context, page, finalExpected);
  await expectDownload(
    page,
    'http-status-reference-export.json',
    finalExpected,
  );
  await verifyCommonWorkspace(page, 'http-status-reference', {
    action: 'Search Reference',
    input: '404',
    defaults: { category: 'All Categories' },
    alternateOptions: { category: '4xx Client Error' },
    expected: finalExpected,
    filename: 'http-status-reference-export.json',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('HTTP Header Inspector preserves duplicates and masks sensitive values', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'http-header-inspector',
  );
  const requests = watchRequests(page);

  const rawHeaders = [
    'Content-Type: application/json; charset=utf-8',
    'Cache-Control: public, max-age=3600, must-revalidate',
    'Strict-Transport-Security: max-age=31536000; includeSubDomains',
    "Content-Security-Policy: default-src 'self'",
    'Access-Control-Allow-Origin: https://devforge.local',
    'X-Frame-Options: DENY',
    'Authorization: Bearer my_secret_token_abc123',
    'Cookie: session_id=xyz890; theme=dark',
    'Set-Cookie: session_id=xyz890; Secure; HttpOnly; SameSite=Strict',
    'Set-Cookie: consent=true; Path=/',
    '# ignored comment',
    'malformed header line',
  ].join('\n');

  const expected = {
    count: 10,
    headers: [
      { name: 'Content-Type', value: 'application/json; charset=utf-8' },
      {
        name: 'Cache-Control',
        value: 'public, max-age=3600, must-revalidate',
      },
      {
        name: 'Strict-Transport-Security',
        value: 'max-age=31536000; includeSubDomains',
      },
      {
        name: 'Content-Security-Policy',
        value: "default-src 'self'",
      },
      {
        name: 'Access-Control-Allow-Origin',
        value: 'https://devforge.local',
      },
      { name: 'X-Frame-Options', value: 'DENY' },
      { name: 'Authorization', value: 'Bearer ••••••••' },
      { name: 'Cookie', value: 'session_id=••••••••; theme=••••••••' },
      {
        name: 'Set-Cookie',
        value: 'session_id=••••••••; Secure; HttpOnly; SameSite=Strict',
      },
      { name: 'Set-Cookie', value: 'consent=••••••••; Path=/' },
    ],
    explanations: {
      'Cache-Control':
        'Directives for caching mechanisms in requests and responses.',
      'Strict-Transport-Security':
        'Enforces encrypted HTTPS connections and resists SSL stripping attacks.',
      'Content-Security-Policy':
        'Restricts domains from which assets (scripts, images, styles) can be loaded.',
      'Access-Control-Allow-Origin':
        'CORS header declaring which origins can access the resource.',
      'X-Frame-Options':
        'Clickjacking protection indicating if browser can render page in a frame.',
      'Set-Cookie':
        'Transmits cookie from server to user agent. Kept separate per RFC 6265.',
    },
    notice:
      'Sensitive credential values masked by default. Header inspection does not replace a complete security audit.',
  };
  const expectedJson = JSON.stringify(expected, null, 2);

  expect(await runTool(page, 'Inspect Headers', rawHeaders)).toBe(expectedJson);
  await expect(page.locator('.net-summary-item')).toHaveCount(4);
  await expect(page.locator('.net-summary-table')).toHaveCount(0);

  const unmasked = await runTool(page, 'Inspect Headers', rawHeaders, {
    maskSecrets: false,
  });
  expect(unmasked).toContain('Bearer my_secret_token_abc123');
  expect(unmasked).toContain('session_id=xyz890; theme=dark');
  expect(unmasked).toContain('consent=true; Path=/');
  expect(unmasked).not.toContain('••••••••');

  const crlf = await runTool(
    page,
    'Inspect Headers',
    'Host: devforge.local\r\nAccept: */*\r\n',
  );
  expect(JSON.parse(crlf).headers).toEqual([
    { name: 'Host', value: 'devforge.local' },
    { name: 'Accept', value: '*/*' },
  ]);

  await expectFailure(page, 'Inspect Headers', '');
  await expectFailure(page, 'Inspect Headers', '   ');

  expect(
    await runTool(page, 'Inspect Headers', rawHeaders, { maskSecrets: true }),
  ).toBe(expectedJson);
  await expectClipboard(context, page, expectedJson);
  await expectDownload(page, 'http-header-inspector-export.json', expectedJson);
  await verifyCommonWorkspace(page, 'http-header-inspector', {
    action: 'Inspect Headers',
    input: rawHeaders,
    defaults: { maskSecrets: true },
    alternateOptions: { maskSecrets: false },
    expected: expectedJson,
    filename: 'http-header-inspector-export.json',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('User Agent Parser classifies fixed browser and device fixtures', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'user-agent-parser',
  );
  const requests = watchRequests(page);

  const disclaimer =
    'User-Agent strings can be modified, reduced (User-Agent Reduction), or spoofed by clients and extensions. Identification represents standard heuristic matching.';
  const result = (
    raw,
    name,
    version,
    engine,
    operatingSystem,
    category,
    isMobile,
  ) => ({
    raw,
    browser: { name, version },
    engine,
    operatingSystem,
    device: { category, isMobile },
    disclaimer,
  });
  const asJson = (value) => JSON.stringify(value, null, 2);

  const edge =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36 Edg/133.0.0.0';
  expect(await runTool(page, 'Parse User-Agent', edge)).toBe(
    asJson(
      result(
        edge,
        'Microsoft Edge',
        '133.0.0.0',
        'Blink / WebKit',
        'Windows 10 / 11',
        'Desktop',
        false,
      ),
    ),
  );

  const chromeAndroid =
    'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
  expect(await runTool(page, 'Parse User-Agent', chromeAndroid)).toBe(
    asJson(
      result(
        chromeAndroid,
        'Google Chrome',
        '120.0.0.0',
        'Blink / WebKit',
        'Android',
        'Mobile Phone',
        true,
      ),
    ),
  );

  const firefox =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:122.0) Gecko/20100101 Firefox/122.0';
  expect(await runTool(page, 'Parse User-Agent', firefox)).toBe(
    asJson(
      result(
        firefox,
        'Mozilla Firefox',
        '122.0',
        'Gecko',
        'Windows 10 / 11',
        'Desktop',
        false,
      ),
    ),
  );

  const iphone =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Mobile/15E148 Safari/604.1';
  expect(await runTool(page, 'Parse User-Agent', iphone)).toBe(
    asJson(
      result(
        iphone,
        'Apple Safari',
        '17.3',
        'Blink / WebKit',
        'iOS',
        'Mobile Phone',
        true,
      ),
    ),
  );

  const mac =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Safari/605.1.15';
  expect(await runTool(page, 'Parse User-Agent', mac)).toBe(
    asJson(
      result(
        mac,
        'Apple Safari',
        '17.3',
        'Blink / WebKit',
        'macOS',
        'Desktop',
        false,
      ),
    ),
  );

  const unknown = 'curl/8.5.0';
  expect(await runTool(page, 'Parse User-Agent', unknown)).toBe(
    asJson(
      result(
        unknown,
        'Unknown',
        'Unknown',
        'Unknown',
        'Unknown OS',
        'Desktop',
        false,
      ),
    ),
  );

  const fallback = await runTool(page, 'Parse User-Agent', '');
  expect(JSON.parse(fallback).raw).toBe(
    await page.evaluate(() => navigator.userAgent),
  );

  const finalUa =
    'Mozilla/5.0 (iPad; CPU OS 17_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Mobile/15E148 Safari/604.1';
  const finalExpected = asJson(
    result(
      finalUa,
      'Apple Safari',
      '17.3',
      'Blink / WebKit',
      'iOS',
      'Tablet',
      true,
    ),
  );
  expect(await runTool(page, 'Parse User-Agent', finalUa)).toBe(finalExpected);
  await expect(page.locator('.net-summary-item')).toHaveCount(6);
  await expect(
    page.locator('.net-summary-item[aria-label="device"] .net-summary-value'),
  ).toContainText('"category": "Tablet"');

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'user-agent-parser-export.json', finalExpected);
  await verifyCommonWorkspace(page, 'user-agent-parser', {
    action: 'Parse User-Agent',
    input: finalUa,
    defaults: {},
    alternateOptions: {},
    expected: finalExpected,
    filename: 'user-agent-parser-export.json',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('IP & CIDR Calculator covers IPv4 boundaries and IPv6 scopes', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'ip-cidr-calculator',
  );
  const requests = watchRequests(page);

  const asJson = (value) => JSON.stringify(value, null, 2);
  const ipv4 = ({
    ip,
    prefix,
    subnetMask,
    networkAddress,
    broadcastAddress,
    usableHostRange,
    totalAddresses,
    usableHosts,
    binaryMask,
  }) => ({
    version: 'IPv4',
    ip,
    prefix: `/${prefix}`,
    subnetMask,
    networkAddress,
    broadcastAddress,
    usableHostRange,
    totalAddresses,
    usableHosts,
    binaryMask,
  });
  const ipv6 = ({
    ip,
    expandedIp,
    prefix,
    networkAddress,
    expandedNetworkAddress,
    lastAddress,
    expandedLastAddress,
    usableHostRange,
    totalAddresses,
    scope,
  }) => ({
    version: 'IPv6',
    ip,
    expandedIp,
    prefix: `/${prefix}`,
    networkAddress,
    expandedNetworkAddress,
    lastAddress,
    expandedLastAddress,
    usableHostRange,
    totalAddresses,
    scope,
  });

  expect(await runTool(page, 'Calculate CIDR', '192.168.1.50/24')).toBe(
    asJson(
      ipv4({
        ip: '192.168.1.50',
        prefix: 24,
        subnetMask: '255.255.255.0',
        networkAddress: '192.168.1.0',
        broadcastAddress: '192.168.1.255',
        usableHostRange: '192.168.1.1 – 192.168.1.254',
        totalAddresses: 256,
        usableHosts: 254,
        binaryMask: '11111111.11111111.11111111.00000000',
      }),
    ),
  );

  expect(await runTool(page, 'Calculate CIDR', '10.0.0.1/8')).toBe(
    asJson(
      ipv4({
        ip: '10.0.0.1',
        prefix: 8,
        subnetMask: '255.0.0.0',
        networkAddress: '10.0.0.0',
        broadcastAddress: '10.255.255.255',
        usableHostRange: '10.0.0.1 – 10.255.255.254',
        totalAddresses: 16777216,
        usableHosts: 16777214,
        binaryMask: '11111111.00000000.00000000.00000000',
      }),
    ),
  );

  expect(await runTool(page, 'Calculate CIDR', '192.0.2.5/30')).toBe(
    asJson(
      ipv4({
        ip: '192.0.2.5',
        prefix: 30,
        subnetMask: '255.255.255.252',
        networkAddress: '192.0.2.4',
        broadcastAddress: '192.0.2.7',
        usableHostRange: '192.0.2.5 – 192.0.2.6',
        totalAddresses: 4,
        usableHosts: 2,
        binaryMask: '11111111.11111111.11111111.11111100',
      }),
    ),
  );

  expect(await runTool(page, 'Calculate CIDR', '172.16.5.7/31')).toBe(
    asJson(
      ipv4({
        ip: '172.16.5.7',
        prefix: 31,
        subnetMask: '255.255.255.254',
        networkAddress: '172.16.5.6',
        broadcastAddress: 'N/A (RFC 3021 / 32-bit)',
        usableHostRange: '172.16.5.6 – 172.16.5.7',
        totalAddresses: 2,
        usableHosts: 2,
        binaryMask: '11111111.11111111.11111111.11111110',
      }),
    ),
  );

  expect(await runTool(page, 'Calculate CIDR', '203.0.113.9/32')).toBe(
    asJson(
      ipv4({
        ip: '203.0.113.9',
        prefix: 32,
        subnetMask: '255.255.255.255',
        networkAddress: '203.0.113.9',
        broadcastAddress: 'N/A (RFC 3021 / 32-bit)',
        usableHostRange: '203.0.113.9 – 203.0.113.9',
        totalAddresses: 1,
        usableHosts: 1,
        binaryMask: '11111111.11111111.11111111.11111111',
      }),
    ),
  );

  expect(await runTool(page, 'Calculate CIDR', '0.0.0.0/0')).toBe(
    asJson(
      ipv4({
        ip: '0.0.0.0',
        prefix: 0,
        subnetMask: '0.0.0.0',
        networkAddress: '0.0.0.0',
        broadcastAddress: '255.255.255.255',
        usableHostRange: '0.0.0.1 – 255.255.255.254',
        totalAddresses: 4294967296,
        usableHosts: 4294967294,
        binaryMask: '00000000.00000000.00000000.00000000',
      }),
    ),
  );

  expect(await runTool(page, 'Calculate CIDR', '::1/128')).toBe(
    asJson(
      ipv6({
        ip: '::1',
        expandedIp: '0000:0000:0000:0000:0000:0000:0000:0001',
        prefix: 128,
        networkAddress: '::1',
        expandedNetworkAddress: '0000:0000:0000:0000:0000:0000:0000:0001',
        lastAddress: '::1',
        expandedLastAddress: '0000:0000:0000:0000:0000:0000:0000:0001',
        usableHostRange: '::1 – ::1',
        totalAddresses: '1',
        scope: 'Loopback (::1)',
      }),
    ),
  );

  const linkLocal = JSON.parse(
    await runTool(page, 'Calculate CIDR', 'fe80::1234/64'),
  );
  expect(linkLocal.networkAddress).toBe('fe80::');
  expect(linkLocal.lastAddress).toBe('fe80::ffff:ffff:ffff:ffff');
  expect(linkLocal.totalAddresses).toBe('18446744073709551616');
  expect(linkLocal.scope).toBe('Link-Local');

  const uniqueLocal = JSON.parse(
    await runTool(page, 'Calculate CIDR', 'fd00::1/64'),
  );
  expect(uniqueLocal.networkAddress).toBe('fd00::');
  expect(uniqueLocal.scope).toBe('Unique Local (ULA)');

  await expectFailure(page, 'Calculate CIDR', '');
  await expectFailure(page, 'Calculate CIDR', '192.168.1.50');
  await expectFailure(page, 'Calculate CIDR', '192.168.1.50/24abc');
  await expectFailure(page, 'Calculate CIDR', '192.168.1.50/33');
  await expectFailure(page, 'Calculate CIDR', '999.1.1.1/24');
  await expectFailure(page, 'Calculate CIDR', '2001:db8::1/129');
  await expectFailure(page, 'Calculate CIDR', '2001:::1/64');

  const finalInput = '2001:db8:abcd:1234:5678:90ab:cdef:1/64';
  const finalExpected = asJson(
    ipv6({
      ip: '2001:db8:abcd:1234:5678:90ab:cdef:1',
      expandedIp: '2001:0db8:abcd:1234:5678:90ab:cdef:0001',
      prefix: 64,
      networkAddress: '2001:db8:abcd:1234::',
      expandedNetworkAddress: '2001:0db8:abcd:1234:0000:0000:0000:0000',
      lastAddress: '2001:db8:abcd:1234:ffff:ffff:ffff:ffff',
      expandedLastAddress: '2001:0db8:abcd:1234:ffff:ffff:ffff:ffff',
      usableHostRange:
        '2001:db8:abcd:1234:: – 2001:db8:abcd:1234:ffff:ffff:ffff:ffff',
      totalAddresses: '18446744073709551616',
      scope: 'Global Unicast',
    }),
  );
  expect(await runTool(page, 'Calculate CIDR', finalInput)).toBe(finalExpected);
  await expect(page.locator('.net-summary-item')).toHaveCount(11);
  await expect(
    page.locator('.net-summary-item[aria-label="scope"] .net-summary-value'),
  ).toHaveText('Global Unicast');

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'ip-cidr-calculator-export.json', finalExpected);
  await verifyCommonWorkspace(page, 'ip-cidr-calculator', {
    action: 'Calculate CIDR',
    input: finalInput,
    defaults: {},
    alternateOptions: {},
    expected: finalExpected,
    filename: 'ip-cidr-calculator-export.json',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('URL Parser masks credentials and parses bare hosts and schemes', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'url-parser',
  );
  const requests = watchRequests(page);

  const asJson = (value) => JSON.stringify(value, null, 2);
  const urlResult = ({
    href,
    protocol,
    origin,
    hostname,
    port,
    pathname,
    search,
    hash,
    username,
    password,
    queryParams,
  }) => ({
    href,
    protocol,
    origin,
    hostname,
    port,
    pathname,
    search,
    hash,
    username,
    password,
    queryParams,
  });

  const maskedToken = '%E2%80%A2'.repeat(8);
  const credentialUrl =
    'https://developer:secretPass@api.devforge.local:8080/v1/tools?category=json&tag=formatting&tag=validator#section-title';
  const finalExpected = asJson(
    urlResult({
      href: `https://${maskedToken}:${maskedToken}@api.devforge.local:8080/v1/tools?category=json&tag=formatting&tag=validator#section-title`,
      protocol: 'https:',
      origin: 'https://api.devforge.local:8080',
      hostname: 'api.devforge.local',
      port: '8080',
      pathname: '/v1/tools',
      search: '?category=json&tag=formatting&tag=validator',
      hash: '#section-title',
      username: '••••••••',
      password: '••••••••',
      queryParams: {
        category: 'json',
        tag: ['formatting', 'validator'],
      },
    }),
  );
  expect(await runTool(page, 'Parse URL', credentialUrl)).toBe(finalExpected);

  const unmasked = JSON.parse(
    await runTool(page, 'Parse URL', credentialUrl, { maskAuth: false }),
  );
  expect(unmasked.username).toBe('developer');
  expect(unmasked.password).toBe('secretPass');
  expect(unmasked.href).toContain('developer:secretPass@');

  expect(
    await runTool(page, 'Parse URL', 'http://devforge.local/path?x=1&x=2', {
      maskAuth: true,
    }),
  ).toBe(
    asJson(
      urlResult({
        href: 'http://devforge.local/path?x=1&x=2',
        protocol: 'http:',
        origin: 'http://devforge.local',
        hostname: 'devforge.local',
        port: '80',
        pathname: '/path',
        search: '?x=1&x=2',
        hash: '',
        username: '',
        password: '',
        queryParams: { x: ['1', '2'] },
      }),
    ),
  );

  expect(
    await runTool(page, 'Parse URL', 'localhost:8080/api?ok=true', {
      maskAuth: true,
    }),
  ).toBe(
    asJson(
      urlResult({
        href: 'https://localhost:8080/api?ok=true',
        protocol: 'https:',
        origin: 'https://localhost:8080',
        hostname: 'localhost',
        port: '8080',
        pathname: '/api',
        search: '?ok=true',
        hash: '',
        username: '',
        password: '',
        queryParams: { ok: 'true' },
      }),
    ),
  );

  expect(
    await runTool(page, 'Parse URL', '//cdn.devforge.local/lib.js', {
      maskAuth: true,
    }),
  ).toBe(
    asJson(
      urlResult({
        href: 'https://cdn.devforge.local/lib.js',
        protocol: 'https:',
        origin: 'https://cdn.devforge.local',
        hostname: 'cdn.devforge.local',
        port: '443',
        pathname: '/lib.js',
        search: '',
        hash: '',
        username: '',
        password: '',
        queryParams: {},
      }),
    ),
  );

  expect(
    await runTool(page, 'Parse URL', 'mailto:owner@devforge.local', {
      maskAuth: true,
    }),
  ).toBe(
    asJson(
      urlResult({
        href: 'mailto:owner@devforge.local',
        protocol: 'mailto:',
        origin: 'null',
        hostname: '',
        port: '',
        pathname: 'owner@devforge.local',
        search: '',
        hash: '',
        username: '',
        password: '',
        queryParams: {},
      }),
    ),
  );

  await expectFailure(page, 'Parse URL', '');
  await expectFailure(page, 'Parse URL', 'https://');
  await expectFailure(page, 'Parse URL', 'http://[::1');

  expect(
    await runTool(page, 'Parse URL', credentialUrl, { maskAuth: true }),
  ).toBe(finalExpected);
  await expect(page.locator('.net-summary-item')).toHaveCount(11);
  await expect(
    page.locator('.net-summary-item[aria-label="href"] .net-summary-value'),
  ).not.toContainText('secretPass');

  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'url-parser-export.json', finalExpected);
  await verifyCommonWorkspace(page, 'url-parser', {
    action: 'Parse URL',
    input: credentialUrl,
    options: { maskAuth: true },
    defaults: { maskAuth: true },
    alternateOptions: { maskAuth: false },
    expected: finalExpected,
    filename: 'url-parser-export.json',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('Query String Parser and Builder round-trip repeated keys and encoding', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'query-string',
  );
  const requests = watchRequests(page);

  const parseExpected = {
    project: 'DevForge',
    tag: ['tools', 'encoding'],
    active: 'true',
    version: '3.0',
    empty: '',
    filter: '',
    spaces: 'hello world',
    plus: 'a b',
    encoded: '✓',
  };
  const parseInput =
    'project=DevForge&tag=tools&tag=encoding&active=true&version=3.0&empty=&filter&spaces=hello%20world&plus=a+b&encoded=%E2%9C%93';
  const finalParsed = JSON.stringify(parseExpected, null, 2);
  expect(await runTool(page, 'Parse Query String', parseInput)).toBe(
    finalParsed,
  );

  expect(
    JSON.parse(await runTool(page, 'Parse Query String', '?a=1&b=2')),
  ).toEqual({ a: '1', b: '2' });
  expect(JSON.parse(await runTool(page, 'Parse Query String', ''))).toEqual({});
  expect(
    JSON.parse(await runTool(page, 'Parse Query String', 'a=1&a=2&a=3')),
  ).toEqual({ a: ['1', '2', '3'] });
  expect(
    JSON.parse(
      await runTool(page, 'Parse Query String', 'x=%2Fpath%3Fq%3D1&y'),
    ),
  ).toEqual({ x: '/path?q=1', y: '' });

  const buildData = {
    project: 'DevForge',
    tag: ['tools', 'encoding'],
    active: true,
    version: 3.0,
    empty: '',
    filter: null,
    spaces: 'hello world',
    encoded: '✓',
    nested: { k: 'v' },
  };
  const buildJson = JSON.stringify(buildData, null, 2);
  const finalBuilt =
    'project=DevForge&tag=tools&tag=encoding&active=true&version=3&empty=&filter=&spaces=hello+world&encoded=%E2%9C%93&nested=%7B%22k%22%3A%22v%22%7D';
  expect(await runTool(page, 'Build Query String', buildJson)).toBe(finalBuilt);
  expect(
    JSON.parse(await runTool(page, 'Parse Query String', finalBuilt)),
  ).toMatchObject({
    project: 'DevForge',
    tag: ['tools', 'encoding'],
    nested: '{"k":"v"}',
  });

  await expectFailure(page, 'Build Query String', '');
  await expectFailure(page, 'Build Query String', '{not json');
  await expectFailure(page, 'Build Query String', '[]');
  await expectFailure(page, 'Build Query String', '"text"');

  expect(await runTool(page, 'Parse Query String', parseInput)).toBe(
    finalParsed,
  );
  await expect(page.locator('.net-summary-item')).toHaveCount(9);
  await expect(
    page.locator('.net-summary-item[aria-label="tag"] .net-summary-value'),
  ).toContainText('"encoding"');

  await expectClipboard(context, page, finalParsed);
  await expectDownload(page, 'query-string-export.json', finalParsed);
  await verifyCommonWorkspace(page, 'query-string', {
    action: 'Parse Query String',
    input: parseInput,
    defaults: {},
    alternateOptions: {},
    expected: finalParsed,
    filename: 'query-string-export.json',
  });

  expect(await runTool(page, 'Build Query String', buildJson)).toBe(finalBuilt);
  await expect(page.locator('#interactive-container')).toBeHidden();
  await page.locator('#input').fill(`${buildJson} STALE`);
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  await expect(page.locator('#output')).toHaveValue('');

  await page.locator('#clear').click();
  await expect(page.locator('#input')).toHaveValue('');
  await expect(page.locator('#output')).toHaveValue('');

  await page.locator('#reset').click();
  await expect(page.locator('#output')).toHaveValue('');

  expect(await runTool(page, 'Build Query String', buildJson)).toBe(finalBuilt);
  expect(await runTool(page, 'Build Query String', buildJson)).toBe(finalBuilt);
  await expectClipboard(context, page, finalBuilt);
  await expectDownload(page, 'query-string-export.json', finalBuilt);
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});
