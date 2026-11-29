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
  session = await startWorkspaceBrowser(test, browserName);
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
