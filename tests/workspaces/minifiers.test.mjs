import { before, test } from 'node:test';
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

test('html-minifier compresses HTML markup and strips comments', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'html-minifier',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const runBtn = page.locator('button.run');

  const unminified =
    '<!-- comment -->\n<div class="card">  <p>Hello  <span>World</span></p>  </div>';
  await input.fill(unminified);

  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const minified = await output.inputValue();
  expect(minified).not.toContain('<!-- comment -->');
  expect(minified).toContain(
    '<div class="card"><p>Hello <span>World</span></p></div>',
  );

  // Test Example action
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('Hello DevForge');

  // Test Copy action
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.locator('#copy').click();
    await expect(page.locator('#status')).toContainText('Copied to clipboard');
  }

  // Test Clear action
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  // Multi-resolution layout check
  await verifyWorkspaceLayouts(page, 'html-minifier');
  expect(errors).toEqual([]);
});

test('css-minifier compresses CSS rules and strips comments', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'css-minifier',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const runBtn = page.locator('button.run');

  const unminified =
    '/* Header styling */\n.header {\n  display: flex;\n  color: #ffffff;\n  margin: 0px;\n}';
  await input.fill(unminified);

  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const minified = await output.inputValue();
  expect(minified).not.toContain('Header styling');
  expect(minified).toContain('.header{display:flex;color:#ffffff;margin:0px}');

  // Test Example action
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('.card');

  // Test Clear action
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  // Multi-resolution layout check
  await verifyWorkspaceLayouts(page, 'css-minifier');
  expect(errors).toEqual([]);
});

test('js-minifier minifies and mangles JavaScript code', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'js-minifier',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const runBtn = page.locator('button.run');

  const unminified =
    '// calculate area\nfunction calculateArea(width, height) {\n  const area = width * height;\n  return area;\n}';
  await input.fill(unminified);

  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const minified = await output.inputValue();
  expect(minified).not.toContain('calculate area');
  expect(minified).toContain('function calculateArea(');
  expect(minified).toContain('*');

  // Test syntax error handling
  await input.fill('function broken() { const = ; }');
  await runBtn.click();
  await expect(page.locator('body')).toContainText(/Error/i);

  // Test Example action
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('computeTotal');

  // Multi-resolution layout check
  await verifyWorkspaceLayouts(page, 'js-minifier');
  expect(errors).toEqual([]);
});
