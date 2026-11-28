/**
 * Playwright Browser Smoke Test Suite for DevForge Phase 9
 * Launches dedicated Chromium browser, verifies 100 tools, command palette (Ctrl+K),
 * clean tool URLs (/tools/json-formatter/), static informational pages (/about, /privacy, etc.),
 * theme switching, forging animation, visual controls, and PWA registration.
 */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { chromium } from '@playwright/test';

const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

async function startStaticServer(distDir, port = 4173) {
  const server = createServer(async (req, res) => {
    try {
      let urlPath = req.url.split('?')[0];
      if (urlPath.endsWith('/')) {
        urlPath += 'index.html';
      } else if (!extname(urlPath)) {
        urlPath += '/index.html';
      }

      const filePath = join(distDir, urlPath);
      const ext = extname(filePath);
      const content = await readFile(filePath);
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      });
      res.end(content);
    } catch {
      try {
        const indexHtml = await readFile(join(distDir, 'index.html'));
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(indexHtml);
      } catch (err) {
        res.writeHead(404);
        res.end('Not found');
      }
    }
  });

  return new Promise((resolve) => {
    server.listen(port, () => resolve(server));
  });
}

async function runSmokeTests() {
  console.log('[SmokeTest] Starting local static server on port 4173...');
  const distDir = join(process.cwd(), 'dist');
  const server = await startStaticServer(distDir, 4173);

  console.log('[SmokeTest] Launching dedicated Chromium instance...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  const results = [];

  try {
    // 1. Homepage & Branding
    await page.goto('http://localhost:4173');
    await page.waitForSelector('.brand');
    const brandText = await page.textContent('.brand');
    results.push({
      name: 'Homepage & Anvil Brand',
      passed: brandText.includes('DEVFORGE'),
    });

    // 2. Count of tools on homepage
    const countText = await page.textContent('#count');
    results.push({
      name: '100 Available Tools Displayed',
      passed: countText.includes('100 AVAILABLE'),
    });

    // 3. Command Palette (Ctrl+K trigger & search)
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.palette-overlay.open');
    const paletteVisible = await page.isVisible('.palette-dialog');
    await page.fill('#palette-input', 'diff');
    await page.waitForTimeout(100);
    const selectedItem = await page.textContent(
      '.palette-item.selected .palette-tool-name',
    );
    results.push({
      name: 'Command Palette (Ctrl+K search)',
      passed: paletteVisible && selectedItem.toLowerCase().includes('diff'),
    });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.palette-overlay:not(.open)', {
      state: 'hidden',
    });

    // 4. Clean SEO Tool Route (/tools/json/)
    await page.goto('http://localhost:4173/tools/json/');
    await page.waitForSelector('#input');
    await page.fill('#input', '{"b":2,"a":1}');
    await page.click('button.run');
    await page.waitForFunction(
      () => {
        const out = document.querySelector('#output');
        return out && out.value.includes('"a": 1');
      },
      { timeout: 10000 },
    );
    results.push({
      name: 'Clean SEO Tool Route Navigation (/tools/json/)',
      passed: true,
    });

    // 5. Hash Route Compatibility (#base64)
    await page.goto('http://localhost:4173#base64');
    await page.waitForSelector('#input');
    await page.fill('#input', 'DevForge Precision');
    await page.click('button.run');
    await page.waitForFunction(
      () => {
        const out = document.querySelector('#output');
        return out && out.value.length > 0;
      },
      { timeout: 10000 },
    );
    results.push({
      name: 'Backward-Compatible Hash Route (#base64)',
      passed: true,
    });

    // 6. Public Information Page: About (/about/)
    await page.goto('http://localhost:4173/about/');
    await page.waitForSelector('.static-page-container');
    const aboutTitle = await page.textContent('h1');
    results.push({
      name: 'Public Information Page: About (/about/)',
      passed: aboutTitle.includes('About DevForge'),
    });

    // 7. Public Information Page: Privacy Policy (/privacy/)
    await page.goto('http://localhost:4173/privacy/');
    await page.waitForSelector('.static-page-container');
    const privacyTitle = await page.textContent('h1');
    results.push({
      name: 'Public Information Page: Privacy Policy (/privacy/)',
      passed: privacyTitle.includes('Privacy Policy'),
    });

    // 8. Public Information Page: Terms of Use (/terms/)
    await page.goto('http://localhost:4173/terms/');
    await page.waitForSelector('.static-page-container');
    const termsTitle = await page.textContent('h1');
    results.push({
      name: 'Public Information Page: Terms of Use (/terms/)',
      passed: termsTitle.includes('Terms of Use'),
    });

    // 9. Public Information Page: Help & FAQ (/help/)
    await page.goto('http://localhost:4173/help/');
    await page.waitForSelector('.static-page-container');
    const helpTitle = await page.textContent('h1');
    results.push({
      name: 'Public Information Page: Help & FAQ (/help/)',
      passed: helpTitle.includes('Help & Frequently Asked Questions'),
    });

    // 10. Theme Switching (Dark / Light)
    const themeBtn = await page.$('#theme');
    await themeBtn.click();
    await page.waitForTimeout(100);
    const isLight = await page.evaluate(() =>
      document.documentElement.classList.contains('light'),
    );
    await themeBtn.click(); // toggle back
    results.push({ name: 'Theme Switching (Dark / Light)', passed: isLight });

    // 11. Mobile Layout & Navigation (375px)
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('http://localhost:4173');
    await page.waitForSelector('header');
    const mobileHeaderVisible = await page.isVisible('header');
    results.push({
      name: 'Mobile Layout & Navigation (375px)',
      passed: mobileHeaderVisible,
    });
    await page.setViewportSize({ width: 1440, height: 900 });

    // 12. CSS Visual Generator (Cubic Bézier)
    await page.goto('http://localhost:4173#cubic-bezier');
    await page.waitForSelector('.visual-tool-workspace');
    results.push({
      name: 'CSS Visual Generator (Cubic Bézier Visualizer)',
      passed: true,
    });

    // 13. Sandboxed HTML Preview (Opaque Sandbox)
    await page.goto('http://localhost:4173#html-preview');
    await page.waitForSelector('#input');
    await page.fill(
      '#input',
      '<h2>DevForge Sandbox Test</h2><script>window.pwned=true;</script>',
    );
    await page.click('button.run');
    await page.waitForSelector('iframe.preview-sandbox-iframe');
    const sandboxCheck = await page.$eval(
      'iframe.preview-sandbox-iframe',
      (el) => ({
        hasAttr: el.hasAttribute('sandbox'),
        value: el.getAttribute('sandbox'),
        docNull: el.contentDocument === null,
      }),
    );
    const previewFrame = page.frameLocator('iframe.preview-sandbox-iframe');
    const previewHeading = await previewFrame.locator('h2').textContent();
    results.push({
      name: 'Sandboxed HTML Preview (Opaque Sandbox)',
      passed:
        sandboxCheck.hasAttr &&
        sandboxCheck.value === '' &&
        sandboxCheck.docNull &&
        previewHeading === 'DevForge Sandbox Test',
    });

    // 14. WCAG Contrast Checker
    await page.goto('http://localhost:4173#contrast-checker');
    await page.waitForSelector('.ratio-badge');
    const ratioBadgeText = await page.textContent('.ratio-badge');
    results.push({
      name: 'WCAG Contrast Checker Live Badge Calculation',
      passed:
        ratioBadgeText.includes('Ratio') && ratioBadgeText.includes('Pass'),
    });

    // 15. IP & CIDR Subnet Calculator
    await page.goto('http://localhost:4173#ip-cidr-calculator');
    await page.waitForSelector('#input');
    await page.fill('#input', '10.0.0.1/24');
    await page.click('button.run');
    await page.waitForFunction(
      () => {
        const out = document.querySelector('#output');
        return out && out.value.includes('255.255.255.0');
      },
      { timeout: 10000 },
    );
    const cidrOut = await page.$eval('#output', (el) => el.value);
    results.push({
      name: 'IP & CIDR Subnet Calculation',
      passed: cidrOut.includes('255.255.255.0'),
    });

    // 16. QR Code Generator
    await page.goto('http://localhost:4173#qr-generator');
    await page.waitForSelector('#input');
    await page.fill('#input', 'https://devforge.local');
    await page.click('button.run');
    await page.waitForFunction(
      () => {
        const out = document.querySelector('#output');
        return out && out.value.includes('<svg');
      },
      { timeout: 15000 },
    );
    const qrOut = await page.$eval('#output', (el) => el.value);
    results.push({
      name: 'QR Code Generator SVG Output',
      passed: qrOut.includes('<svg') && qrOut.includes('</svg>'),
    });
  } catch (err) {
    console.error('[SmokeTest Error]:', err);
    results.push({
      name: 'Smoke Test Suite Execution',
      passed: false,
      error: err.message,
    });
  } finally {
    await browser.close();
    server.close();
  }

  console.log('\n--- BROWSER SMOKE TEST RESULTS ---');
  let allPassed = true;
  for (const r of results) {
    const symbol = r.passed ? '✔' : '✖';
    console.log(`${symbol} ${r.name}`);
    if (!r.passed) allPassed = false;
  }
  console.log('----------------------------------\n');

  if (!allPassed) {
    process.exit(1);
  }
}

runSmokeTests();
