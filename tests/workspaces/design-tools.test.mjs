import { readFile } from 'node:fs/promises';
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

test('color-palette previews each harmony and exports the same swatches', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'color-palette',
  );
  const workspace = page.locator('#interactive-container');
  const base = workspace.getByRole('textbox', {
    name: 'Base color',
    exact: true,
  });
  const mode = workspace.getByLabel('Harmony Rule');
  const format = workspace.getByLabel('Export Format');
  const output = workspace.locator('pre code');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  const swatches = workspace.getByRole('list', { name: 'Generated palette' });

  await base.fill('#ff0000');
  await format.selectOption('JSON Hex Array');
  for (const [rule, count, included] of [
    ['complementary', 5, ['#ff0000', '#00ffff']],
    ['analogous', 5, ['#ff00ff', '#ff0000', '#ffff00']],
    ['monochromatic', 5, ['#ff0000']],
    ['triadic', 3, ['#ff0000', '#00ff00', '#0000ff']],
    ['tetradic', 4, ['#ff0000', '#00ffff']],
    ['split-complementary', 3, ['#ff0000']],
  ]) {
    await mode.selectOption(rule);
    const items = JSON.parse(await output.textContent());
    expect(items).toHaveLength(count);
    expect(items).toEqual(expect.arrayContaining(included));
    expect(await swatches.locator('code').allTextContents()).toEqual(items);
  }

  await workspace.getByText('Import settings', { exact: true }).click();
  await workspace
    .getByLabel('Settings text')
    .fill('{"baseColor":"hsl(0, 100%, 50%)","harmony":"triadic"}');
  await button('Apply Settings').click();
  await expect(mode).toHaveValue('triadic');
  expect(JSON.parse(await output.textContent())).toEqual([
    '#ff0000',
    '#00ff00',
    '#0000ff',
  ]);
  await expect(swatches.locator('.palette-swatch').nth(1)).toHaveCSS(
    'background-color',
    'rgb(0, 255, 0)',
  );

  await workspace.getByLabel('Settings file').setInputFiles({
    name: 'palette.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"baseColor":"#0000ff","harmony":"triadic"}'),
  });
  await expect(base).toHaveValue('#0000ff');
  await format.selectOption('RGB List');
  const rgb = 'rgb(0, 0, 255)\nrgb(255, 0, 0)\nrgb(0, 255, 0)';
  expect(await output.textContent()).toBe(rgb);
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy Result').click();
    await expect(workspace.getByRole('status')).toHaveText(
      'Copied result to clipboard.',
    );
    expect(
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
        '\r\n',
        '\n',
      ),
    ).toBe(rgb);
  }
  await format.selectOption('CSS Custom Properties');
  const css = await output.textContent();
  for (const declaration of [
    '--color-triadic-1: #0000ff;',
    '--color-triadic-2: #ff0000;',
    '--color-triadic-3: #00ff00;',
  ]) {
    expect(css).toContain(declaration);
  }
  const pending = page.waitForEvent('download');
  await button('Download Result').click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe('devforge-color-palette.css');
  expect(await readFile(await file.path(), 'utf8')).toBe(css);

  await verifyWorkspaceLayouts(page, 'color-palette', browserName);
  await base.fill('invalid');
  await expect(button('Copy Result')).toBeDisabled();
  await expect(swatches.getByRole('listitem')).toHaveCount(0);
  await button('Clear').click();
  await expect(base).toHaveValue('');
  await button('Reset Defaults').click();
  await expect(base).toHaveValue('#174A35');
  await expect(mode).toHaveValue('complementary');
  expect(errors).toEqual([]);
});

