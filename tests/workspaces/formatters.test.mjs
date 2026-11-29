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

test('html-formatter formats HTML with configurable indentation', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'html-formatter',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const tabWidth = page.locator('#opt-tabWidth');
  const runBtn = page.locator('button.run');

  const unformatted = '<div class="test"><p>Hello <span>World</span></p></div>';
  await input.fill(unformatted);

  // 1. Format with default 2 spaces
  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const formatted2 = await output.inputValue();
  expect(formatted2).toContain('  <p>');
  expect(formatted2).toContain('Hello <span>World</span>');

  // 2. Format with 4 spaces
  if ((await tabWidth.count()) > 0) {
    await tabWidth.selectOption('4');
    await runBtn.click();
    await expect(output).not.toHaveValue(formatted2);
    const formatted4 = await output.inputValue();
    expect(formatted4).toContain('    <p>');
  }

  // 3. Test Example action
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('Hello DevForge');

  // 4. Test Copy action
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.locator('#copy').click();
    await expect(page.locator('#status')).toContainText('Copied to clipboard');
  }

  // 5. Test Clear action
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  // 6. Multi-resolution layout check
  await verifyWorkspaceLayouts(page, 'html-formatter');
  expect(errors).toEqual([]);
});

test('css-formatter formats CSS/SCSS with clean indentation', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'css-formatter',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const tabWidth = page.locator('#opt-tabWidth');
  const runBtn = page.locator('button.run');

  const unformatted = '.btn{display:flex;color:#fff;background:red;}';
  await input.fill(unformatted);

  // 1. Format with default 2 spaces
  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const formatted2 = await output.inputValue();
  expect(formatted2).toContain('  display: flex;');

  // 2. Format with 4 spaces
  if ((await tabWidth.count()) > 0) {
    await tabWidth.selectOption('4');
    await runBtn.click();
    await expect(output).not.toHaveValue(formatted2);
    const formatted4 = await output.inputValue();
    expect(formatted4).toContain('    display: flex;');
  }

  // 3. Test Clear and Example
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('body{margin:0;padding:0}');

  await verifyWorkspaceLayouts(page, 'css-formatter');
  expect(errors).toEqual([]);
});

test('js-formatter formats JavaScript with semicolon configuration', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'js-formatter',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const semi = page.locator('#opt-semi');
  const runBtn = page.locator('button.run');

  const unformatted = 'const x = 1\nconst y = 2';
  await input.fill(unformatted);

  // 1. Default (semi: true)
  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const withSemi = await output.inputValue();
  expect(withSemi).toContain('const x = 1;');
  expect(withSemi).toContain('const y = 2;');

  // 2. Semicolons disabled (semi: false)
  if ((await semi.count()) > 0) {
    await semi.uncheck();
    await runBtn.click();
    await expect(output).not.toHaveValue(withSemi);
    const noSemi = await output.inputValue();
    expect(noSemi).toContain('const x = 1');
    expect(noSemi).not.toContain('const x = 1;');
  }

  // 3. Invalid syntax handling
  await input.fill('const x = ;');
  await runBtn.click();
  await expect(page.locator('body')).toContainText(/Error/i);

  await verifyWorkspaceLayouts(page, 'js-formatter');
  expect(errors).toEqual([]);
});

test('ts-formatter formats TypeScript code and types', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'ts-formatter',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const runBtn = page.locator('button.run');

  const unformatted =
    'interface User{id:number;name:string}\nconst u:User={id:1,name:"DevForge"}';
  await input.fill(unformatted);

  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const formatted = await output.inputValue();
  expect(formatted).toContain('interface User {');
  expect(formatted).toContain('id: number;');
  expect(formatted).toContain('name: string;');
  expect(formatted).toContain('DevForge');

  await verifyWorkspaceLayouts(page, 'ts-formatter');
  expect(errors).toEqual([]);
});

test('sql-formatter formats queries across dialects', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'sql-formatter',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const dialect = page.locator('#opt-language');
  const runBtn = page.locator('button.run');

  const query =
    'select id,name from users where active=1 and role="admin" order by created_at desc';
  await input.fill(query);

  // 1. Standard SQL dialect
  await runBtn.click();
  await expect(output).not.toHaveValue('');
  let formatted = await output.inputValue();
  expect(formatted).toContain('SELECT');
  expect(formatted).toContain('FROM');
  expect(formatted).toContain('WHERE');

  // 2. PostgreSQL dialect if option element present
  if ((await dialect.count()) > 0) {
    await dialect.selectOption('postgresql');
    await runBtn.click();
    await expect(output).not.toHaveValue('');
    formatted = await output.inputValue();
    expect(formatted).toContain('SELECT');
  }

  await verifyWorkspaceLayouts(page, 'sql-formatter');
  expect(errors).toEqual([]);
});

test('markdown-formatter formats GitHub Flavored Markdown', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'markdown-formatter',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const runBtn = page.locator('button.run');

  const rawMd =
    '#  Header 1 \n\nSome text with *italic*.\n\n| Col1 | Col2 |\n|---|---|\n| a | b |';
  await input.fill(rawMd);

  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const formatted = await output.inputValue();
  expect(formatted).toContain('# Header 1');
  expect(formatted).toContain('| Col1 | Col2 |');

  await verifyWorkspaceLayouts(page, 'markdown-formatter');
  expect(errors).toEqual([]);
});
