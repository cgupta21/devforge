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

test('text-diff compares two text blocks and shows additions and deletions', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'text-diff',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const runBtn = page.locator('button.run');

  const diffPayload = JSON.stringify({
    original: 'Line 1: stable\nLine 2: to be removed\nLine 3: unchanged',
    modified:
      'Line 1: stable\nLine 2: modified replacement\nLine 3: unchanged\nLine 4: newly added',
  });
  await input.fill(diffPayload);

  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const diffOutput = await output.inputValue();
  expect(diffOutput).toContain('- Line 2: to be removed');
  expect(diffOutput).toContain('+ Line 2: modified replacement');
  expect(diffOutput).toContain('+ Line 4: newly added');

  // Test Example action (restores default metadata example)
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('DevForge Phase');

  // Test Clear action
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'text-diff');
  expect(errors).toEqual([]);
});

test('text-stats analyzes character, word, sentence, and paragraph counts', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'text-stats',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const runBtn = page.locator('button.run');

  const sample =
    'DevForge is an industrial-grade developer platform.\n\nIt features 100 tools.';
  await input.fill(sample);

  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const stats = await output.inputValue();
  expect(stats).toContain('characters');
  expect(stats).toContain('words');
  expect(stats).toContain('paragraphs');

  // Test Example action
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('DevForge');

  // Test Clear action
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'text-stats');
  expect(errors).toEqual([]);
});

test('case-converter converts text across multiple naming conventions', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'case-converter',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const styleSelect = page.locator('#opt-style');
  const runBtn = page.locator('button.run');

  const rawText = 'dev_forge enterprise architecture platform';
  await input.fill(rawText);

  // 1. Convert Case default action (camelCase)
  await runBtn.first().click();
  await expect(output).not.toHaveValue('');
  expect(await output.inputValue()).toContain(
    'devForgeEnterpriseArchitecturePlatform',
  );

  // 2. kebab-case action
  if ((await styleSelect.count()) > 0) {
    await styleSelect.selectOption('kebab-case');
    await runBtn.first().click();
    await expect(output).toHaveValue(
      'dev-forge-enterprise-architecture-platform',
    );

    // 3. CONSTANT_CASE action
    await styleSelect.selectOption('CONSTANT_CASE');
    await runBtn.first().click();
    await expect(output).toHaveValue(
      'DEV_FORGE_ENTERPRISE_ARCHITECTURE_PLATFORM',
    );
  }

  // Test Example action
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('dev_forge');

  // Test Clear action
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'case-converter');
  expect(errors).toEqual([]);
});

test('duplicate-lines removes redundant lines while preserving order', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'duplicate-lines',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const runBtn = page.locator('button.run');

  const duplicates = 'apple\nbanana\ncherry\napple\ndate\nbanana\nfig';
  await input.fill(duplicates);

  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const cleaned = await output.inputValue();
  expect(cleaned).toBe('apple\nbanana\ncherry\ndate\nfig');

  // Test Example action
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('Alpha');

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

  await verifyWorkspaceLayouts(page, 'duplicate-lines');
  expect(errors).toEqual([]);
});

test('line-sorter sorts lines alphabetically and naturally', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'line-sorter',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const orderSelect = page.locator('#opt-order');
  const runBtn = page.locator('button.run');

  const unsorted = 'Zebra\nBanana\nApple\nMango';
  await input.fill(unsorted);

  // 1. Alphabetical (A-Z)
  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const sortedAz = await output.inputValue();
  expect(sortedAz).toBe('Apple\nBanana\nMango\nZebra');

  // 2. Alphabetical (Z-A)
  if ((await orderSelect.count()) > 0) {
    await orderSelect.selectOption('Alphabetical (Z-A)');
    await runBtn.click();
    await expect(output).not.toHaveValue(sortedAz);
    const sortedZa = await output.inputValue();
    expect(sortedZa.split('\n')[0]).toBe('Zebra');
    expect(sortedZa.split('\n').pop()).toBe('Apple');
  }

  // Test Example action
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('Zebra');

  // Test Clear action
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'line-sorter');
  expect(errors).toEqual([]);
});

test('find-replace searches and replaces text with match counts', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'find-replace',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const findInput = page.locator('#opt-find');
  const replaceInput = page.locator('#opt-replace');
  const runBtn = page.locator('button.run');

  const sourceText = 'The quick brown fox jumps over the lazy dog.';

  if ((await findInput.count()) > 0 && (await replaceInput.count()) > 0) {
    await input.fill(sourceText);
    await findInput.fill('fox');
    await replaceInput.fill('wolf');
    await runBtn.first().click();
    await expect(output).not.toHaveValue('');
    const replaced = await output.inputValue();
    expect(replaced).toContain('wolf');
    expect(replaced).not.toContain('fox');
  } else {
    // Structured JSON payload supported by engine
    const jsonPayload = JSON.stringify({
      text: sourceText,
      find: 'fox',
      replace: 'wolf',
    });
    await input.fill(jsonPayload);
    await runBtn.first().click();
    await expect(output).not.toHaveValue('');
    const res = await output.inputValue();
    expect(res).toContain('wolf');
  }

  // Test Clear action
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'find-replace');
  expect(errors).toEqual([]);
});

test('whitespace-cleaner cleans extra spaces, blank lines, and line endings', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'whitespace-cleaner',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const runBtn = page.locator('button.run');

  const dirtyText =
    '  Line 1 with trailing spaces   \n\n\n\n  Line 2 with extra spaces  ';
  await input.fill(dirtyText);

  await runBtn.click();
  await expect(output).not.toHaveValue('');
  const cleaned = await output.inputValue();
  expect(cleaned).not.toContain('   ');
  expect(cleaned).toContain('Line 1 with trailing spaces');
  expect(cleaned).toContain('Line 2 with extra spaces');

  // Test Example action
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('Hello');

  // Test Clear action
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'whitespace-cleaner');
  expect(errors).toEqual([]);
});

test('text transforms text case and trims lines', async (test) => {
  const { page, context, errors } = await openWorkspace(test, session, 'text');
  const input = page.locator('#input');
  const output = page.locator('#output');
  const modeSelect = page.locator('#opt-mode');
  const runBtn = page.locator('button.run');

  const sample = '  DevForge Industrial Platform  ';
  await input.fill(sample);

  // 1. Uppercase mode
  if ((await modeSelect.count()) > 0) {
    await modeSelect.selectOption('uppercase');
    await runBtn.first().click();
    await expect(output).not.toHaveValue('');
    expect(await output.inputValue()).toBe('  DEVFORGE INDUSTRIAL PLATFORM  ');

    // 2. Lowercase mode
    await modeSelect.selectOption('lowercase');
    await runBtn.first().click();
    await expect(output).toHaveValue('  devforge industrial platform  ');

    // 3. Reverse mode
    await modeSelect.selectOption('reverse');
    await runBtn.first().click();
    await expect(output).not.toHaveValue('  devforge industrial platform  ');

    // 4. Trim mode
    await modeSelect.selectOption('trim');
    await runBtn.first().click();
    await expect(output).toHaveValue('DevForge Industrial Platform');
  } else {
    await runBtn.first().click();
    await expect(output).not.toHaveValue('');
  }

  // Test Clear action
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'text');
  expect(errors).toEqual([]);
});
