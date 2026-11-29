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

test('svg-optimizer cleans markup, updates preview, and switches output formats', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'svg-optimizer',
  );
  const workspace = page.locator('#interactive-container');
  const input = workspace.locator('#svg-input-code');
  const format = workspace.getByLabel('Output Result');
  const output = workspace.locator('pre code');
  const preview = workspace.locator('.svg-render-container');
  const stats = workspace.locator('.svg-optimizer-stats');
  const button = (name) => workspace.getByRole('button', { name, exact: true });

  // 1. Verify default state with example SVG
  await expect(preview.locator('svg')).toBeVisible();
  await expect(stats).toContainText('Savings:');
  const defaultCode = await output.textContent();
  expect(defaultCode).toContain('<svg');
  expect(defaultCode).not.toContain('DevForge Brand Anvil'); // Comment stripped

  // 2. Test detailed compression stats format
  await format.selectOption('Detailed Compression Stats');
  const statsJson = JSON.parse(await output.textContent());
  expect(statsJson).toHaveProperty('originalSize');
  expect(statsJson).toHaveProperty('optimizedSize');
  expect(statsJson).toHaveProperty('savings');
  expect(statsJson).toHaveProperty('optimizedSvg');
  expect(statsJson.optimizedSvg).not.toContain('<!--');

  // 3. Test invalid SVG input error state
  await input.fill('not a valid svg');
  await expect(workspace.getByRole('status')).toHaveClass(/is-error/);
  expect(await workspace.getByRole('status').textContent()).toContain(
    'missing <svg> root element',
  );

  // 4. Test file upload via input
  const testSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50"><circle cx="25" cy="25" r="20" fill="red"/><!-- test comment --></svg>`;
  await workspace.locator('#svg-file-upload').setInputFiles({
    name: 'circle.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(testSvg),
  });
  await format.selectOption('Optimized SVG Code');
  await expect(preview.locator('circle')).toHaveAttribute('fill', 'red');
  const uploadedCode = await output.textContent();
  expect(uploadedCode).toContain('<circle');
  expect(uploadedCode).not.toContain('test comment');

  // 5. Test copy action
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy Result').click();
    await expect(workspace.getByRole('status')).toHaveText(
      'Copied result to clipboard.',
    );
    expect(
      (await page.evaluate(() => navigator.clipboard.readText())).trim(),
    ).toBe(uploadedCode.trim());
  }

  // 6. Test download action
  const downloadPromise = page.waitForEvent('download');
  await button('Download Result').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('devforge-svg-optimizer.svg');

  // 7. Test Reset Defaults
  await button('Reset Defaults').click();
  await expect(format).toHaveValue('Optimized SVG Code');
  await expect(input).toHaveValue(/fill="#171717"/);
  await expect(output).toContainText('fill="#171717"');

  // 8. Test Clear
  await button('Clear').click();
  expect(await input.inputValue()).toBe('');
  expect(await output.textContent()).toBe('');
  await expect(workspace.getByRole('status')).toHaveText(
    'Enter or upload SVG code to optimize.',
  );

  // 9. Multi-resolution layout and theme check
  await verifyWorkspaceLayouts(page, 'svg-optimizer');
  expect(errors).toEqual([]);
});

test('svg-preview renders sanitized graphic with selectable backgrounds', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'svg-preview',
  );
  const workspace = page.locator('#interactive-container');
  const input = workspace.locator('#svg-input-code');
  const background = workspace.getByLabel('Preview Background');
  const output = workspace.locator('pre code');
  const preview = workspace.locator('.svg-render-container');
  const button = (name) => workspace.getByRole('button', { name, exact: true });

  // 1. Verify default rendering and dark background
  await expect(preview.locator('svg')).toBeVisible();
  await expect(preview).toHaveCSS('background-color', 'rgb(23, 23, 23)');

  // 2. Test Light background option
  await background.selectOption('Light (#F5F5F5)');
  await expect(preview).toHaveCSS('background-color', 'rgb(245, 245, 245)');

  // 3. Test Checkerboard option
  await background.selectOption('Checkerboard (Transparency)');
  await expect(preview).toHaveCSS('background-color', 'rgb(32, 32, 32)');

  // 4. Test strict sanitization against script execution
  const maliciousSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <script>window.__xss_leaked = true;</script>
    <rect width="100" height="100" fill="blue" onload="window.__xss_leaked = true;"/>
  </svg>`;
  await input.fill(maliciousSvg);
  await expect(preview.locator('rect')).toBeVisible();
  // Ensure script tag was completely stripped
  expect(await preview.locator('script').count()).toBe(0);
  const leaked = await page.evaluate(() => Boolean(window.__xss_leaked));
  expect(leaked).toBe(false);

  // 5. Test copy action
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy Result').click();
    await expect(workspace.getByRole('status')).toHaveText(
      'Copied result to clipboard.',
    );
  }

  // 6. Test download action
  const downloadPromise = page.waitForEvent('download');
  await button('Download Result').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('devforge-svg-preview.svg');

  // 7. Test Reset Defaults
  await button('Reset Defaults').click();
  await expect(background).toHaveValue('Dark (#171717)');
  await expect(preview).toHaveCSS('background-color', 'rgb(23, 23, 23)');

  // 8. Test Clear
  await button('Clear').click();
  expect(await input.inputValue()).toBe('');
  await expect(workspace.getByRole('status')).toHaveText(
    'Enter or upload SVG code to preview.',
  );

  // 9. Multi-resolution layout and theme check
  await verifyWorkspaceLayouts(page, 'svg-preview');
  expect(errors).toEqual([]);
});
