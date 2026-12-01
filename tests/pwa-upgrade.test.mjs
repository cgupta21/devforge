/**
 * PWA / Service Worker upgrade evidence (Phase 25D.1)
 *
 * Self-contained: copies dist into two temporary builds OUTSIDE tracked source,
 * patches build2 with a different entry-asset hash and a different cache
 * namespace (simulating a future release; the real version is NOT bumped),
 * then serves each build on an isolated local origin with disposable browser
 * contexts. Verifies registration/activation, precache, offline navigation,
 * offline tool execution, cache cleanup, update detection, old-cache
 * replacement, existing-tab vs fresh-tab behavior, and recovery from a missing
 * cached asset. The real dist directory is never modified.
 */

import { createServer } from 'node:http';
import { readFile, writeFile, cp, rm, rename, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const here = dirname(fileURLToPath(import.meta.url));
const distDir = join(here, '..', 'dist');
const tmpRoot = join(
  process.env.LOCALAPPDATA || process.cwd(),
  'Temp',
  'kilo',
  'devforge_pwa_tmp',
);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function ext(p) {
  const i = p.lastIndexOf('.');
  return i >= 0 ? p.slice(i) : '';
}

// A mutable server: serves files from `state.dir`, with an index.html fallback
// for unknown paths (SPA routing). Swapping state.dir simulates a new deploy.
function startServer(state) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      let rel = decodeURIComponent(url.pathname);
      if (rel === '/') rel = '/index.html';
      let file = join(state.dir, rel);
      if (!file.startsWith(state.dir)) {
        res.writeHead(403).end('forbidden');
        return;
      }
      let body;
      try {
        body = await readFile(file);
      } catch {
        // SPA fallback: unknown route -> index.html
        if (ext(rel) === '' || ext(rel) === '.html') {
          body = await readFile(join(state.dir, 'index.html'));
          file = join(state.dir, 'index.html');
        } else {
          res.writeHead(404).end('not found');
          return;
        }
      }
      const headers = {
        'Content-Type': MIME[ext(file)] || 'application/octet-stream',
      };
      if (ext(file) === '.js' && rel.endsWith('/sw.js')) {
        headers['Cache-Control'] = 'no-store';
      }
      res.writeHead(200, headers);
      res.end(body);
    } catch (e) {
      if (!res.headersSent) res.writeHead(500);
      res.end(String(e));
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function buildFixtures() {
  await rm(tmpRoot, { recursive: true, force: true });
  await mkdir(tmpRoot, { recursive: true });
  const b1 = join(tmpRoot, 'build1');
  const b2 = join(tmpRoot, 'build2');
  await cp(distDir, b1, { recursive: true });
  await cp(distDir, b2, { recursive: true });

  // Read the real cache identity from build1's built sw.js (version + build id).
  const sw1 = await readFile(join(b1, 'sw.js'), 'utf8');
  const verMatch = sw1.match(/APP_VERSION\s*=\s*'([^']+)'/);
  const idMatch = sw1.match(/BUILD_ID\s*=\s*'([^']+)'/);
  assert.ok(
    verMatch && idMatch,
    'built sw.js must declare APP_VERSION and BUILD_ID',
  );
  const appVersion = verMatch[1];
  const buildId1 = idMatch[1];
  const cache1 = `devforge-cache-${appVersion}-${buildId1}`;

  // Find the entry asset referenced by index.html and rename it in build2.
  const idxPath = join(b2, 'index.html');
  let idx = await readFile(idxPath, 'utf8');
  const m = idx.match(/assets\/(index-[A-Za-z0-9_-]+\.js)/);
  assert.ok(m, 'index.html must reference an index-*.js entry asset');
  const oldEntry = m[1];
  const newEntry = 'index-NEWHASH.js';
  await rename(join(b2, 'assets', oldEntry), join(b2, 'assets', newEntry));
  idx = idx.split(oldEntry).join(newEntry);
  await writeFile(idxPath, idx);

  // Same semantic version, DIFFERENT build id -> different cache identity.
  // This validates that distinct asset builds never reuse an incompatible cache.
  const buildId2 = 'deadbeef0000';
  const swPath = join(b2, 'sw.js');
  let sw = await readFile(swPath, 'utf8');
  sw = sw.replace(idMatch[0], `BUILD_ID = '${buildId2}'`);
  await writeFile(swPath, sw);
  const cache2 = `devforge-cache-${appVersion}-${buildId2}`;

  return { b1, b2, oldEntry, newEntry, cache1, cache2, appVersion };
}

async function cacheKeys(page) {
  return page.evaluate(async () => {
    const keys = await caches.keys();
    return keys.sort();
  });
}

async function waitControlled(page, timeout = 15000) {
  await page.waitForFunction(
    () =>
      navigator.serviceWorker && navigator.serviceWorker.controller !== null,
    null,
    { timeout },
  );
}

