/**
 * Data Conversion Workspace Browser Tests
 *
 * Each test drives the built application in a real browser and compares the
 * visible output with hand-written expectations derived from CSV, YAML and XML
 * format rules, independent BigInt arithmetic, and fixed non-secret fixtures.
 * No Data Conversion engine is imported.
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
    const tag = await control.evaluate((element) => element.tagName);
    if (
      tag === 'INPUT' &&
      (await control.getAttribute('type')) === 'checkbox'
    ) {
      await control.setChecked(Boolean(value));
    } else if (tag === 'SELECT') {
      await control.selectOption(String(value));
    } else {
      await control.fill(String(value));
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
    expectSwap = false,
  },
) {
  await expect(page.locator('#reset')).toHaveCount(1);
  await expect(page.locator('#swap')).toHaveCount(expectSwap ? 1 : 0);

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

test('JSON to CSV preserves strings, Unicode, multiline values and delimiter options', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'json-to-csv',
  );
  const requests = watchRequests(page);

  // RFC 4180-style quoting: embedded delimiters, quotes and newlines are
  // quoted; embedded quotes are doubled. The browser textarea normalizes CRLF.
  const basicInput = JSON.stringify(
    [
      { id: '007', name: 'Zoë', active: true, note: null },
      {
        id: '008',
        name: 'Hangul 한글 🚀',
        active: false,
        note: 'line one\nline two',
      },
    ],
    null,
    2,
  );
  const basicExpected =
    'id,name,active,note\n007,Zoë,true,\n008,Hangul 한글 🚀,false,"line one\nline two"';
  expect(await runTool(page, 'Convert to CSV', basicInput)).toBe(basicExpected);

  const nestedInput = JSON.stringify([
    {
      id: '01',
      user: { name: 'Müller' },
      tags: ['alpha', 'beta'],
      meta: { note: 'a,b' },
    },
  ]);
  expect(await runTool(page, 'Convert to CSV', nestedInput)).toBe(
    'id,user.name,tags,meta.note\n01,Müller,"[""alpha"",""beta""]","a,b"',
  );
  // Without flattening, nested values are serialized as JSON instead of
  // silently becoming [object Object].
  expect(
    await runTool(page, 'Convert to CSV', nestedInput, { flatten: false }),
  ).toBe(
    'id,user,tags,meta\n01,"{""name"":""Müller""}","[""alpha"",""beta""]","{""note"":""a,b""}"',
  );

  expect(
    await runTool(page, 'Convert to CSV', '[{"id":"01","name":"Doe; Jane"}]', {
      delimiter: ';',
    }),
  ).toBe('id;name\n01;"Doe; Jane"');
  expect(
    await runTool(page, 'Convert to CSV', '[{"id":"01","name":"Doe"}]', {
      delimiter: 'Tab',
    }),
  ).toBe('id\tname\n01\tDoe');
  expect(
    await runTool(page, 'Convert to CSV', '[{"id":"01","name":"Doe"}]', {
      delimiter: '|',
    }),
  ).toBe('id|name\n01|Doe');
  await setOptions(page, { delimiter: ',', sanitize: true, flatten: true });

  const formulaInput = JSON.stringify([
    {
      formula: '=CMD()',
      plus: '+1',
      minus: '-2',
      expr: '-2+2',
      ws: ' -1',
      at: '@SUM',
      safe: 'Keep',
    },
  ]);
  expect(await runTool(page, 'Convert to CSV', formulaInput)).toBe(
    "formula,plus,minus,expr,ws,at,safe\n'=CMD(),+1,-2,'-2+2,\" -1\",'@SUM,Keep",
  );
  expect(
    await runTool(page, 'Convert to CSV', formulaInput, { sanitize: false }),
  ).toBe(
    'formula,plus,minus,expr,ws,at,safe\n=CMD(),+1,-2,-2+2," -1",@SUM,Keep',
  );

  expect(
    await runTool(page, 'Convert to CSV', '{"id":"09","name":"Zoë"}'),
  ).toBe('id,name\n09,Zoë');
  await expectFailure(page, 'Convert to CSV', '{not json');
  await expectFailure(page, 'Convert to CSV', '""');
  await expectFailure(page, 'Convert to CSV', '');
  await setOptions(page, { delimiter: ',', sanitize: true, flatten: true });

  expect(await runTool(page, 'Convert to CSV', basicInput)).toBe(basicExpected);
  await expectClipboard(context, page, basicExpected);
  await expectDownload(page, 'json-to-csv-export.csv', basicExpected);
  await verifyCommonWorkspace(page, 'json-to-csv', {
    action: 'Convert to CSV',
    input: basicInput,
    defaults: { delimiter: ',', sanitize: true, flatten: true },
    alternateOptions: { delimiter: ';' },
    expected: basicExpected,
    filename: 'json-to-csv-export.csv',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('CSV to JSON preserves strings and parses quoted, multiline and typed fields', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'csv-to-json',
  );
  const requests = watchRequests(page);

  // BOM removal, RFC 4180 quoted commas, doubled quotes, embedded LF, CRLF
  // rows and a trailing empty cell all have hand-written expected values.
  const basicInput =
    '\uFEFFid,name,note\r\n007,"Gupta, A.","line one\nline two"\r\n008,"O""Neil, P.",';
  const finalParsed = `[
  {
    "id": "007",
    "name": "Gupta, A.",
    "note": "line one\\nline two"
  },
  {
    "id": "008",
    "name": "O\\"Neil, P.",
    "note": ""
  }
]`;
  expect(await runTool(page, 'Convert to JSON', basicInput)).toBe(finalParsed);

  expect(
    await runTool(page, 'Convert to JSON', 'id;name\n01;Zoë 🚀', {
      delimiter: ';',
    }),
  ).toBe(`[
  {
    "id": "01",
    "name": "Zoë 🚀"
  }
]`);
  expect(
    await runTool(page, 'Convert to JSON', 'id\tname\n01\tDoe', {
      delimiter: 'Tab',
    }),
  ).toBe(`[
  {
    "id": "01",
    "name": "Doe"
  }
]`);
  expect(
    await runTool(page, 'Convert to JSON', 'id|name\n01|Doe', {
      delimiter: '|',
    }),
  ).toBe(`[
  {
    "id": "01",
    "name": "Doe"
  }
]`);
  await setOptions(page, {
    dynamicTyping: false,
    header: true,
    delimiter: 'Auto',
  });

  expect(
    await runTool(page, 'Convert to JSON', '01,Zoë\n02,Doe', {
      header: false,
    }),
  ).toBe(`[
  [
    "01",
    "Zoë"
  ],
  [
    "02",
    "Doe"
  ]
]`);
  await setOptions(page, {
    dynamicTyping: false,
    header: true,
    delimiter: 'Auto',
  });

  // Type inference is opt-in; the default keeps the leading zeros intact.
  const defaultsParsed = JSON.parse(
    await runTool(page, 'Convert to JSON', 'id,code\n007,alpha'),
  );
  expect(defaultsParsed[0].id).toBe('007');
  expect(
    await runTool(
      page,
      'Convert to JSON',
      'id,code,active\n1,007,true\n2,008,false',
      { dynamicTyping: true },
    ),
  ).toBe(`[
  {
    "id": 1,
    "code": 7,
    "active": true
  },
  {
    "id": 2,
    "code": 8,
    "active": false
  }
]`);
  await setOptions(page, {
    dynamicTyping: false,
    header: true,
    delimiter: 'Auto',
  });

  expect(await runTool(page, 'Convert to JSON', 'name,name\nAlice,Bob')).toBe(`[
  {
    "name": "Alice",
    "name_1": "Bob"
  }
]`);

  await expectFailure(page, 'Convert to JSON', '');
  await expectFailure(page, 'Convert to JSON', 'id,name\n1,"unterminated');
  await expectFailure(
    page,
    'Convert to JSON',
    'id,name\n01,Doe\n02,Extra,Third',
  );
  await setOptions(page, {
    dynamicTyping: false,
    header: true,
    delimiter: 'Auto',
  });

  expect(await runTool(page, 'Convert to JSON', basicInput)).toBe(finalParsed);
  await expect(page.locator('.net-summary-table th')).toHaveCount(4);
  await expect(page.locator('.net-summary-table tbody tr')).toHaveCount(2);
  await expect(
    page.locator('.net-summary-table tbody tr').first(),
  ).toContainText('007');
  await expectClipboard(context, page, finalParsed);
  await expectDownload(page, 'csv-to-json-export.json', finalParsed);
  await verifyCommonWorkspace(page, 'csv-to-json', {
    action: 'Convert to JSON',
    input: basicInput,
    defaults: { dynamicTyping: false, header: true, delimiter: 'Auto' },
    alternateOptions: { delimiter: ';' },
    expected: finalParsed,
    filename: 'csv-to-json-export.json',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('JSON to YAML preserves types, Unicode, escaping and indentation', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'json-to-yaml',
  );
  const requests = watchRequests(page);

  const finalInput = JSON.stringify({
    version: '2.0',
    server: { host: 'localhost', port: 8080, enabled: true },
    labels: ['dev', 'local'],
    empty: null,
    title: 'Zoë 🚀',
  });
  const finalExpected =
    'version: "2.0"\nserver:\n  host: localhost\n  port: 8080\n  enabled: true\nlabels:\n  - dev\n  - local\nempty: null\ntitle: Zoë 🚀\n';
  expect(
    await runTool(page, 'Convert to YAML', finalInput, { indent: '2' }),
  ).toBe(finalExpected);

  const nestedInput = JSON.stringify({
    server: { host: 'localhost', ports: [8080, 8081], tls: false },
    labels: ['dev', 'local'],
  });
  expect(
    await runTool(page, 'Convert to YAML', nestedInput, { indent: '4' }),
  ).toBe(
    'server:\n    host: localhost\n    ports:\n        - 8080\n        - 8081\n    tls: false\nlabels:\n    - dev\n    - local\n',
  );

  const escapingInput = JSON.stringify({
    quoted: 'a: b # comment',
    multiline: 'line one\nline two',
    unicode: 'Zoë 🚀 日本語',
    big: '9007199254740995',
    emptyObject: {},
    emptyArray: [],
    truthy: true,
    nothing: null,
    number: 12.5,
  });
  expect(
    await runTool(page, 'Convert to YAML', escapingInput, { indent: '2' }),
  ).toBe(
    'quoted: "a: b # comment"\nmultiline: |-\n  line one\n  line two\nunicode: Zoë 🚀 日本語\nbig: "9007199254740995"\nemptyObject: {}\nemptyArray: []\ntruthy: true\nnothing: null\nnumber: 12.5\n',
  );

  // JSON.parse applies last-key-wins before YAML serialization.
  expect(
    await runTool(page, 'Convert to YAML', '{"name":"first","name":"last"}', {
      indent: '2',
    }),
  ).toBe('name: last\n');
  expect(
    await runTool(page, 'Convert to YAML', '[1,"Zoë",null]', {
      indent: '2',
    }),
  ).toBe('- 1\n- Zoë\n- null\n');
  expect(
    await runTool(page, 'Convert to YAML', '"plain"', { indent: '2' }),
  ).toBe('plain\n');

  await expectFailure(page, 'Convert to YAML', '');
  await expectFailure(page, 'Convert to YAML', '{ bad');
  expect(
    await runTool(page, 'Convert to YAML', finalInput, { indent: '2' }),
  ).toBe(finalExpected);
  await expect(page.locator('#interactive-container')).toBeHidden();
  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'json-to-yaml-export.yaml', finalExpected);
  await verifyCommonWorkspace(page, 'json-to-yaml', {
    action: 'Convert to YAML',
    input: finalInput,
    options: { indent: '2' },
    defaults: { indent: '2' },
    alternateOptions: { indent: '4' },
    expected: finalExpected,
    filename: 'json-to-yaml-export.yaml',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('YAML to JSON parses safe documents and rejects duplicate keys and alias bombs', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'yaml-to-json',
  );
  const requests = watchRequests(page);

  const basicInput =
    'project: DevForge\nversion: 2.0\nserver:\n  host: localhost\n  port: 8080\nenabled: true\ntags:\n  - alpha\n  - beta\nempty: null\nunicode: "Zoë 🚀"';
  const finalParsed = `{
  "project": "DevForge",
  "version": 2,
  "server": {
    "host": "localhost",
    "port": 8080
  },
  "enabled": true,
  "tags": [
    "alpha",
    "beta"
  ],
  "empty": null,
  "unicode": "Zoë 🚀"
}`;
  expect(
    await runTool(page, 'Convert to JSON', basicInput, { indent: '2' }),
  ).toBe(finalParsed);

  expect(
    await runTool(
      page,
      'Convert to JSON',
      'project: DevForge\nversion: 2.0\nenabled: true',
      { indent: 'Compact' },
    ),
  ).toBe('{"project":"DevForge","version":2,"enabled":true}');
  expect(
    await runTool(
      page,
      'Convert to JSON',
      'project: DevForge\nserver:\n  host: localhost\n  ports:\n    - 8080\n    - 8081',
      { indent: '4' },
    ),
  ).toBe(`{
    "project": "DevForge",
    "server": {
        "host": "localhost",
        "ports": [
            8080,
            8081
        ]
    }
}`);

  const unsafeInput =
    'text: |-\n  line one\n  line two\nquoted: "a: b # comment"\nemptyObject: {}\nemptyArray: []\nbig: "9007199254740995"\n__proto__: safe\nconstructor: safe\nscript: "alert(1)"';
  expect(await runTool(page, 'Convert to JSON', unsafeInput, { indent: '2' }))
    .toBe(`{
  "text": "line one\\nline two",
  "quoted": "a: b # comment",
  "emptyObject": {},
  "emptyArray": [],
  "big": "9007199254740995",
  "__proto__": "safe",
  "constructor": "safe",
  "script": "alert(1)"
}`);
  expect(
    await page.evaluate(() =>
      Object.prototype.hasOwnProperty.call(Object.prototype, 'safe'),
    ),
  ).toBe(false);

  expect(
    await runTool(
      page,
      'Convert to JSON',
      'defaults: &defaults\n  host: localhost\ncopy: *defaults',
      { indent: '2' },
    ),
  ).toBe(`{
  "defaults": {
    "host": "localhost"
  },
  "copy": {
    "host": "localhost"
  }
}`);
  await expectFailure(
    page,
    'Convert to JSON',
    'base: &b\n  x: 1\nm:\n  <<: *b\n  y: 2\n',
    { indent: '2' },
  );
  await expectFailure(page, 'Convert to JSON', 'a: !custom foo\n', {
    indent: '2',
  });

  const aliasBomb =
    'anchor: &a [one, two]\n' +
    Array.from({ length: 101 }, (_, index) => `k${index}: *a`).join('\n');
  await expectFailure(page, 'Convert to JSON', aliasBomb, { indent: '2' });
  await expectFailure(page, 'Convert to JSON', 'name: first\nname: last', {
    indent: '2',
  });
  await expectFailure(page, 'Convert to JSON', 'project: [\n  - broken', {
    indent: '2',
  });
  await expectFailure(page, 'Convert to JSON', '   ', { indent: '2' });
  await setOptions(page, { indent: '2' });

  expect(
    await runTool(page, 'Convert to JSON', basicInput, { indent: '2' }),
  ).toBe(finalParsed);
  await expect(page.locator('.net-summary-item')).toHaveCount(7);
  await expect(page.locator('.net-summary-item').first()).toContainText(
    'DevForge',
  );
  await expectClipboard(context, page, finalParsed);
  await expectDownload(page, 'yaml-to-json-export.json', finalParsed);
  await verifyCommonWorkspace(page, 'yaml-to-json', {
    action: 'Convert to JSON',
    input: basicInput,
    options: { indent: '2' },
    defaults: { indent: '2' },
    alternateOptions: { indent: 'Compact' },
    expected: finalParsed,
    filename: 'yaml-to-json-export.json',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('JSON to XML emits one well-formed root with escaping and safe element names', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'json-to-xml',
  );
  const requests = watchRequests(page);

  const basicInput = JSON.stringify({
    item: [
      { id: 1, title: 'Forge & Anvil', active: true },
      { id: 2, title: 'Zoë 🚀', active: false },
    ],
  });
  const finalExpected =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<catalog>\n' +
    '  <item>\n' +
    '    <id>1</id>\n' +
    '    <title>Forge &amp; Anvil</title>\n' +
    '    <active>true</active>\n' +
    '  </item>\n' +
    '  <item>\n' +
    '    <id>2</id>\n' +
    '    <title>Zoë 🚀</title>\n' +
    '    <active>false</active>\n' +
    '  </item>\n' +
    '</catalog>\n';
  expect(
    await runTool(page, 'Convert to XML', basicInput, {
      rootElement: 'catalog',
      declaration: true,
      indent: '2',
    }),
  ).toBe(finalExpected);

  expect(
    await runTool(page, 'Convert to XML', '{"a":1,"b":"x"}', {
      rootElement: 'root',
      declaration: false,
      indent: 'Compact',
    }),
  ).toBe('<root><a>1</a><b>x</b></root>');
  expect(
    await runTool(page, 'Convert to XML', '{"a":{"b":["one","two"]}}', {
      rootElement: 'root',
      declaration: true,
      indent: '4',
    }),
  ).toBe(
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<root>\n' +
      '    <a>\n' +
      '        <b>one</b>\n' +
      '        <b>two</b>\n' +
      '    </a>\n' +
      '</root>\n',
  );

  const escapingInput = JSON.stringify({
    text: '<tag> & "quoted" \'single\'',
    note: 'line one\nline two',
  });
  expect(
    await runTool(page, 'Convert to XML', escapingInput, {
      rootElement: 'root',
      declaration: true,
      indent: '2',
    }),
  ).toBe(
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<root>\n' +
      '  <text>&lt;tag&gt; &amp; &quot;quoted&quot; &apos;single&apos;</text>\n' +
      '  <note>line one\nline two</note>\n' +
      '</root>\n',
  );

  expect(
    await runTool(
      page,
      'Convert to XML',
      '{"emptyObject":{},"emptyArray":[],"nothing":null,"zero":0,"numberString":"9007199254740995"}',
      { rootElement: 'root', declaration: true, indent: '2' },
    ),
  ).toBe(
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<root>\n' +
      '  <emptyObject></emptyObject>\n' +
      '  <emptyArray/>\n' +
      '  <nothing/>\n' +
      '  <zero>0</zero>\n' +
      '  <numberString>9007199254740995</numberString>\n' +
      '</root>\n',
  );

  const unsafeInput =
    '{"__proto__":"polluted","foo><evil":"x","@_id":"7","@attr":"y","":"blank"}';
  const unsafeExpected =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<root id="7"><__proto__>polluted</__proto__><foo__evil>x</foo__evil><_attr>y</_attr><item>blank</item></root>';
  expect(
    await runTool(page, 'Convert to XML', unsafeInput, {
      rootElement: 'root',
      declaration: true,
      indent: 'Compact',
    }),
  ).toBe(unsafeExpected);
  expect(
    await page.evaluate(() =>
      Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted'),
    ),
  ).toBe(false);

  expect(
    await runTool(page, 'Convert to XML', '[1,"Zoë",null]', {
      rootElement: 'root',
      declaration: true,
      indent: '2',
    }),
  ).toBe(
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<root>\n' +
      '  <item/>\n' +
      '  <item>1</item>\n' +
      '  <item>Zoë</item>\n' +
      '</root>\n',
  );
  expect(
    await runTool(page, 'Convert to XML', '{"root":[1,2]}', {
      rootElement: 'root',
      declaration: true,
      indent: '2',
    }),
  ).toBe(
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<root>\n' +
      '  <item>1</item>\n' +
      '  <item>2</item>\n' +
      '</root>\n',
  );
  expect(
    await runTool(page, 'Convert to XML', '"plain"', {
      rootElement: 'foo><evil',
      declaration: false,
      indent: 'Compact',
    }),
  ).toBe('<foo__evil>plain</foo__evil>');
  expect(
    await runTool(page, 'Convert to XML', '{"a":1}', {
      rootElement: '',
      declaration: false,
      indent: 'Compact',
    }),
  ).toBe('<root><a>1</a></root>');

  // JSON.parse applies last-key-wins for duplicate names before serialization.
  expect(
    await runTool(page, 'Convert to XML', '{"name":"first","name":"last"}', {
      rootElement: 'root',
      declaration: false,
      indent: 'Compact',
    }),
  ).toBe('<root><name>last</name></root>');
  await expectFailure(page, 'Convert to XML', '{ bad', {
    rootElement: 'root',
    declaration: true,
    indent: '2',
  });
  await expectFailure(page, 'Convert to XML', '', {
    rootElement: 'root',
    declaration: true,
    indent: '2',
  });
  await setOptions(page, {
    rootElement: 'root',
    declaration: true,
    indent: '2',
  });

  expect(
    await runTool(page, 'Convert to XML', basicInput, {
      rootElement: 'catalog',
      declaration: true,
      indent: '2',
    }),
  ).toBe(finalExpected);
  await expect(page.locator('#interactive-container')).toBeHidden();
  await expectClipboard(context, page, finalExpected);
  await expectDownload(page, 'json-to-xml-export.xml', finalExpected);
  await verifyCommonWorkspace(page, 'json-to-xml', {
    action: 'Convert to XML',
    input: basicInput,
    options: { rootElement: 'catalog', declaration: true, indent: '2' },
    defaults: { rootElement: 'root', declaration: true, indent: '2' },
    alternateOptions: { indent: '4' },
    expected: finalExpected,
    filename: 'json-to-xml-export.xml',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('XML to JSON preserves attributes and strings while rejecting unsafe XML', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'xml-to-json',
  );
  const requests = watchRequests(page);

  const basicInput =
    '<?xml version="1.0"?><catalog><item id="1"><name>DevForge</name><active>true</active></item><item id="2"><name>Anvil</name><active>false</active></item></catalog>';
  const finalParsed = `{
  "?xml": {
    "@_version": 1
  },
  "catalog": {
    "item": [
      {
        "name": "DevForge",
        "active": true,
        "@_id": 1
      },
      {
        "name": "Anvil",
        "active": false,
        "@_id": 2
      }
    ]
  }
}`;
  expect(
    await runTool(page, 'Convert to JSON', basicInput, {
      preserveAttributes: true,
      indent: '2',
    }),
  ).toBe(finalParsed);

  expect(
    await runTool(
      page,
      'Convert to JSON',
      '<root><a>1</a><b>Zoë 🚀</b></root>',
      {
        preserveAttributes: true,
        indent: 'Compact',
      },
    ),
  ).toBe('{"root":{"a":1,"b":"Zoë 🚀"}}');
  expect(
    await runTool(
      page,
      'Convert to JSON',
      '<root><a><b>one</b><b>two</b></a></root>',
      { preserveAttributes: true, indent: '4' },
    ),
  ).toBe(`{
    "root": {
        "a": {
            "b": [
                "one",
                "two"
            ]
        }
    }
}`);
  expect(
    await runTool(
      page,
      'Convert to JSON',
      '<item id="5"><name>Hammer</name></item>',
      { preserveAttributes: false, indent: '2' },
    ),
  ).toBe(`{
  "item": {
    "name": "Hammer"
  }
}`);
  await setOptions(page, { preserveAttributes: true, indent: '2' });

  expect(
    await runTool(
      page,
      'Convert to JSON',
      '<root><empty/><blank></blank><space>   </space><zero>0</zero></root>',
      { preserveAttributes: true, indent: '2' },
    ),
  ).toBe(`{
  "root": {
    "empty": "",
    "blank": "",
    "space": "",
    "zero": 0
  }
}`);
  // Predefined XML entities and numeric character references decode to their
  // semantic text values. CDATA is preserved as text and never entity-decoded.
  expect(
    await runTool(
      page,
      'Convert to JSON',
      '<root attr="Tom &amp; Jerry">One &amp; Two &lt;tag&gt; &quot;q&quot; &apos;s&apos; &#65;&#x42;&#x1F600;</root>',
      { preserveAttributes: true, indent: '2' },
    ),
  ).toBe(`{
  "root": {
    "#text": "One & Two <tag> \\"q\\" 's' AB😀",
    "@_attr": "Tom & Jerry"
  }
}`);
  expect(
    await runTool(
      page,
      'Convert to JSON',
      '<root><amp>&amp;lt;</amp><cdata><![CDATA[Tom &amp; Jerry <b>]]></cdata><unknown>&nbsp;</unknown></root>',
      { preserveAttributes: true, indent: '2' },
    ),
  ).toBe(`{
  "root": {
    "amp": "&lt;",
    "cdata": "Tom &amp; Jerry <b>",
    "unknown": "&nbsp;"
  }
}`);
  expect(
    await runTool(
      page,
      'Convert to JSON',
      '<root><code>007</code><big>9007199254740995</big><num>-12.5</num><zero>0</zero><attr code="008">x</attr></root>',
      { preserveAttributes: true, indent: '2' },
    ),
  ).toBe(`{
  "root": {
    "code": "007",
    "big": "9007199254740995",
    "num": -12.5,
    "zero": 0,
    "attr": {
      "#text": "x",
      "@_code": "008"
    }
  }
}`);
  expect(
    await runTool(
      page,
      'Convert to JSON',
      '<root>before<child>inside</child>after</root>',
      { preserveAttributes: true, indent: '2' },
    ),
  ).toBe(`{
  "root": {
    "child": "inside",
    "#text": "beforeafter"
  }
}`);

  expect(
    await runTool(page, 'Convert to JSON', '<test>&xxe;</test>', {
      preserveAttributes: true,
      indent: '2',
    }),
  ).toBe(`{
  "test": "&xxe;"
}`);
  expect(
    await page.evaluate(() =>
      Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted'),
    ),
  ).toBe(false);
  await expectFailure(
    page,
    'Convert to JSON',
    '<!DOCTYPE test [ <!ENTITY xxe "fail"> ]><test>&xxe;</test>',
    { preserveAttributes: true, indent: '2' },
  );
  await expectFailure(
    page,
    'Convert to JSON',
    '<root><!ENTITY x "y"/></root>',
    {
      preserveAttributes: true,
      indent: '2',
    },
  );
  await expectFailure(
    page,
    'Convert to JSON',
    '<root><__proto__>x</__proto__></root>',
    {
      preserveAttributes: true,
      indent: '2',
    },
  );
  await expectFailure(
    page,
    'Convert to JSON',
    '<root><constructor>x</constructor></root>',
    {
      preserveAttributes: true,
      indent: '2',
    },
  );
  await expectFailure(page, 'Convert to JSON', '<root><unclosed></root>', {
    preserveAttributes: true,
    indent: '2',
  });
  await expectFailure(page, 'Convert to JSON', '   ', {
    preserveAttributes: true,
    indent: '2',
  });
  await setOptions(page, { preserveAttributes: true, indent: '2' });

  expect(
    await runTool(page, 'Convert to JSON', basicInput, {
      preserveAttributes: true,
      indent: '2',
    }),
  ).toBe(finalParsed);
  await expect(page.locator('.net-summary-item')).toHaveCount(2);
  await expectClipboard(context, page, finalParsed);
  await expectDownload(page, 'xml-to-json-export.json', finalParsed);
  await verifyCommonWorkspace(page, 'xml-to-json', {
    action: 'Convert to JSON',
    input: basicInput,
    options: { preserveAttributes: true, indent: '2' },
    defaults: { preserveAttributes: true, indent: '2' },
    alternateOptions: { preserveAttributes: false },
    expected: finalParsed,
    filename: 'xml-to-json-export.json',
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('Number Base Converter uses BigInt precision across all bases 2-36', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'number-base',
  );
  const requests = watchRequests(page);

  const finalInput = '9007199254740995';
  const finalParsed = `{
  "input": "9007199254740995",
  "fromBase": 10,
  "toBase": 16,
  "result": "20000000000003",
  "representations": {
    "binary": "100000000000000000000000000000000000000000000000000011",
    "octal": "400000000000000003",
    "decimal": "9007199254740995",
    "hexadecimal": "20000000000003",
    "base36": "2GOSA7PA2GZ"
  }
}`;
  expect(
    await runTool(page, 'Convert Base', finalInput, {
      fromBase: '10 (Decimal)',
      toBase: '16 (Hexadecimal)',
      uppercase: true,
    }),
  ).toBe(finalParsed);

  expect(
    await runTool(page, 'Convert Base', '-255', {
      fromBase: '10 (Decimal)',
      toBase: '16 (Hexadecimal)',
      uppercase: true,
    }),
  ).toBe(`{
  "input": "-255",
  "fromBase": 10,
  "toBase": 16,
  "result": "-FF",
  "representations": {
    "binary": "-11111111",
    "octal": "-377",
    "decimal": "-255",
    "hexadecimal": "-FF",
    "base36": "-73"
  }
}`);
  expect(
    await runTool(page, 'Convert Base', 'ff', {
      fromBase: '16 (Hexadecimal)',
      toBase: '2 (Binary)',
      uppercase: false,
    }),
  ).toBe(`{
  "input": "ff",
  "fromBase": 16,
  "toBase": 2,
  "result": "11111111",
  "representations": {
    "binary": "11111111",
    "octal": "377",
    "decimal": "255",
    "hexadecimal": "ff",
    "base36": "73"
  }
}`);
  expect(
    await runTool(page, 'Convert Base', 'zz', {
      fromBase: '36',
      toBase: '10 (Decimal)',
      uppercase: true,
    }),
  ).toBe(`{
  "input": "zz",
  "fromBase": 36,
  "toBase": 10,
  "result": "1295",
  "representations": {
    "binary": "10100001111",
    "octal": "2417",
    "decimal": "1295",
    "hexadecimal": "50F",
    "base36": "ZZ"
  }
}`);
  // Every base from 2 through 36 is reachable from the shared workspace.
  expect(
    await runTool(page, 'Convert Base', '102', {
      fromBase: '3',
      toBase: '10 (Decimal)',
      uppercase: true,
    }),
  ).toBe(`{
  "input": "102",
  "fromBase": 3,
  "toBase": 10,
  "result": "11",
  "representations": {
    "binary": "1011",
    "octal": "13",
    "decimal": "11",
    "hexadecimal": "B",
    "base36": "B"
  }
}`);
  expect(
    await runTool(page, 'Convert Base', '007', {
      fromBase: '10 (Decimal)',
      toBase: '2 (Binary)',
      uppercase: true,
    }),
  ).toBe(`{
  "input": "007",
  "fromBase": 10,
  "toBase": 2,
  "result": "111",
  "representations": {
    "binary": "111",
    "octal": "7",
    "decimal": "7",
    "hexadecimal": "7",
    "base36": "7"
  }
}`);
  expect(
    await runTool(page, 'Convert Base', '0', {
      fromBase: '10 (Decimal)',
      toBase: '16 (Hexadecimal)',
      uppercase: true,
    }),
  ).toBe(`{
  "input": "0",
  "fromBase": 10,
  "toBase": 16,
  "result": "0",
  "representations": {
    "binary": "0",
    "octal": "0",
    "decimal": "0",
    "hexadecimal": "0",
    "base36": "0"
  }
}`);

  await expectFailure(page, 'Convert Base', '102', {
    fromBase: '2 (Binary)',
    toBase: '10 (Decimal)',
    uppercase: true,
  });
  await expectFailure(page, 'Convert Base', '12g', {
    fromBase: '16 (Hexadecimal)',
    toBase: '10 (Decimal)',
    uppercase: true,
  });
  await expectFailure(page, 'Convert Base', '   ', {
    fromBase: '10 (Decimal)',
    toBase: '16 (Hexadecimal)',
    uppercase: true,
  });

  await setOptions(page, {
    fromBase: '10 (Decimal)',
    toBase: '2 (Binary)',
    uppercase: true,
  });
  await page.locator('#swap').click();
  await expect(page.locator('#opt-fromBase')).toHaveValue('2 (Binary)');
  await expect(page.locator('#opt-toBase')).toHaveValue('10 (Decimal)');
  await expect(page.locator('#status')).toContainText('Bases swapped');
  await expect(page.locator('#output')).toHaveValue('');
  await page.locator('#reset').click();
  await setOptions(page, {
    fromBase: '10 (Decimal)',
    toBase: '16 (Hexadecimal)',
    uppercase: true,
  });

  expect(
    await runTool(page, 'Convert Base', finalInput, {
      fromBase: '10 (Decimal)',
      toBase: '16 (Hexadecimal)',
      uppercase: true,
    }),
  ).toBe(finalParsed);
  await expect(page.locator('.net-summary-item')).toHaveCount(5);
  await expectClipboard(context, page, finalParsed);
  await expectDownload(page, 'number-base-export.json', finalParsed);
  await verifyCommonWorkspace(page, 'number-base', {
    action: 'Convert Base',
    input: finalInput,
    options: {
      fromBase: '10 (Decimal)',
      toBase: '16 (Hexadecimal)',
      uppercase: true,
    },
    defaults: {
      fromBase: '10 (Decimal)',
      toBase: '16 (Hexadecimal)',
      uppercase: true,
    },
    alternateOptions: { uppercase: false },
    expected: finalParsed,
    filename: 'number-base-export.json',
    expectSwap: true,
  });
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});
