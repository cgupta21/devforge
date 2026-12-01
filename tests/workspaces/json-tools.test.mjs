/**
 * JSON Workspace Browser Tests
 *
 * Each test drives the built application in a real browser and compares the
 * visible output with an independently derived expected value. Expected values
 * are built with the standard JSON implementation in Node or with hand-written
 * assertions, never with the tool implementation under test.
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

before(async (test) => {
  session = await startWorkspaceBrowser(test, browserName, {
    origin: process.env.DEVFORGE_WORKSPACE_ORIGIN,
  });
});

function sortedDeep(value) {
  if (Array.isArray(value)) return value.map(sortedDeep);
  if (value !== null && typeof value === 'object') {
    const result = {};
    for (const key of Object.keys(value).sort()) {
      result[key] = sortedDeep(value[key]);
    }
    return result;
  }
  return value;
}

function expectedTreeNode(key, value, path = '$') {
  const currentPath =
    key !== null
      ? Array.isArray(value)
        ? `${path}[${key}]`
        : `${path}.${key}`
      : path;
  if (value === null) {
    return { key, value: 'null', type: 'null', path: currentPath };
  }
  if (Array.isArray(value)) {
    return {
      key,
      type: 'array',
      count: value.length,
      path: currentPath,
      children: value.map((item, index) =>
        expectedTreeNode(index, item, currentPath),
      ),
    };
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value);
    return {
      key,
      type: 'object',
      count: keys.length,
      path: currentPath,
      children: keys.map((childKey) =>
        expectedTreeNode(childKey, value[childKey], currentPath),
      ),
    };
  }
  return { key, value, type: typeof value, path: currentPath };
}

async function expectClipboard(context, page, expected) {
  if (browserName !== 'chromium') return;
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const normalize = (value) => value.replace(/\r\n/g, '\n');
  expect(
    normalize(await page.evaluate(() => navigator.clipboard.readText())),
  ).toBe(normalize(expected));
}

test('json formats nested Unicode JSON with indentation and key sorting', async (t) => {
  const { page, context, errors } = await openWorkspace(t, session, 'json');
  const input = page.locator('#input');
  const output = page.locator('#output');
  const status = page.locator('#status');
  const indent = page.locator('#opt-indent');
  const sortKeys = page.locator('#opt-sortKeys');

  const source = {
    zeta: '安全 "quoted" \\ backslash\nline',
    nested: { number: 9007199254740991, nil: null, ok: true },
    list: [3, 1, 2],
  };
  await input.fill(JSON.stringify(source));
  await page.locator('button.run[data-action="Format JSON"]').click();
  await expect(output).toHaveValue(JSON.stringify(source, null, 2));
  await expect(status).toContainText('Completed');

  await indent.selectOption('4');
  await page.locator('button.run[data-action="Format JSON"]').click();
  await expect(output).toHaveValue(JSON.stringify(source, null, 4));

  await indent.selectOption('Tab');
  await expect(sortKeys).toBeChecked({ checked: false });
  await sortKeys.check();
  await page.locator('button.run[data-action="Format JSON"]').click();
  await expect(output).toHaveValue(
    JSON.stringify(sortedDeep(source), null, '\t'),
  );

  await page.locator('#copy').click();
  await expect(status).toContainText('Copied to clipboard');
  await expectClipboard(context, page, await output.inputValue());

  const pending = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('json-export.json');
  expect(await readFile(await download.path(), 'utf8')).toBe(
    await output.inputValue(),
  );

  await input.fill('{"broken":1,}');
  await page.locator('button.run[data-action="Format JSON"]').click();
  await expect(status).toContainText('Error:');
  expect(await output.inputValue()).toBe('');

  await indent.selectOption('2');
  await input.fill(JSON.stringify({ recovered: true }));
  await page.locator('button.run[data-action="Format JSON"]').click();
  await expect(output).toHaveValue('{\n  "recovered": true\n}');

  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  await expect(page.locator('#reset')).toHaveCount(1);
  await page.locator('#reset').click();
  expect(await indent.inputValue()).toBe('2');
  expect(await sortKeys.isChecked()).toBe(false);
  expect(await output.inputValue()).toBe('');

  const unsafe = '{"__proto__":{"polluted":true},"constructor":"safe"}';
  await indent.selectOption('Tab');
  await input.fill(unsafe);
  await sortKeys.check();
  await page.locator('button.run[data-action="Format JSON"]').click();
  await expect(output).toHaveValue(
    JSON.stringify(JSON.parse(unsafe), null, '\t'),
  );
  expect(await page.evaluate(() => Object.prototype.polluted)).toBeUndefined();
  expect(await page.evaluate(() => ({}).constructor === Object)).toBe(true);

  await verifyWorkspaceLayouts(page, 'json', browserName);
  expect(errors).toEqual([]);
});

test('json validator reports root type, byte counts and precise syntax errors', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'json-validator',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const status = page.locator('#status');
  const run = page.locator('button.run[data-action="Validate JSON"]');

  const validText =
    '{\n  "app": "安全",\n  "items": [1, true, null],\n  "nested": {"a": {"b": 2}}\n}';
  const expectedReport = {
    valid: true,
    status: 'Valid JSON',
    rootType: 'Object (3 keys)',
    sizeBytes: new TextEncoder().encode(validText).length,
    characterCount: validText.length,
    lineCount: validText.split('\n').length,
    precisionWarning: null,
  };
  await input.fill(validText);
  await run.click();
  await expect(output).toHaveValue(JSON.stringify(expectedReport, null, 2));
  await expect(status).toContainText('Completed');

  await run.click();
  await expect(output).toHaveValue(JSON.stringify(expectedReport, null, 2));

  await page.locator('#copy').click();
  await expectClipboard(context, page, await output.inputValue());

  const pending = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('json-validator-export.json');
  expect(await readFile(await download.path(), 'utf8')).toBe(
    await output.inputValue(),
  );

  const largeInteger = '{"id":9007199254740993}';
  await input.fill(largeInteger);
  await run.click();
  await expect(output).toHaveValue(/"precisionWarning"/);
  const largeReport = JSON.parse(await output.inputValue());
  expect(largeReport.valid).toBe(true);
  expect(largeReport.precisionWarning).toContain('MAX_SAFE_INTEGER');
  expect(largeReport.precisionWarning).toContain('9007199254740993');
  expect(largeReport.precisionWarning).toContain('lose precision');

  await input.fill('{\n  "a": 1,\n  "b": 2,\n}');
  await run.click();
  await expect(status).toContainText(
    'Error: JSON Syntax Error at line 4, col 1:',
  );
  expect(await output.inputValue()).toBe('');

  await input.fill('{"a":1}{"b":2}');
  await run.click();
  await expect(status).toContainText(
    'Error: JSON Syntax Error at line 1, col 8:',
  );
  expect(await output.inputValue()).toBe('');

  await input.fill('   ');
  await run.click();
  await expect(status).toContainText(
    'Error: Input is empty. Enter JSON to validate.',
  );

  await input.fill('{"recovered":true}');
  await run.click();
  await expect(output).toHaveValue(/"valid": true/);

  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');
  await page.locator('#reset').click();
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'json-validator', browserName);
  expect(errors).toEqual([]);
});

test('json minifier removes only structural whitespace and preserves string content', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'json-minifier',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const status = page.locator('#status');
  const outCount = page.locator('#out-count');
  const run = page.locator('button.run[data-action="Minify JSON"]');

  const source = {
    app: '安全 "DevForge" \\ path\nline',
    nested: { list: [3, 1, 2], flag: false, nil: null },
  };
  const pretty = JSON.stringify(source, null, 4);
  const expected = JSON.stringify(JSON.parse(pretty));
  await input.fill(pretty);
  await run.click();
  await expect(output).toHaveValue(expected);
  await expect(status).toContainText('Completed');
  expect(await outCount.textContent()).toBe(
    `${expected.length} chars · ${formatBytes(expected)}`,
  );

  await run.click();
  await expect(output).toHaveValue(expected);

  await page.locator('#copy').click();
  await expectClipboard(context, page, expected);

  const pending = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('json-minifier-export.json');
  expect(await readFile(await download.path(), 'utf8')).toBe(expected);

  const withComments = '{\n  // comment\n  "a": 1\n}';
  await input.fill(withComments);
  await run.click();
  await expect(status).toContainText('Error:');
  expect(await output.inputValue()).toBe('');

  await input.fill('{"a":1,}{"b":2}');
  await run.click();
  await expect(status).toContainText('Error:');
  expect(await output.inputValue()).toBe('');

  await input.fill('  ');
  await run.click();
  await expect(status).toContainText(
    'Error: Input is empty. Enter JSON to minify.',
  );

  await input.fill(pretty);
  await run.click();
  await expect(output).toHaveValue(expected);

  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');
  await page.locator('#reset').click();
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'json-minifier', browserName);
  expect(errors).toEqual([]);
});

function formatBytes(text) {
  const bytes = new TextEncoder().encode(text).length;
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, index)).toFixed(index === 0 ? 0 : 2)} ${units[index]}`;
}

test('json tree renders the original hierarchy with safe searchable nodes', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'json-tree',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const status = page.locator('#status');
  const preview = page.locator('#interactive-container');
  const run = page.locator('button.run[data-action="Inspect Tree"]');

  const source = {
    app: '安全 DevForge',
    config: { theme: 'dark', limits: { max: 50 } },
    items: ['one', null, 7],
    html: '<img src=x onerror="window.__jsonXss=1">',
    constructor: 'safe',
  };
  Object.defineProperty(source, '__proto__', {
    value: { polluted: true },
    enumerable: true,
    writable: true,
    configurable: true,
  });
  await input.fill(JSON.stringify(source));
  await run.click();
  await expect(output).toHaveValue(
    JSON.stringify(expectedTreeNode(null, source), null, 2),
  );
  await expect(preview).toBeVisible();
  await expect(preview.locator('.tree-type').first()).toHaveText('Object {6}');
  await expect(
    preview.locator('.tree-node[data-path="$.config.theme"] .tree-val'),
  ).toHaveText('"dark"');
  await expect(preview.locator('.tree-node')).toHaveCount(14);
  expect(await page.evaluate(() => Object.prototype.polluted)).toBeUndefined();
  expect(await page.evaluate(() => window.__jsonXss)).toBeUndefined();
  expect(await preview.locator('img').count()).toBe(0);

  await page.locator('#tree-search').fill('dark');
  await expect(
    preview.locator('.tree-node[data-path="$.config.theme"]'),
  ).toBeVisible();
  await expect(preview.locator('.tree-node[data-path="$.app"]')).toBeHidden();
  await page.locator('#tree-search').fill('');

  await page.locator('#tree-collapse-all').click();
  await expect(
    preview.locator('.tree-node[data-path="$.config"] > .tree-children'),
  ).toBeHidden();
  await page.locator('#tree-expand-all').click();
  await expect(
    preview.locator('.tree-node[data-path="$.config"] > .tree-children'),
  ).toBeVisible();

  await page.locator('.view-tab[data-view="raw"]').click();
  await expect(preview).toBeHidden();
  await expect(output).toBeVisible();
  await page.locator('.view-tab[data-view="tree"]').click();
  await expect(preview).toBeVisible();

  await page.locator('#copy').click();
  await expectClipboard(context, page, await output.inputValue());

  const pending = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('json-tree-export.json');
  expect(await readFile(await download.path(), 'utf8')).toBe(
    await output.inputValue(),
  );

  await input.fill('{"broken":true,}');
  await run.click();
  await expect(status).toContainText('Error:');
  expect(await output.inputValue()).toBe('');
  await expect(preview).toBeHidden();

  await input.fill('');
  await run.click();
  await expect(status).toContainText(
    'Error: Input is empty. Enter valid JSON.',
  );

  await input.fill(JSON.stringify(source));
  await run.click();
  await expect(output).toHaveValue(
    JSON.stringify(expectedTreeNode(null, source), null, 2),
  );

  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');
  await expect(preview).toBeHidden();
  await page.locator('#reset').click();
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'json-tree', browserName);
  expect(errors).toEqual([]);
});

test('json diff reports structural changes independent of key order', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'json-diff',
  );
  const input = page.locator('#input');
  const secondary = page.locator('#secondary-input');
  const output = page.locator('#output');
  const status = page.locator('#status');
  const run = page.locator('button.run[data-action="Compare JSON"]');

  const original = {
    app: 'DevForge',
    config: { theme: 'dark', retries: 2 },
    tags: ['alpha', 'beta'],
    note: '安全 "quoted" \\ backslash\nline',
  };
  const modified = {
    note: '安全 "changed" \\ backslash\nline',
    tags: ['alpha', 'gamma', 'beta'],
    config: { retries: 3, theme: 'dark', locale: 'en-US' },
    active: true,
    app: 'DevForge',
  };
  const expected = [
    '# JSON Diff Report',
    'Differences detected: 6 (3 added, 0 removed, 3 modified)',
    '',
    '~ [MODIFIED] config.retries: 2 -> 3',
    '+ [ADDED]    config.locale: "en-US"',
    '~ [MODIFIED] tags[1]: "beta" -> "gamma"',
    '+ [ADDED]    tags[2]: "beta"',
    `~ [MODIFIED] note: ${JSON.stringify(original.note)} -> ${JSON.stringify(modified.note)}`,
    '+ [ADDED]    active: true',
  ].join('\n');

  await input.fill(JSON.stringify(original, null, 2));
  await secondary.fill(JSON.stringify(modified, null, 2));
  await run.click();
  await expect(output).toHaveValue(expected);
  await expect(status).toContainText('Completed');

  await run.click();
  await expect(output).toHaveValue(expected);

  await page.locator('#copy').click();
  await expectClipboard(context, page, expected);

  const pending = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('json-diff-export.json');
  expect(await readFile(await download.path(), 'utf8')).toBe(expected);

  await secondary.fill('');
  await input.fill(JSON.stringify({ original: { a: 1 }, modified: { a: 2 } }));
  await run.click();
  await expect(output).toHaveValue(
    [
      '# JSON Diff Report',
      'Differences detected: 1 (0 added, 0 removed, 1 modified)',
      '',
      '~ [MODIFIED] a: 1 -> 2',
    ].join('\n'),
  );

  await input.fill('{}');
  await secondary.fill(
    '{"__proto__":{"polluted":true},"constructor":"safe","prototype":"ok"}',
  );
  await run.click();
  await expect(output).toHaveValue(/Differences detected: 3 \(3 added/);
  const unsafeReport = await output.inputValue();
  expect(unsafeReport).toContain('+ [ADDED]    __proto__: {"polluted":true}');
  expect(unsafeReport).toContain('+ [ADDED]    constructor: "safe"');
  expect(unsafeReport).toContain('+ [ADDED]    prototype: "ok"');
  expect(unsafeReport).not.toContain('~ [MODIFIED] constructor');
  expect(await page.evaluate(() => Object.prototype.polluted)).toBeUndefined();
  expect(await page.evaluate(() => typeof Object.prototype.constructor)).toBe(
    'function',
  );

  await input.fill('{"a":1}');
  await secondary.fill('{"a":2,}');
  await run.click();
  await expect(status).toContainText('Error:');
  expect(await output.inputValue()).toBe('');

  await input.fill('');
  await secondary.fill('{"a":1}');
  await run.click();
  await expect(status).toContainText('Error:');
  expect(await output.inputValue()).toBe('');

  await input.fill(JSON.stringify(original));
  await secondary.fill(JSON.stringify(modified));
  await run.click();
  await expect(output).toHaveValue(expected);

  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await secondary.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');
  await page.locator('#reset').click();
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'json-diff', browserName);
  expect(errors).toEqual([]);
});

test('jsonpath queries nested data safely with configurable expressions', async (t) => {
  const { page, context, errors } = await openWorkspace(t, session, 'jsonpath');
  const input = page.locator('#input');
  const output = page.locator('#output');
  const status = page.locator('#status');
  const path = page.locator('#opt-path');
  const run = page.locator('button.run[data-action="Evaluate Query"]');

  const document = {
    store: {
      book: [
        { title: 'The Pragmatic Programmer', author: 'Andy Hunt', price: 42 },
        {
          title: '安全 "Clean Code" \\ guide',
          author: 'Robert C. Martin',
          price: 38.5,
        },
      ],
    },
    安全: '值',
    constructor: 'safe',
  };
  Object.defineProperty(document, '__proto__', {
    value: { polluted: true },
    enumerable: true,
    writable: true,
    configurable: true,
  });
  const json = JSON.stringify(document);
  const report = (expression, matches) =>
    JSON.stringify(
      { path: expression, count: matches.length, matches },
      null,
      2,
    );

  await expect(path).toHaveValue('$.store.book[*].title');
  await input.fill(json);
  await run.click();
  await expect(output).toHaveValue(
    report('$.store.book[*].title', [
      'The Pragmatic Programmer',
      '安全 "Clean Code" \\ guide',
    ]),
  );
  await expect(status).toContainText('Completed');

  await path.fill('$.store.book[1].title');
  await run.click();
  await expect(output).toHaveValue(
    report('$.store.book[1].title', ['安全 "Clean Code" \\ guide']),
  );

  await path.fill('$..author');
  await run.click();
  await expect(output).toHaveValue(
    report('$..author', ['Andy Hunt', 'Robert C. Martin']),
  );

  await path.fill('$.安全');
  await run.click();
  await expect(output).toHaveValue(report('$.安全', ['值']));

  await path.fill('$.constructor');
  await run.click();
  await expect(output).toHaveValue(report('$.constructor', ['safe']));
  expect(await page.evaluate(() => typeof Object.prototype.constructor)).toBe(
    'function',
  );
  expect(await page.evaluate(() => Object.prototype.polluted)).toBeUndefined();
  expect(await page.evaluate(() => window.__jsonPathXss)).toBeUndefined();

  await path.fill('$..[?(1==1)]');
  await run.click();
  await expect(status).toContainText(
    'Error: JSONPath Error: Eval [?(expr)] prevented',
  );
  expect(await output.inputValue()).toBe('');

  await path.fill('$.store');
  await input.fill('{"broken":1,}');
  await run.click();
  await expect(status).toContainText('Error:');
  expect(await output.inputValue()).toBe('');

  await input.fill('');
  await run.click();
  await expect(status).toContainText(
    'Error: Input is empty. Enter JSON to query.',
  );

  await input.fill(json);
  await path.fill('$.store.book[0].price');
  await run.click();
  await expect(output).toHaveValue(report('$.store.book[0].price', [42]));

  await page.locator('#copy').click();
  await expectClipboard(context, page, await output.inputValue());

  const pending = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('jsonpath-export.json');
  expect(await readFile(await download.path(), 'utf8')).toBe(
    await output.inputValue(),
  );

  await path.fill('$.store');
  await expect(output).toHaveValue('');
  await expect(status).toContainText('Options changed. Run the tool again.');

  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');
  await page.locator('#reset').click();
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'jsonpath', browserName);
  expect(errors).toEqual([]);
});

test('json schema validates draft-07 and 2020-12 documents locally', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'json-schema',
  );
  const input = page.locator('#input');
  const secondary = page.locator('#secondary-input');
  const output = page.locator('#output');
  const status = page.locator('#status');
  const run = page.locator('button.run[data-action="Validate Schema"]');

  const origin = new URL(page.url()).origin;
  const externalRequests = [];
  page.on('request', (request) => {
    const url = request.url();
    if (/^https?:/.test(url) && !url.startsWith(origin)) {
      externalRequests.push(url);
    }
  });

  const response = await page.request.get(page.url());
  const csp = response.headers()['content-security-policy'] || '';
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("worker-src 'self' blob:");
  expect(csp).not.toContain('unsafe-eval');
  expect(csp).not.toContain('wasm-unsafe-eval');
  expect(await status.getAttribute('role')).toBe('status');

  const runReport = async (dataText, schemaText) => {
    await input.fill(dataText);
    await secondary.fill(schemaText);
    await run.click();
    await expect(status).toContainText(/Completed|Error/);
    const text = await output.inputValue();
    return text ? JSON.parse(text) : null;
  };

  const schema07 = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    properties: {
      id: { type: 'integer', minimum: 1 },
      username: { type: 'string', minLength: 3 },
      roles: { type: 'array', items: { type: 'string' } },
    },
    required: ['id', 'username'],
  };
  const data07 = {
    id: 101,
    username: 'devforge_user',
    roles: ['admin', 'developer'],
  };
  const valid07Report = JSON.stringify(
    {
      state: 'VALID',
      valid: true,
      status: 'Document is valid against schema.',
      draft: 'JSON Schema Draft-07 (default)',
    },
    null,
    2,
  );
  const schema07Text = JSON.stringify(schema07, null, 2);

  await input.fill(JSON.stringify(data07, null, 2));
  await secondary.fill(schema07Text);
  await run.click();
  await expect(output).toHaveValue(valid07Report);
  await expect(status).toContainText('Completed: VALID');

  await run.click();
  await expect(output).toHaveValue(valid07Report);

  await page.locator('#copy').click();
  await expectClipboard(context, page, valid07Report);

  const pending = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('json-schema-export.json');
  expect(await readFile(await download.path(), 'utf8')).toBe(valid07Report);

  const schema2020 = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'array',
    prefixItems: [{ type: 'string' }],
    minItems: 1,
  };
  const report2020 = await runReport(
    JSON.stringify(['安全 "quoted" \\ value']),
    JSON.stringify(schema2020),
  );
  expect(report2020).toEqual({
    state: 'VALID',
    valid: true,
    status: 'Document is valid against schema.',
    draft: 'JSON Schema Draft 2020-12',
  });

  const invalidReport = await runReport(
    JSON.stringify({ id: 'oops', username: 'ab' }),
    schema07Text,
  );
  expect(invalidReport.state).toBe('INVALID');
  expect(invalidReport.valid).toBe(false);
  expect(invalidReport.draft).toBe('JSON Schema Draft-07 (default)');
  expect(invalidReport.errorCount).toBe(2);
  expect(invalidReport.errors).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        instancePath: '/id',
        keyword: 'type',
        params: { type: 'integer' },
      }),
      expect.objectContaining({
        instancePath: '/username',
        keyword: 'minLength',
        params: { limit: 3 },
      }),
    ]),
  );
  await expect(status).toContainText('Completed: INVALID');

  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('"id": 101');
  expect(await secondary.inputValue()).toContain('"$schema"');
  await run.click();
  await expect(output).toHaveValue(valid07Report);

  const unsafeSchema = JSON.stringify({
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    properties: {
      constructor: { type: 'string' },
      prototype: { type: 'string' },
      __proto__: {
        type: 'object',
        properties: { polluted: { type: 'boolean' } },
      },
    },
    required: ['constructor', '__proto__'],
  });
  const unsafeData =
    '{"constructor":"safe","prototype":"ok","__proto__":{"polluted":false}}';
  const unsafeReport = await runReport(unsafeData, unsafeSchema);
  expect(unsafeReport.state).toBe('VALID');
  expect(unsafeReport.valid).toBe(true);
  expect(await page.evaluate(() => typeof Object.prototype.constructor)).toBe(
    'function',
  );
  expect(await page.evaluate(() => Object.prototype.polluted)).toBeUndefined();

  const localRefReport = await runReport(
    '7',
    JSON.stringify({
      definitions: { positive: { type: 'integer', minimum: 1 } },
      $ref: '#/definitions/positive',
    }),
  );
  expect(localRefReport.state).toBe('VALID');
  expect(localRefReport.valid).toBe(true);

  const trueSchemaReport = await runReport('42', 'true');
  expect(trueSchemaReport.state).toBe('VALID');
  expect(trueSchemaReport.valid).toBe(true);

  const decimalReport = await runReport(
    '0.3',
    JSON.stringify({ type: 'number', multipleOf: 0.1 }),
  );
  expect(decimalReport.state).toBe('VALID');
  expect(decimalReport.valid).toBe(true);

  const failClosedCases = [
    [
      'additionalProperties false with extra property',
      {
        type: 'object',
        properties: { name: { type: 'string' } },
        additionalProperties: false,
      },
      { name: 'DevForge', unexpected: true },
      'INVALID',
    ],
    [
      'patternProperties mismatch',
      { type: 'object', patternProperties: { '^count_': { type: 'integer' } } },
      { count_items: 'wrong' },
      'INVALID',
    ],
    [
      'conditional violation',
      {
        if: { properties: { enabled: { const: true } }, required: ['enabled'] },
        then: { required: ['value'] },
      },
      { enabled: true },
      'INVALID',
    ],
    [
      'allOf violation',
      { allOf: [{ type: 'string' }, { minLength: 3 }] },
      'ab',
      'INVALID',
    ],
    ['not violation', { not: { type: 'string' } }, 'text', 'INVALID'],
    [
      'contains failure',
      { type: 'array', contains: { type: 'integer' } },
      ['a', 'b'],
      'INVALID',
    ],
    [
      'draft-07 tuple items violation',
      {
        $schema: 'http://json-schema.org/draft-07/schema#',
        items: [{ type: 'string' }, { type: 'integer' }],
      },
      ['ok', 'wrong'],
      'INVALID',
    ],
    [
      'draft-2020-12 prefixItems violation',
      {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        prefixItems: [{ type: 'string' }],
      },
      [1],
      'INVALID',
    ],
    [
      'malformed minLength',
      { type: 'string', minLength: '5' },
      'abcdef',
      'INVALID SCHEMA',
    ],
    ['false boolean schema', false, 42, 'INVALID'],
    [
      'local $ref type violation',
      {
        definitions: { count: { type: 'integer' } },
        $ref: '#/definitions/count',
      },
      'wrong',
      'INVALID',
    ],
    [
      'reference cycle is interrupted',
      {
        definitions: {
          a: { $ref: '#/definitions/b' },
          b: { $ref: '#/definitions/a' },
        },
        $ref: '#/definitions/a',
      },
      {},
      'EXECUTION ERROR',
    ],
    [
      'fictional remote $ref',
      {
        $schema: 'http://json-schema.org/draft-07/schema#',
        $ref: 'https://example.invalid/remote.json',
      },
      { a: 1 },
      'UNSUPPORTED SCHEMA',
    ],
    [
      'unsupported dialect',
      {
        $schema: 'https://json-schema.org/draft/2019-09/schema',
        type: 'number',
      },
      1,
      'UNSUPPORTED SCHEMA',
    ],
    [
      'format keyword is never ignored',
      { type: 'string', format: 'email' },
      'not-an-email',
      'UNSUPPORTED SCHEMA',
    ],
    [
      'unknown keyword is never ignored',
      { type: 'string', fictionalKeyword: true },
      'text',
      'UNSUPPORTED SCHEMA',
    ],
    [
      'Unicode length uses code points',
      { type: 'string', minLength: 2 },
      '😀',
      'INVALID',
    ],
    [
      'decimal multipleOf is exact',
      { type: 'number', multipleOf: 0.1 },
      0.35,
      'INVALID',
    ],
  ];

  for (const [name, schema, data, expectedState] of failClosedCases) {
    const report = await runReport(
      JSON.stringify(data),
      JSON.stringify(schema),
    );
    expect(report, name).not.toBeNull();
    expect(report.state, name).toBe(expectedState);
    expect(report.valid, name).toBe(false);
    await expect(status).toContainText(`Completed: ${expectedState}`);
  }
  expect(externalRequests).toEqual([]);

  const resourceReport = await runReport(
    JSON.stringify(Array.from({ length: 2001 }, () => 1)),
    JSON.stringify({ type: 'array', uniqueItems: true }),
  );
  expect(resourceReport.state).toBe('EXECUTION ERROR');
  expect(resourceReport.valid).toBe(false);
  await expect(status).toContainText('Completed: EXECUTION ERROR');

  const recoveredReport = await runReport(JSON.stringify(data07), schema07Text);
  expect(recoveredReport.state).toBe('VALID');
  await expect(output).toHaveValue(valid07Report);

  await context.setOffline(true);
  try {
    const offlineReport = await runReport(JSON.stringify(data07), schema07Text);
    expect(offlineReport.state).toBe('VALID');
    await expect(output).toHaveValue(valid07Report);
  } finally {
    await context.setOffline(false);
  }

  const malformedSchema = await runReport('{"id":1}', '{"type":');
  expect(malformedSchema.state).toBe('INVALID SCHEMA');
  await expect(status).toContainText('Completed: INVALID SCHEMA');

  await input.fill('{"id":1,}');
  await secondary.fill(schema07Text);
  await run.click();
  await expect(status).toContainText('Error:');
  expect(await output.inputValue()).toBe('');

  await input.fill(JSON.stringify(data07));
  await secondary.fill(schema07Text);
  await run.click();
  await expect(output).toHaveValue(valid07Report);

  expect(externalRequests).toEqual([]);
  const stored = await page.evaluate(() =>
    JSON.stringify(Object.entries(localStorage)),
  );
  expect(stored).not.toContain('devforge_user');
  expect(stored).not.toContain('polluted');

  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await secondary.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');
  await page.locator('#reset').click();
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'json-schema', browserName);

  const assertVisibleFocus = async (width) => {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('Tab');
    const focus = await page.evaluate(() => {
      const element = document.activeElement;
      const style = element ? getComputedStyle(element) : null;
      return {
        tag: element?.tagName,
        outlineStyle: style?.outlineStyle,
        outlineWidth: style?.outlineWidth,
      };
    });
    expect(focus.tag, `focused element at ${width}px`).not.toBe('BODY');
    expect(focus.outlineStyle, `focus outline at ${width}px`).not.toBe('none');
    expect(focus.outlineWidth, `focus outline at ${width}px`).not.toBe('0px');
  };

  for (const width of [375, 1440]) await assertVisibleFocus(width);
  await page.getByRole('button', { name: 'Switch theme' }).click();
  for (const width of [375, 1440]) await assertVisibleFocus(width);

  expect(errors).toEqual([]);
});

test('json to ts generates safe interfaces with nested and optional types', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'json-to-ts',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const status = page.locator('#status');
  const rootName = page.locator('#opt-rootName');
  const run = page.locator('button.run[data-action="Generate Types"]');

  const sample = {
    id: 42,
    title: '安全 "DevForge" \\ path',
    'release-date': '2026-11-25',
    author: { name: 'DevForge Team', verified: true },
    tags: ['typescript', 'json'],
    downloads: null,
    constructor: 'safe',
  };
  Object.defineProperty(sample, '__proto__', {
    value: { polluted: true },
    enumerable: true,
    writable: true,
    configurable: true,
  });

  const expectedDefault =
    [
      '/**',
      ' * Generated by DevForge JSON to TypeScript Generator',
      ' * Types are inferred from supplied sample data.',
      ' */',
      '',
      'export interface Author {',
      '  name: string;',
      '  verified: boolean;',
      '}',
      '',
      'export interface Proto_ {',
      '  polluted: boolean;',
      '}',
      '',
      'export interface RootObject {',
      '  id: number;',
      '  title: string;',
      '  "release-date": string;',
      '  author: Author;',
      '  tags: string[];',
      '  downloads: null;',
      '  constructor: string;',
      '  __proto__: Proto_;',
      '}',
    ].join('\n') + '\n';

  await expect(rootName).toHaveValue('RootObject');
  await input.fill(JSON.stringify(sample, null, 2));
  await run.click();
  await expect(output).toHaveValue(expectedDefault);
  await expect(status).toContainText('Completed');
  expect(await page.evaluate(() => typeof Object.prototype.constructor)).toBe(
    'function',
  );
  expect(await page.evaluate(() => Object.prototype.polluted)).toBeUndefined();

  await run.click();
  await expect(output).toHaveValue(expectedDefault);

  await page.locator('#copy').click();
  await expectClipboard(context, page, expectedDefault);

  const pending = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('json-to-ts-export.ts');
  expect(await readFile(await download.path(), 'utf8')).toBe(expectedDefault);

  await rootName.fill('AppConfig');
  await expect(output).toHaveValue('');
  await expect(status).toContainText('Options changed. Run the tool again.');
  await run.click();
  await expect(output).toHaveValue(
    expectedDefault.replace(
      'export interface RootObject',
      'export interface AppConfig',
    ),
  );

  await input.fill(JSON.stringify([{ id: 1, title: 'a' }, { id: 2 }]));
  await rootName.fill('ReleaseList');
  await run.click();
  await expect(output).toHaveValue(
    [
      '/**',
      ' * Generated by DevForge JSON to TypeScript Generator',
      ' * Types are inferred from supplied sample data.',
      ' */',
      '',
      'export interface ReleaseList {',
      '  id: number;',
      '  title?: string;',
      '}',
    ].join('\n') + '\n',
  );

  await input.fill('7');
  await rootName.fill('RootObject');
  await run.click();
  await expect(output).toHaveValue(
    '// Primitive root value: number\nexport type RootObject = number;\n',
  );

  await input.fill('{"broken":1,}');
  await run.click();
  await expect(status).toContainText('Error:');
  expect(await output.inputValue()).toBe('');

  await input.fill('   ');
  await run.click();
  await expect(status).toContainText(
    'Error: Input is empty. Enter JSON to generate TypeScript interfaces.',
  );

  await input.fill(JSON.stringify(sample));
  await run.click();
  await expect(output).toHaveValue(expectedDefault);

  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');
  await page.locator('#reset').click();
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'json-to-ts', browserName);
  expect(errors).toEqual([]);
});
