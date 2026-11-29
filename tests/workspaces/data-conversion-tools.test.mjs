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
      at: '@SUM',
      safe: 'Keep',
    },
  ]);
  expect(await runTool(page, 'Convert to CSV', formulaInput)).toBe(
    "formula,plus,minus,at,safe\n'=CMD(),'+1,'-2,'@SUM,Keep",
  );
  expect(
    await runTool(page, 'Convert to CSV', formulaInput, { sanitize: false }),
  ).toBe('formula,plus,minus,at,safe\n=CMD(),+1,-2,@SUM,Keep');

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
