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

test('markdown-preview renders sanitized HTML, tables, headings, and code blocks', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'markdown-preview',
  );
  const input = page.locator('#input');
  const runBtn = page.locator('button.run');
  const interactive = page.locator('#interactive-container');

  const markdownSample = `# Architecture Overview

DevForge is a local developer platform.

| Feature | Support |
| :--- | :--- |
| Privacy | 100% |
| Tools | 100 |

\`\`\`javascript
const anvil = 'DevForge';
\`\`\`

<script>window.__md_xss = true;</script>
<img src="invalid" onerror="window.__md_xss = true;" />
`;

  await input.fill(markdownSample);
  await runBtn.click();

  // 1. Verify rendered preview container becomes visible
  await expect(interactive).toBeVisible();

  // 2. Verify rendered DOM content
  const previewBody = interactive.locator('.rendered-markdown-body');
  await expect(previewBody.locator('h1')).toHaveText('Architecture Overview');
  await expect(previewBody.locator('table')).toBeVisible();
  await expect(previewBody.locator('th').first()).toHaveText('Feature');
  await expect(previewBody.locator('code')).toContainText('const anvil');

  // 3. Security verification: Ensure scripts and unsafe inline handlers are sanitized
  expect(await previewBody.locator('script').count()).toBe(0);
  const leakedXss = await page.evaluate(() => Boolean(window.__md_xss));
  expect(leakedXss).toBe(false);

  // 4. Test View Tabs toggle (Rendered Preview vs Raw Output)
  const rawTab = page.locator('.view-tab[data-view="raw"]');
  const renderedTab = page.locator('.view-tab[data-view="rendered"]');
  if ((await rawTab.count()) > 0) {
    await rawTab.click();
    await expect(page.locator('#editors-area')).toBeVisible();
    await renderedTab.click();
    await expect(interactive).toBeVisible();
  }

  // 5. Test Example action
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('Welcome to **Markdown Preview**');

  // 6. Test Clear action
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'markdown-preview');
  expect(errors).toEqual([]);
});

test('html-preview renders HTML inside an opaque isolated sandbox iframe', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'html-preview',
  );
  const input = page.locator('#input');
  const runBtn = page.locator('button.run');
  const interactive = page.locator('#interactive-container');

  const htmlSample = `<!DOCTYPE html>
<html>
<head>
  <style>h2 { color: #D12F2F; }</style>
</head>
<body>
  <h2>DevForge Sandbox</h2>
  <p id="content">Secured Document Rendering</p>
  <script>
    try {
      window.parent.__sandbox_leaked = true;
    } catch (e) {}
  </script>
</body>
</html>`;

  await input.fill(htmlSample);
  await runBtn.click();

  // 1. Verify preview container is visible
  await expect(interactive).toBeVisible();

  // 2. Verify iframe presence and opaque sandbox attribute
  const iframe = interactive.locator('iframe.preview-sandbox-iframe');
  await expect(iframe).toBeVisible();
  // An opaque sandbox must have empty sandbox="" attribute or restrictive tokens without allow-same-origin or allow-scripts
  const sandboxAttr = await iframe.getAttribute('sandbox');
  expect(sandboxAttr).toBe('');

  // 3. Verify security: Script inside iframe could NOT access parent window
  const parentLeaked = await page.evaluate(() =>
    Boolean(window.__sandbox_leaked),
  );
  expect(parentLeaked).toBe(false);

  // 4. Test View Tabs (Sandboxed Preview vs Raw Output)
  const rawTab = page.locator('.view-tab[data-view="raw"]');
  const sandboxTab = page.locator('.view-tab[data-view="sandbox"]');
  if ((await rawTab.count()) > 0) {
    await rawTab.click();
    await expect(page.locator('#editors-area')).toBeVisible();
    await sandboxTab.click();
    await expect(interactive).toBeVisible();
  }

  // 5. Test Example action
  await page.locator('#example').click();
  expect(await input.inputValue()).toContain('<h1>Sandbox Preview</h1>');

  // 6. Test Clear action
  await page.locator('#clear').click();
  expect(await input.inputValue()).toBe('');

  await verifyWorkspaceLayouts(page, 'html-preview');
  expect(errors).toEqual([]);
});