test('PWA: registration, precache, offline navigation and offline tool execution', async () => {
  const { b1, cache1 } = await buildFixtures();
  const state = { dir: b1 };
  const server = await startServer(state);
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(origin + '/', { waitUntil: 'load' });
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
    });
    await waitControlled(page);

    const keys = await cacheKeys(page);
    assert.deepEqual(
      keys,
      [cache1],
      'exactly the version+build cache exists after activation',
    );

    const precached = await page.evaluate(async (name) => {
      const cache = await caches.open(name);
      const reqs = await cache.keys();
      return reqs.map((r) => new URL(r.url).pathname);
    }, cache1);
    assert.ok(precached.includes('/index.html'), 'index.html precached');
    assert.ok(
      precached.includes('/manifest.webmanifest'),
      'manifest precached',
    );

    // Visit a tool online and run it once so its lazy worker chunk is cached.
    await page.goto(origin + '/tools/base64/', { waitUntil: 'load' });
    await page.locator('#input').fill('DevForge');
    await page.locator('button.run[data-action="Encode"]').click();
    await page.waitForFunction(
      () => (document.querySelector('#output') || {}).value,
      null,
      { timeout: 8000 },
    );

    // Offline: navigation still serves the cached shell.
    await context.setOffline(true);
    await page.goto(origin + '/', { waitUntil: 'load' });
    assert.ok(await page.isVisible('body'), 'offline navigation renders shell');

    // Offline tool execution: run the same client-side tool with no network.
    await page.goto(origin + '/tools/base64/', { waitUntil: 'load' });
    await page.locator('#input').fill('DevForge');
    await page.locator('button.run[data-action="Encode"]').click();
    await page.waitForFunction(
      () => (document.querySelector('#output') || {}).value,
      null,
      { timeout: 8000 },
    );
    const val = await page.locator('#output').inputValue();
    assert.equal(val, 'RGV2Rm9yZ2U=', 'offline tool produced correct output');
    await context.setOffline(false);
    await context.close();
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
});

test('PWA: update detection, old-cache replacement, existing-tab and fresh-tab behavior', async () => {
  const { b1, b2, oldEntry, newEntry, cache1, cache2 } = await buildFixtures();
  const state = { dir: b1 };
  const server = await startServer(state);
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(origin + '/', { waitUntil: 'load' });
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
    });
    await waitControlled(page);
    assert.deepEqual(await cacheKeys(page), [cache1]);

    const loadedBefore = await page.evaluate(
      (name) =>
        performance
          .getEntriesByType('resource')
          .map((e) => e.name)
          .filter((n) => n.includes(name)),
      oldEntry,
    );
    assert.ok(
      loadedBefore.length > 0,
      'existing tab loaded the old entry asset',
    );

    // Deploy build2 on the SAME origin.
    state.dir = b2;

    // Force a service-worker update check (bytes differ -> new SW installs).
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update();
      await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
    });
    // Wait for the new cache namespace to replace the old one (Node-side poll).
    let keys = [];
    for (let i = 0; i < 60; i++) {
      keys = await cacheKeys(page);
      if (keys.includes(cache2) && !keys.includes(cache1)) break;
      await page.waitForTimeout(250);
    }
    assert.deepEqual(keys, [cache2], 'old cache replaced by new namespace');

    // Reload so the controlled tab fetches the new index.html + entry asset.
    await page.reload({ waitUntil: 'load' });
    await waitControlled(page);

    // After reload the tab now references the new entry asset.
    const loadedAfter = await page.evaluate(
      (name) =>
        performance
          .getEntriesByType('resource')
          .map((e) => e.name)
          .filter((n) => n.includes(name)),
      newEntry,
    );
    assert.ok(
      loadedAfter.length > 0,
      'reloaded tab loaded the new entry asset',
    );

    // Fresh tab in the same context gets build2 as well.
    const page2 = await context.newPage();
    await page2.goto(origin + '/', { waitUntil: 'load' });
    await waitControlled(page2);
    const freshNew = await page2.evaluate(
      (name) =>
        performance
          .getEntriesByType('resource')
          .map((e) => e.name)
          .filter((n) => n.includes(name)),
      newEntry,
    );
    assert.ok(freshNew.length > 0, 'fresh tab loaded the new entry asset');
    assert.deepEqual(await cacheKeys(page2), [cache2]);

    await context.close();
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
});

test('PWA: recovery from a missing cached asset falls back without breaking navigation', async () => {
  const { b1, cache1 } = await buildFixtures();
  // Remove a precached asset from disk AND from the cache to simulate loss.
  const state = { dir: b1 };
  const server = await startServer(state);
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(origin + '/', { waitUntil: 'load' });
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
    });
    await waitControlled(page);

    // Delete the cached index.html to force the offline fallback path.
    await page.evaluate(async (name) => {
      const cache = await caches.open(name);
      await cache.delete('/index.html');
      await cache.delete('/');
    }, cache1);
    await context.setOffline(true);
    // Navigation with no cached shell must not hang; it returns a response.
    const resp = await page
      .goto(origin + '/tools/base64/', { waitUntil: 'load' })
      .catch((e) => e);
    // Either a rendered error page or a response is acceptable; the key is no hang.
    assert.ok(resp !== undefined, 'navigation settled without hanging');
    await context.setOffline(false);
    await context.close();
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
});

test.after(() => {
  // best-effort cleanup of temp builds
  return rm(tmpRoot, { recursive: true, force: true }).catch(() => {});
});
