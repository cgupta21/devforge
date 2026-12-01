/**
 * CSV and YAML Workspace Browser Tests
 *
 * Each test drives the built application in a real browser and compares the
 * visible output with hand-written expectations derived from RFC 4180 CSV
 * quoting, YAML 1.2 core-schema behavior, and fixed non-secret fixtures.
 * No CSV or YAML engine is imported.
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
    await control.selectOption(String(value));
  }
}

async function showEditor(page) {
  const rawTab = page.locator('.view-tab[data-view="raw"]');
  if ((await rawTab.count()) > 0) await rawTab.click();
  await expect(page.locator('#input')).toBeVisible();
}

async function runTool(page, action, input, options = {}) {
  await showEditor(page);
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
  await showEditor(page);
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
  await showEditor(page);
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
    await expect(page.locator(`#opt-${optionId}`)).toHaveValue(String(value));
  }
  await expect(page.locator('#output')).toHaveValue('');

  expect(await runTool(page, action, input, options)).toBe(expected);
  expect(await runTool(page, action, input, options)).toBe(expected);
  await verifyWorkspaceLayouts(page, id, browserName);
}

test('CSV Viewer renders RFC 4180-style tables with delimiter, search, formula-safe cells and raw export', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'csv-viewer',
  );
  const requests = watchRequests(page);

  await expect(page.locator('#opt-delimiter')).toHaveValue('Auto');
  await expect(
    page.locator('button.run[data-action="View Table"]'),
  ).toHaveCount(1);

  const tableInput = [
    'ID,Name,Note,Price',
    '007,"Zoë ""Z""","line one\nline two",12.50',
    '008,東京 🚀,,0009',
    '',
  ].join('\n');
  const expectedTable = {
    totalRows: 2,
    columns: ['ID', 'Name', 'Note', 'Price'],
    preview: [
      {
        ID: '007',
        Name: 'Zoë "Z"',
        Note: 'line one\nline two',
        Price: '12.50',
      },
      { ID: '008', Name: '東京 🚀', Note: '', Price: '0009' },
    ],
  };
  const expectedTableOutput = JSON.stringify(expectedTable, null, 2);
  expect(
    await runTool(page, 'View Table', tableInput, { delimiter: 'Auto' }),
  ).toBe(expectedTableOutput);

  await expect(page.locator('#interactive-container')).toBeVisible();
  expect(await page.locator('#dt-head th').allTextContents()).toEqual([
    'ID',
    'Name',
    'Note',
    'Price',
  ]);
  expect(await page.locator('#dt-body tr')).toHaveCount(2);
  await expect(page.locator('#dt-count')).toHaveText('2 of 2 rows');
  await expect(page.locator('#dt-column-count')).toHaveText('4 columns');
  expect(
    await page.locator('#dt-body tr:first-child td').allTextContents(),
  ).toEqual(['007', 'Zoë "Z"', 'line one\nline two', '12.50']);

  // Original sorting and searching behavior remains reachable.
  await page.locator('#dt-head th').first().click();
  expect(
    (await page.locator('#dt-body tr:first-child td').allTextContents())[0],
  ).toBe('007');
  await page.locator('#dt-head th').first().click();
  expect(
    (await page.locator('#dt-body tr:first-child td').allTextContents())[0],
  ).toBe('008');
  await page.locator('#dt-search').fill('東京');
  await expect(page.locator('#dt-count')).toHaveText('1 of 2 rows');
  expect(await page.locator('#dt-body tr')).toHaveCount(1);
  await page.locator('#dt-search').fill('');

  const semicolonInput =
    'Name;Qty;Note\nAnvil;5;"a;b"\nHammer;10;"say ""hi"""\n';
  const expectedSemicolon = JSON.stringify(
    {
      totalRows: 2,
      columns: ['Name', 'Qty', 'Note'],
      preview: [
        { Name: 'Anvil', Qty: '5', Note: 'a;b' },
        { Name: 'Hammer', Qty: '10', Note: 'say "hi"' },
      ],
    },
    null,
    2,
  );
  expect(
    await runTool(page, 'View Table', semicolonInput, { delimiter: ';' }),
  ).toBe(expectedSemicolon);
  expect(await page.locator('#dt-head th').allTextContents()).toEqual([
    'Name',
    'Qty',
    'Note',
  ]);

  // File import with CRLF line endings and the Tab delimiter reaches the engine.
  await showEditor(page);
  await page.locator('#file').setInputFiles({
    name: 'data.tsv',
    mimeType: 'text/tab-separated-values',
    buffer: Buffer.from('Name\tQty\r\nAnvil\t5\r\nHammer\t10\r\n'),
  });
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  const importedTable = await page.locator('#input').inputValue();
  const expectedTab = JSON.stringify(
    {
      totalRows: 2,
      columns: ['Name', 'Qty'],
      preview: [
        { Name: 'Anvil', Qty: '5' },
        { Name: 'Hammer', Qty: '10' },
      ],
    },
    null,
    2,
  );
  expect(
    await runTool(page, 'View Table', importedTable, { delimiter: 'Tab' }),
  ).toBe(expectedTab);
  expect(await page.locator('#dt-head th').allTextContents()).toEqual([
    'Name',
    'Qty',
  ]);

  const duplicateInput = 'id,id,name\n1,2,first\n';
  const expectedDuplicate = JSON.stringify(
    {
      totalRows: 1,
      columns: ['id', 'id_1', 'name'],
      preview: [{ id: '1', id_1: '2', name: 'first' }],
    },
    null,
    2,
  );
  expect(
    await runTool(page, 'View Table', duplicateInput, { delimiter: 'Auto' }),
  ).toBe(expectedDuplicate);
  expect(await page.locator('#dt-head th').allTextContents()).toEqual([
    'id',
    'id_1',
    'name',
  ]);

  // A UTF-8 BOM is stripped before parsing; pipe delimiters and trailing
  // empty cells are preserved without splitting rows on characters.
  const bomPipeInput = '\uFEFFCode|Label|Note\r\n007|Zoë|\r\n';
  const expectedBomPipe = JSON.stringify(
    {
      totalRows: 1,
      columns: ['Code', 'Label', 'Note'],
      preview: [{ Code: '007', Label: 'Zoë', Note: '' }],
    },
    null,
    2,
  );
  expect(
    await runTool(page, 'View Table', bomPipeInput, { delimiter: '|' }),
  ).toBe(expectedBomPipe);
  expect(await page.locator('#dt-head th').allTextContents()).toEqual([
    'Code',
    'Label',
    'Note',
  ]);
  expect(
    await page.locator('#dt-body tr:first-child td').allTextContents(),
  ).toEqual(['007', 'Zoë', '']);

  // Spreadsheet triggers stay inert in the DOM. The filtered export is raw,
  // not spreadsheet-sanitized, and that behavior is asserted explicitly.
  const formulaInput = [
    'value',
    '=1+1',
    '+SUM(A1)',
    '@CMD',
    '-2+2',
    '\t=tabcmd',
    '<img src=x onerror=alert(1)>',
    '',
  ].join('\n');
  const expectedFormula = JSON.stringify(
    {
      totalRows: 6,
      columns: ['value'],
      preview: [
        { value: '=1+1' },
        { value: '+SUM(A1)' },
        { value: '@CMD' },
        { value: '-2+2' },
        { value: '\t=tabcmd' },
        { value: '<img src=x onerror=alert(1)>' },
      ],
    },
    null,
    2,
  );
  expect(
    await runTool(page, 'View Table', formulaInput, { delimiter: ',' }),
  ).toBe(expectedFormula);
  expect(await page.locator('#dt-body tr')).toHaveCount(6);
  expect(await page.locator('#dt-body img')).toHaveCount(0);
  expect(await page.locator('#dt-body script')).toHaveCount(0);
  expect(await page.locator('#dt-body tr:first-child td').textContent()).toBe(
    '=1+1',
  );
  expect(await page.locator('#dt-body tr:last-child td').textContent()).toBe(
    '<img src=x onerror=alert(1)>',
  );

  const exportPending = page.waitForEvent('download');
  await page.locator('#dt-export').click();
  const exportDownload = await exportPending;
  expect(exportDownload.suggestedFilename()).toBe('devforge-filtered.csv');
  const exported = await readFile(await exportDownload.path(), 'utf8');
  expect(exported).toContain('=1+1');
  expect(exported).toContain('<img src=x onerror=alert(1)>');

  await expectFailure(page, 'View Table', 'a,b\n1,2,3\n', {
    delimiter: 'Auto',
  });
  await expectFailure(page, 'View Table', 'a,b\n"unterminated,2\n', {
    delimiter: 'Auto',
  });
  await expectFailure(page, 'View Table', '   ', { delimiter: 'Auto' });

  // The Example control must populate the editor and reach the engine.
  await showEditor(page);
  await page.locator('#example').click();
  expect(await page.locator('#input').inputValue()).toContain(
    'Product,Price,Quantity',
  );
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  const exampleInput = 'Product,Price,Quantity\nAnvil,120,5\nHammer,45,10';
  const expectedExample = JSON.stringify(
    {
      totalRows: 2,
      columns: ['Product', 'Price', 'Quantity'],
      preview: [
        { Product: 'Anvil', Price: '120', Quantity: '5' },
        { Product: 'Hammer', Price: '45', Quantity: '10' },
      ],
    },
    null,
    2,
  );
  expect(
    await runTool(page, 'View Table', exampleInput, { delimiter: 'Auto' }),
  ).toBe(expectedExample);

  expect(
    await runTool(page, 'View Table', tableInput, { delimiter: 'Auto' }),
  ).toBe(expectedTableOutput);
  await showEditor(page);
  await expectClipboard(context, page, expectedTableOutput);
  await expectDownload(page, 'csv-viewer-export.json', expectedTableOutput);
  await verifyCommonWorkspace(page, 'csv-viewer', {
    action: 'View Table',
    input: tableInput,
    options: { delimiter: 'Auto' },
    defaults: { delimiter: 'Auto' },
    alternateOptions: { delimiter: ';' },
    expected: expectedTableOutput,
    filename: 'csv-viewer-export.json',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('YAML Formatter preserves comments with real indentation and validates safely', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'yaml-formatter',
  );
  const requests = watchRequests(page);

  await expect(page.locator('#opt-indent')).toHaveValue('2');
  await expect(page.locator('button.run')).toHaveCount(2);
  await expect(
    page.locator('button.run[data-action="Format YAML"]'),
  ).toHaveCount(1);
  await expect(
    page.locator('button.run[data-action="Validate YAML"]'),
  ).toHaveCount(1);

  const formatInput = [
    '# DevForge config',
    'app: devforge',
    'port: 3000',
    'enabled: true',
    'missing: null',
    'code: "007"',
    'message: "héllo 🚀"',
    'quoted: "line\\nbreak"',
    'literal: |',
    '  alpha',
    '  beta',
    'folded: >',
    '  one',
    '  two',
    'features:',
    '  - json',
    '  - yaml',
    'nested:',
    '  key: value',
    'defaults: &defaults',
    '  retries: 2',
    'service:',
    '  <<: *defaults',
    '  retries: 4',
    '',
  ].join('\n');
  const expectedFormat2 = `# DevForge config
app: devforge
port: 3000
enabled: true
missing: null
code: "007"
message: "héllo 🚀"
quoted: "line\\nbreak"
literal: |
  alpha
  beta
folded: >
  one two
features:
  - json
  - yaml
nested:
  key: value
defaults: &defaults
  retries: 2
service:
  <<: *defaults
  retries: 4
`;
  const expectedFormat4 = `# DevForge config
app: devforge
port: 3000
enabled: true
missing: null
code: "007"
message: "héllo 🚀"
quoted: "line\\nbreak"
literal: |
    alpha
    beta
folded: >
    one two
features:
    - json
    - yaml
nested:
    key: value
defaults: &defaults
    retries: 2
service:
    <<: *defaults
    retries: 4
`;

  // Merge keys are rejected explicitly because core YAML parsing does not apply
  // YAML 1.1 merge semantics and preserving "<<" literally would misrepresent data.
  await expectFailure(page, 'Format YAML', formatInput, { indent: '2' });
  await expectFailure(page, 'Validate YAML', formatInput, { indent: '2' });
  const supportedFormatInput = [
    '# DevForge config',
    'app: devforge',
    'port: 3000',
    'enabled: true',
    '',
    '# Database settings',
    'database:',
    '  host: localhost',
    '  port: 5432',
    '',
    '# Feature flags',
    'features: [ tree, convert, format ]',
    '',
    'defaults: &defaults',
    '  timeout: 30',
    '  retries: 2',
    'service:',
    '  timeout: 30',
    '  retries: 4',
    '',
  ].join('\n');
  const supportedExpected2 = `# DevForge config
app: devforge
port: 3000
enabled: true

# Database settings
database:
  host: localhost
  port: 5432

# Feature flags
features: [ tree, convert, format ]

defaults: &defaults
  timeout: 30
  retries: 2
service:
  timeout: 30
  retries: 4
`;
  const supportedExpected4 = `# DevForge config
app: devforge
port: 3000
enabled: true

# Database settings
database:
    host: localhost
    port: 5432

# Feature flags
features: [ tree, convert, format ]

defaults: &defaults
    timeout: 30
    retries: 2
service:
    timeout: 30
    retries: 4
`;
  expect(
    await runTool(page, 'Format YAML', supportedFormatInput, { indent: '2' }),
  ).toBe(supportedExpected2);
  expect(
    await runTool(page, 'Format YAML', supportedFormatInput, { indent: '4' }),
  ).toBe(supportedExpected4);
  expect(
    await runTool(page, 'Validate YAML', supportedFormatInput, { indent: '2' }),
  ).toBe('Valid YAML document.');

  const unsafeNames = '__proto__: value\nconstructor: x\nprototype: y\n';
  expect(await runTool(page, 'Format YAML', unsafeNames, { indent: '2' })).toBe(
    unsafeNames,
  );

  const explicitTag = 'value: !custom text\n';
  await expectFailure(page, 'Format YAML', explicitTag, { indent: '2' });
  await expectFailure(page, 'Validate YAML', explicitTag, { indent: '2' });

  const emptyStructures = 'emptyMap: {}\nemptySeq: []\n';
  expect(
    await runTool(page, 'Format YAML', emptyStructures, { indent: '2' }),
  ).toBe(emptyStructures);
  expect(
    await runTool(page, 'Validate YAML', emptyStructures, { indent: '2' }),
  ).toBe('Valid YAML document.');

  // A bounded 101-alias document is serialized as aliases, never expanded.
  // Validation uses the same 100-alias safety bound and must reject expansion.
  const aliasInput =
    [
      'base: &b value',
      ...Array.from({ length: 101 }, (_, i) => `a${i + 1}: *b`),
    ].join('\n') + '\n';
  const aliasOutput = await runTool(page, 'Format YAML', aliasInput, {
    indent: '2',
  });
  expect(aliasOutput.match(/\*b/g) || []).toHaveLength(101);
  expect(aliasOutput).not.toContain('a1: value');
  expect(aliasOutput.length).toBeLessThan(10000);
  await expectFailure(page, 'Validate YAML', aliasInput, { indent: '2' });

  // File import, the example control and both output actions remain reachable.
  await page.locator('#file').setInputFiles({
    name: 'config.yaml',
    mimeType: 'text/yaml',
    buffer: Buffer.from('# imported\nx:\r\n  - 1\r\n  - 2\r\n'),
  });
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );
  const importedYaml = await page.locator('#input').inputValue();
  const expectedImported = '# imported\nx:\n  - 1\n  - 2\n';
  expect(
    await runTool(page, 'Format YAML', importedYaml, { indent: '2' }),
  ).toBe(expectedImported);

  await page.locator('#example').click();
  expect(await page.locator('#input').inputValue()).toContain(
    '# DevForge Configuration',
  );
  await expect(page.locator('#status')).toContainText(
    'Input changed. Run the tool again.',
  );

  await expectFailure(page, 'Format YAML', 'a: 1\na: 2\n', { indent: '2' });
  await expectFailure(page, 'Format YAML', 'a:\n  b: 1\n c: 2\n', {
    indent: '2',
  });
  await expectFailure(page, 'Validate YAML', '   ', { indent: '2' });

  expect(
    await runTool(page, 'Format YAML', supportedFormatInput, { indent: '2' }),
  ).toBe(supportedExpected2);
  await expectClipboard(context, page, supportedExpected2);
  await expectDownload(page, 'yaml-formatter-export.yaml', supportedExpected2);
  expect(
    await runTool(page, 'Validate YAML', supportedFormatInput, { indent: '2' }),
  ).toBe('Valid YAML document.');
  await expectDownload(
    page,
    'yaml-formatter-export.txt',
    'Valid YAML document.',
  );

  await verifyCommonWorkspace(page, 'yaml-formatter', {
    action: 'Format YAML',
    input: supportedFormatInput,
    options: { indent: '2' },
    defaults: { indent: '2' },
    alternateOptions: { indent: '4' },
    expected: supportedExpected2,
    filename: 'yaml-formatter-export.yaml',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});
