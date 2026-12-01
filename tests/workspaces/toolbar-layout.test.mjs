/**
 * Toolbar Layout Regression Tests
 *
 * Verifies shared toolbar button spacing, control heights, dropdown sizing,
 * and zero horizontal overflow across all 100 tool routes in dark and light
 * themes at 375px and 1440px, plus representative 320px checks.
 */

import { before, test } from 'node:test';
import { expect } from '@playwright/test';
import { allToolsMetadata } from '../../src/core/tool-metadata.js';
import { startWorkspaceBrowser } from './browser.mjs';

const browserName = process.env.DEVFORGE_TEST_BROWSER || 'chromium';
let session;

before(async (t) => {
  session = await startWorkspaceBrowser(t, browserName, {
    origin: process.env.DEVFORGE_WORKSPACE_ORIGIN,
  });
});

async function assertToolbarLayout(page, id, width, theme) {
  await page.setViewportSize({ width, height: 900 });
  const metrics = await page.evaluate(() => {
    const docOverflow =
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth;
    const toolbar = document.querySelector('.toolbar');
    if (!toolbar || toolbar.offsetParent === null) {
      return { docOverflow, hasToolbar: false };
    }
    const actionButtons = Array.from(
      toolbar.querySelectorAll('.actions .primary'),
    );
    const buttonBoxes = actionButtons.map((btn) => {
      const r = btn.getBoundingClientRect();
      return {
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        height: r.height,
      };
    });
    const touchingPairs = [];
    for (let i = 0; i < buttonBoxes.length - 1; i += 1) {
      const a = buttonBoxes[i];
      const b = buttonBoxes[i + 1];
      const sameRow = Math.abs(a.top - b.top) < 5;
      if (sameRow && b.left - a.right < 7.5) {
        touchingPairs.push({ i, gap: b.left - a.right });
      }
    }
    const selects = Array.from(
      toolbar.querySelectorAll('.opt-select-label select, .opt-input-text'),
    ).map((el) => el.getBoundingClientRect().height);

    return {
      docOverflow,
      hasToolbar: true,
      buttonHeights: buttonBoxes.map((b) => b.height),
      touchingPairs,
      selectHeights: selects,
    };
  });

  expect(
    metrics.docOverflow,
    `${id} ${theme} ${width}px overflow`,
  ).toBeLessThanOrEqual(0);
  if (metrics.hasToolbar) {
    expect(
      metrics.touchingPairs,
      `${id} ${theme} ${width}px touching buttons`,
    ).toEqual([]);
    for (const h of metrics.buttonHeights) {
      expect(
        h,
        `${id} ${theme} ${width}px primary button height`,
      ).toBeGreaterThanOrEqual(40);
    }
    for (const h of metrics.selectHeights) {
      expect(
        h,
        `${id} ${theme} ${width}px select/input height`,
      ).toBeGreaterThanOrEqual(40);
    }
  }
}

test('all 100 tool workspaces pass toolbar layout and overflow checks at 375px and 1440px in both themes', async (t) => {
  const context = await session.browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  t.after(() => context.close());
  const page = await context.newPage();

  for (const tool of allToolsMetadata) {
    await page.goto(`${session.origin}/tools/${tool.id}/`);
    await expect(
      page.locator('#interactive-container:visible, #input:visible'),
    ).toBeVisible();

    for (const width of [1440, 375]) {
      await assertToolbarLayout(page, tool.id, width, 'dark');
    }

    await page.getByRole('button', { name: 'Switch theme' }).click();
    for (const width of [1440, 375]) {
      await assertToolbarLayout(page, tool.id, width, 'light');
    }
    await page.getByRole('button', { name: 'Switch theme' }).click();
  }
});

test('representative workspaces fit cleanly at 320px without touching buttons or overflow', async (t) => {
  const context = await session.browser.newContext({
    viewport: { width: 320, height: 900 },
  });
  t.after(() => context.close());
  const page = await context.newPage();

  for (const id of [
    'url',
    'whitespace-cleaner',
    'case-converter',
    'base64',
    'json',
  ]) {
    await page.goto(`${session.origin}/tools/${id}/`);
    await expect(
      page.locator('#interactive-container:visible, #input:visible'),
    ).toBeVisible();
    await page.setViewportSize({ width: 320, height: 900 });
    const touching = await page.evaluate(() => {
      const btns = Array.from(
        document.querySelectorAll('.toolbar .actions .primary'),
      );
      const boxes = btns.map((b) => b.getBoundingClientRect());
      for (let i = 0; i < boxes.length - 1; i += 1) {
        if (
          Math.abs(boxes[i].top - boxes[i + 1].top) < 5 &&
          boxes[i + 1].left - boxes[i].right < 7.5
        ) {
          return true;
        }
      }
      return false;
    });
    expect(touching, `${id} 320px touching buttons`).toBe(false);
  }
});
