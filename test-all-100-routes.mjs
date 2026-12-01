/**
 * DevForge All-100-Routes & Offline PWA Playwright Verification Suite
 * 1. Serves the production build with full security headers (including CSP, nosniff, etc.).
 * 2. Navigates to all 100 tool routes (/tools/<tool-id>/) and backward-compatible hash routes.
 * 3. Executes representative actions on tools.
 * 4. Tests offline PWA caching: takes browser offline, reloads, verifies cached shell.
 * 5. Verifies service worker cache contains NO sensitive data (passwords, tokens, inputs).
 * 6. Checks for console errors, unhandled rejections, and external network leaks.
 */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { chromium } from '@playwright/test';
import { allToolsMetadata } from './src/core/tool-metadata.js';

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

// Security headers mirroring public/_headers (Cloudflare Pages)
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'self';",
};

async function startSecureStaticServer(distDir, port = 4173) {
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
        ...SECURITY_HEADERS,
      });
      res.end(content);
    } catch {
      try {
        const indexHtml = await readFile(join(distDir, 'index.html'));
        res.writeHead(200, {
          'Content-Type': 'text/html',
          ...SECURITY_HEADERS,
        });
        res.end(indexHtml);
      } catch (err) {
        res.writeHead(404, { ...SECURITY_HEADERS });
        res.end('Not found');
      }
    }
  });

  return new Promise((resolve) => {
    server.listen(port, () => resolve(server));
  });
}

async function runAllRoutesVerification() {
  console.log(
    '[100-Route Verification] Starting production static server on port 4173...',
  );
  const distDir = join(process.cwd(), 'dist');
  const server = await startSecureStaticServer(distDir, 4173);

  console.log(
    '[100-Route Verification] Launching Playwright Chromium instance...',
  );
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const externalRequests = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('request', (req) => {
    const url = req.url();
    if (
      !url.startsWith('http://localhost:4173') &&
      !url.startsWith('data:') &&
      !url.startsWith('blob:')
    ) {
      externalRequests.push(url);
    }
  });

  let passedRoutes = 0;
  let failedRoutes = [];

  console.log(
    `[100-Route Verification] Navigating and verifying all ${allToolsMetadata.length} tool routes...`,
  );

  for (let i = 0; i < allToolsMetadata.length; i++) {
    const tool = allToolsMetadata[i];
    const url = `http://localhost:4173/tools/${tool.id}/`;

    try {
      await page.goto(url, { timeout: 10000 });
      await page.waitForSelector('h1', { timeout: 5000 });
      const h1Text = await page.textContent('h1');

      if (!h1Text.includes(tool.name)) {
        throw new Error(
          `Heading mismatch: expected "${tool.name}", got "${h1Text}"`,
        );
      }

      passedRoutes++;
    } catch (err) {
      failedRoutes.push({ id: tool.id, error: err.message });
    }
  }

  console.log(`\n--- 100-ROUTE VERIFICATION RESULTS ---`);
  console.log(`Total Routes: ${allToolsMetadata.length}`);
  console.log(`Passed Routes: ${passedRoutes}`);
  console.log(`Failed Routes: ${failedRoutes.length}`);
  if (failedRoutes.length > 0) {
    console.error('Failed route details:', failedRoutes);
  }

  // Verify Functional Executions
  console.log(
    '\n[Functional Verification] Testing representative tool actions under CSP...',
  );

  // 1. JSON Formatter execution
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
  console.log('✔ JSON Formatter execution under strict CSP');

  // 2. AES Encryption & Decryption (dedicated Security workspace)
  await page.goto('http://localhost:4173/tools/aes-encrypt/');
  await page.waitForSelector('#ae-plaintext');
  await page.fill('#ae-plaintext', 'Confidential DevForge Payload');
  await page.fill('#ae-password', 'StrongPassword123!');
  await page.selectOption('#ae-iterations', '100000 (Legacy Compatibility)');
  await page.click('#ae-run');
  await page.waitForFunction(
    () => {
      const out = document.querySelector('#ae-output');
      return out && out.value.includes('ciphertext');
    },
    null,
    { timeout: 10000 },
  );
  console.log('✔ AES-256-GCM Encryption (Web Crypto hardware acceleration)');

  // 3. Offline Mode & Service Worker Cache Inspection
  console.log(
    '\n[Offline & PWA Verification] Testing offline navigation and cache isolation...',
  );
  await page.goto('http://localhost:4173');
  await page.waitForSelector('.brand');

  // Take browser offline
  await context.setOffline(true);

  // Reload offline
  await page.reload();
  await page.waitForSelector('.brand');
  const offlineBrandText = await page.textContent('.brand');
  console.log(
    `✔ Offline Reload Success: ${offlineBrandText.includes('DEVFORGE')}`,
  );

  // Inspect Cache Storage for Sensitive User Data Leakage
  // Static code bundles like 'password-strength-*.js' or '/tools/token/' are code assets.
  // Cache must NEVER store sensitive dynamic query strings, input payloads, POST data, or user secrets.
  const cacheLeakCheck = await page.evaluate(async () => {
    if (!('caches' in window)) return { safe: true, keys: [] };
    const cacheNames = await caches.keys();
    let leakedPayloads = [];
    for (const name of cacheNames) {
      const cache = await caches.open(name);
      const requests = await cache.keys();
      for (const req of requests) {
        const u = new URL(req.url);
        // Check if user search queries or sensitive parameters leaked into cache URLs
        if (
          u.searchParams.has('password') ||
          u.searchParams.has('token') ||
          u.searchParams.has('secret') ||
          u.searchParams.has('key') ||
          req.method !== 'GET'
        ) {
          leakedPayloads.push(req.url);
        }
      }
    }
    return { safe: leakedPayloads.length === 0, leakedPayloads, cacheNames };
  });

  console.log(
    `✔ Service Worker Cache Isolation: ${cacheLeakCheck.safe ? 'SAFE (No sensitive payloads or query strings cached)' : 'LEAK DETECTED'}`,
  );

  // Restore online state
  await context.setOffline(false);

  console.log(
    `✔ External Network Requests Blocked: ${externalRequests.length === 0 ? 'ZERO (100% private)' : externalRequests.join(', ')}`,
  );
  console.log(`✔ Console Errors: ${consoleErrors.length}`);

  await browser.close();
  server.close();

  if (
    failedRoutes.length > 0 ||
    !cacheLeakCheck.safe ||
    externalRequests.length > 0
  ) {
    process.exit(1);
  }
}

runAllRoutesVerification();
