/**
 * Accessibility & Responsive Regression Suite (Phase 25C)
 *
 * App-wide, interaction-level checks against the local production build:
 *  - WCAG 1.4.3 contrast for the shared editor chrome and line numbers (both themes)
 *  - WCAG 1.4.10 horizontal overflow across the viewport matrix (both themes)
 *  - WCAG 2.1.1 / 2.4.3 command-palette keyboard operation and focus restoration
 *  - WCAG 4.1.2 status live region presence
 *  - WCAG 2.3.3 prefers-reduced-motion disables non-essential animation
 *  - WCAG 1.1.1 / 4.1.2 accessible names for representative controls
 *
 * These are automated checks only and do not constitute WCAG certification.
 */

import { before, test } from 'node:test';
import { expect } from '@playwright/test';
import { startWorkspaceBrowser, openWorkspace } from './browser.mjs';

const browserName = process.env.DEVFORGE_TEST_BROWSER || 'chromium';
let session;

before(async (t) => {
  session = await startWorkspaceBrowser(t, browserName);
});

test('shared editor chrome and line numbers meet 4.5:1 contrast in both themes', async (t) => {
  const { page } = await openWorkspace(t, session, 'json');
  for (const theme of ['dark', 'light']) {
    if (theme === 'light')
      await page.getByRole('button', { name: 'Switch theme' }).click();
    await page.waitForTimeout(80);
    const values = await page.evaluate(
      (selectors) => {
        function parse(s) {
          const m = s.match(/rgba?\(([^)]+)\)/);
          if (!m) return null;
          const p = m[1].split(',').map(parseFloat);
          return { r: p[0], g: p[1], b: p[2] };
        }
        function lum(c) {
          const a = [c.r, c.g, c.b].map((v) => {
            v /= 255;
            return v <= 0.03928
              ? v / 12.92
              : Math.pow((v + 0.055) / 1.055, 2.4);
          });
          return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
        }
        function effBg(el) {
          let n = el;
          while (n) {
            const bg = getComputedStyle(n).backgroundColor;
            const m = bg.match(/rgba?\(([^)]+)\)/);
            if (m) {
              const p = m[1].split(',').map(parseFloat);
              if ((p[3] ?? 1) === 1) return bg;
            }
            n = n.parentElement;
          }
          return 'rgb(255,255,255)';
        }
        return Object.fromEntries(
          selectors.map((s) => {
            const el = document.querySelector(s);
            if (!el) return [s, null];
            const L1 = lum(parse(getComputedStyle(el).color));
            const L2 = lum(parse(effBg(el)));
            const hi = Math.max(L1, L2),
              lo = Math.min(L1, L2);
            return [s, Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100];
          }),
        );
      },
      [
        '.editor-title',
        '.editor-stats',
        '.editor-head .ghost',
        '#in-lines',
        '#out-lines',
      ],
    );
    for (const [sel, r] of Object.entries(values)) {
      expect(r, `${sel} contrast in ${theme}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test('no horizontal document overflow across the viewport matrix in both themes', async (t) => {
  const routes = [
    '/',
    '/tools/json/',
    '/tools/color-converter/',
    '/tools/csv-viewer/',
  ];
  const widths = [320, 375, 390, 430, 768, 1024, 1440, 1920];
  const { page } = await openWorkspace(t, session, 'json');
  for (const theme of ['dark', 'light']) {
    if (theme === 'light' && (await page.locator('html.light').count()) === 0)
      await page.getByRole('button', { name: 'Switch theme' }).click();
    for (const route of routes) {
      await page.goto(session.origin + route);
      await expect(page.locator('#app header')).toBeVisible();
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        const dims = await page.evaluate(() => ({
          s: document.documentElement.scrollWidth,
          c: document.documentElement.clientWidth,
        }));
        expect(
          dims.s,
          `${route} overflow at ${width}px ${theme}`,
        ).toBeLessThanOrEqual(dims.c);
      }
    }
  }
});

test('command palette supports keyboard open, navigate, select and focus restore', async (t) => {
  const { page } = await openWorkspace(t, session, 'json');
  await page.locator('#palette-trigger').focus();
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'DevForge Command Palette' });
  await expect(dialog).toBeVisible();
  await expect(page.locator('#palette-input')).toBeFocused();
  await page.locator('#palette-input').fill('base64');
  const firstSelected = page.locator('.palette-item.selected');
  await expect(firstSelected).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.locator('#palette-trigger')).toBeFocused();
  expect(page.url()).toContain('/tools/');
});

test('workspace exposes a status live region and controls have accessible names', async (t) => {
  const { page } = await openWorkspace(t, session, 'json');
  await expect(page.locator('#status[role="status"]')).toHaveCount(1);
  const missing = await page.evaluate(() => {
    function name(el) {
      return (
        el.getAttribute('aria-label') ||
        el.getAttribute('title') ||
        (el.labels && el.labels.length
          ? [...el.labels].map((l) => l.textContent).join(' ')
          : '') ||
        (el.tagName === 'BUTTON' || el.tagName === 'A' ? el.textContent : '')
      ).trim();
    }
    return [...document.querySelectorAll('button, a, input, select, textarea')]
      .filter((el) => el.getClientRects().length > 0 && !el.disabled)
      .filter((el) => !name(el))
      .map(
        (el) =>
          el.tagName + (el.id ? '#' + el.id : '') + '.' + (el.className || ''),
      );
  });
  expect(missing, 'controls without accessible name').toEqual([]);
});

test('prefers-reduced-motion disables non-essential animation', async (t) => {
  const { page } = await openWorkspace(t, session, 'json');
  await page.goto(session.origin + '/');
  await expect(page.locator('#app header')).toBeVisible();
  const anyAnim = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('*')].some(
        (el) => getComputedStyle(el).animationName !== 'none',
      ),
    );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForTimeout(60);
  const animating = await anyAnim();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(60);
  expect(await anyAnim(), 'no running animation under reduced motion').toBe(
    false,
  );
  expect(animating, 'signature animation present without reduced-motion').toBe(
    true,
  );
});
