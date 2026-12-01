/**
 * Analysis Workspace Browser Tests
 * Covers code-stats workspace interaction, metrics calculation, language options,
 * error handling, clear, and layout resilience.
 */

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

test('code-stats computes accurate lines, comments, blanks, and metrics for multiple languages', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'code-stats',
  );
  const input = page.locator('#input');
  const output = page.locator('#output');
  const runBtn = page.locator('button.run');
  const langSelect = page.locator('#opt-language');

  // 1. Analyze JavaScript source
  const jsSource = `// DevForge Server
import http from 'http';

/**
 * Request Handler
 */
function handle(req, res) {
  // respond ok
  res.end('ok');
}

export default handle;`;

  await input.fill(jsSource);
  await runBtn.click();
  await expect(output).toHaveValue(/"language": "JAVASCRIPT"/);

  let result = JSON.parse(await output.inputValue());
  expect(result.language).toBe('JAVASCRIPT');
  expect(result.lines.total).toBe(12);
  expect(result.lines.blank).toBe(2);
  expect(result.lines.comments).toBe(5); // // DevForge Server, /**, * Request Handler, */, // respond ok
  expect(result.lines.code).toBe(5); // import, function, res.end, }, export default
  expect(result.lineMetrics.longestLine).toBeGreaterThan(0);
  expect(result.sizes.characters).toBeGreaterThan(0);

  // 2. Analyze Python source with language selection
  const pySource = `# Python service
import os

def handler(event):
    # respond ok
    return {'status': 'ok'}`;

  await langSelect.selectOption('Python');
  await input.fill(pySource);
  await runBtn.click();
  await expect(output).toHaveValue(/"language": "PYTHON"/);

  result = JSON.parse(await output.inputValue());
  expect(result.language).toBe('PYTHON');
  expect(result.lines.total).toBe(6);
  expect(result.lines.blank).toBe(1);
  expect(result.lines.comments).toBe(2); // # Python service, # respond ok
  expect(result.lines.code).toBe(3); // import, def, return

  // Restore default language for the remaining checks
  await langSelect.selectOption('JavaScript');

  // 3. Test Example button
  await page.locator('#example').click();
  await runBtn.click();
  await expect(output).toHaveValue(/"language": "JAVASCRIPT"/);
  result = JSON.parse(await output.inputValue());
  expect(result.lines.total).toBeGreaterThan(0);

  // 4. Test Clear button
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');

  // 5. Empty input error validation
  await runBtn.click();
  await expect(page.getByRole('status')).toContainText(
    'Error: Input is empty. Enter source code to analyze.',
  );

  // 6. Verify layout responsiveness
  await verifyWorkspaceLayouts(page, 'code-stats');
  expect(errors).toEqual([]);
});