test('contrast-checker grades WCAG thresholds and previews the composited colors', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'contrast-checker',
  );
  const workspace = page.locator('#interactive-container');
  const fg = workspace.getByRole('textbox', {
    name: 'Foreground Color',
    exact: true,
  });
  const bg = workspace.getByRole('textbox', {
    name: 'Background Color',
    exact: true,
  });
  const sample = workspace.locator('.contrast-colors');
  const badge = workspace.locator('.ratio-badge');
  const output = workspace.locator('pre code');
  const format = workspace.getByLabel('Report Format');
  const button = (name) => workspace.getByRole('button', { name, exact: true });

  await bg.fill('#fff');
  for (const [value, ratio, normal, large, aaa] of [
    ['#000', 21, true, true, true],
    ['#777', 4.48, false, true, false],
    ['#767676', 4.54, true, true, false],
    ['rgba(0, 0, 0, 0.5)', 3.95, false, true, false],
  ]) {
    await fg.fill(value);
    await expect(badge).toContainText(ratio + ':1');
    expect(JSON.parse(await output.textContent())).toMatchObject({
      ratio,
      wcagAA: { normalText: normal, largeText: large, uiComponents: large },
      wcagAAA: { normalText: aaa, largeText: normal },
    });
  }
  await expect(sample).toHaveCSS('color', 'rgb(128, 128, 128)');
  await expect(sample).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(workspace.getByRole('status')).toContainText(
    'AA normal text fails',
  );
  await expect(workspace.locator('.contrast-grades dd')).toHaveText([
    'Fail',
    'Pass',
    'Pass',
    'Fail',
    'Fail',
  ]);

  await workspace.getByText('Import settings', { exact: true }).click();
  await workspace
    .getByLabel('Settings text')
    .fill('rgba(0, 0, 0, 0.5), #ffffff');
  await button('Apply Settings').click();
  await expect(badge).toContainText('3.95:1');
  await workspace.getByLabel('Settings file').setInputFiles({
    name: 'contrast.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      '{"foreground":"#000","background":"rgba(0, 0, 0, 0.5)"}',
    ),
  });
  await expect(badge).toContainText('5.32:1');
  await expect(sample).toHaveCSS('background-color', 'rgb(128, 128, 128)');

  await format.selectOption('Markdown Badge Report');
  const markdown = await output.textContent();
  expect(markdown).toContain('# WCAG 2.1 Contrast Report');
  expect(markdown).toContain('**Contrast Ratio**: 5.32:1');
  expect(markdown).toMatch(/AAA Normal Text[^\n]*FAIL/);
  const pending = page.waitForEvent('download');
  await button('Download Result').click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe('devforge-contrast-checker.md');
  expect(await readFile(await file.path(), 'utf8')).toBe(markdown);
  if (browserName === 'chromium') {
    await fg.focus();
    await fg.press('Tab');
    await expect(
      workspace.getByLabel('Foreground Color color picker'),
    ).toBeFocused();
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy Result').click();
    await expect(workspace.getByRole('status')).toHaveText(
      'Copied result to clipboard.',
    );
    expect(
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
        '\r\n',
        '\n',
      ),
    ).toBe(markdown);
  }

  await verifyWorkspaceLayouts(page, 'contrast-checker', browserName);
  await bg.fill('invalid');
  await expect(badge).toBeHidden();
  await expect(button('Copy Result')).toBeDisabled();
  await expect(workspace.getByRole('status')).toContainText(/color format/i);
  await button('Clear').click();
  await expect(fg).toHaveValue('');
  await button('Reset Defaults').click();
  await expect(fg).toHaveValue('#4ADE80');
  await expect(bg).toHaveValue('#171717');
  await expect(badge).toBeVisible();
  expect(errors).toEqual([]);
});

test('color-converter converts and previews alpha with exact output actions', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'color-converter',
  );
  const workspace = page.locator('#interactive-container');
  const swatch = workspace.locator('.color-swatch-large');
  const input = workspace.getByRole('textbox', {
    name: 'Color value',
    exact: true,
  });
  const format = workspace.getByLabel('Output Format');
  const output = workspace.locator('pre code');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  await expect(swatch).toHaveCSS('background-color', 'rgb(209, 47, 47)');
  await input.fill('rgba(255, 0, 0, 0.5)', { timeout: 2000 });
  expect(JSON.parse(await output.textContent())).toMatchObject({
    HEX: '#ff0000',
    HEXA: '#ff000080',
    RGB: 'rgb(255, 0, 0)',
    RGBA: 'rgba(255, 0, 0, 0.5)',
    HSL: 'hsl(0, 100%, 50%)',
    HSLA: 'hsla(0, 100%, 50%, 0.5)',
    channels: { red: 255, green: 0, blue: 0, alpha: 0.5 },
  });
  await expect(swatch).toHaveCSS('background-color', 'rgba(255, 0, 0, 0.5)');
  await format.selectOption('HEX');
  await expect(output).toHaveText('#ff000080');
  await input.fill('hsl(120, 100%, 50%)');
  await format.selectOption('RGBA');
  await expect(output).toHaveText('rgba(0, 255, 0, 1)');
  await format.selectOption('HSLA');
  const converted = 'hsla(120, 100%, 50%, 1)';
  await expect(output).toHaveText(converted);
  const pending = page.waitForEvent('download');
  await button('Download Result').click();
  expect(await readFile(await (await pending).path(), 'utf8')).toBe(converted);
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy Result').click();
    await expect(workspace.getByRole('status')).toHaveText(
      'Copied result to clipboard.',
    );
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      converted,
    );
  }
  await verifyWorkspaceLayouts(page, 'color-converter', browserName);
  await input.fill('invalid');
  await expect(button('Copy Result')).toBeDisabled();
  await expect(workspace.getByRole('status')).toContainText(/color format/i);
  await button('Reset Defaults').click();
  await expect(input).toHaveValue('#D12F2F');
  await expect(format).toHaveValue('All Formats (JSON)');
  expect(errors).toEqual([]);
});
