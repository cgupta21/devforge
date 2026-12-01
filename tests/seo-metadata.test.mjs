/**
 * SEO metadata regression (Phase 25D.1)
 *
 * Validates the generated production build (dist) that the standard
 * `npm run build` (no SITE_URL set) emits absolute canonical, og:url and
 * og:image URLs for every canonical page, with unique routes, valid
 * structured data, and a consistent sitemap/robots/llms. Guards the
 * SITE_URL default correction so a future regression cannot silently drop
 * canonical metadata again. Requires dist to be built first.
 */

import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, '..', 'dist');
const PROD = 'https://devforge-tools.pages.dev';

const ext = (p) => {
  const i = p.lastIndexOf('.');
  return i >= 0 ? p.slice(i) : '';
};

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

function routeOf(file) {
  let rel = file.slice(dist.length).replace(/\\/g, '/');
  rel = rel.replace(/^\/+/, '');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html'))
    return '/' + rel.slice(0, -'index.html'.length);
  return '/' + rel;
}

test('dist exists and has exactly 107 canonical pages plus 404 and verification file', async () => {
  const files = await walk(dist);
  const html = files.filter((f) => ext(f) === '.html');
  const canonical = html.filter(
    (f) => !f.endsWith('404.html') && !/google[0-9a-f]+\.html/.test(f),
  );
  assert.equal(canonical.length, 107, 'exactly 107 canonical pages');
  assert.ok(
    html.some((f) => f.endsWith('404.html')),
    '404.html present',
  );
});

test('every canonical page has absolute canonical, og:url, og:image and valid JSON-LD', async () => {
  const files = (await walk(dist)).filter((f) => ext(f) === '.html');
  const canonical = files.filter(
    (f) => !f.endsWith('404.html') && !/google[0-9a-f]+\.html/.test(f),
  );
  const seen = new Set();
  for (const f of canonical) {
    const c = await readFile(f, 'utf8');
    const route = routeOf(f);
    const expected = `${PROD}${route === '/' ? '/' : route}`;

    const canMatch = c.match(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/);
    assert.ok(canMatch, `${route}: missing canonical`);
    assert.equal(canMatch[1], expected, `${route}: canonical mismatch`);
    const pathPart = canMatch[1].slice(PROD.length);
    assert.ok(
      !pathPart.includes('//'),
      `${route}: duplicate slash in canonical path`,
    );

    const ogUrl = (c.match(
      /<meta[^>]+property="og:url"[^>]+content="([^"]*)"/,
    ) || [])[1];
    assert.equal(ogUrl, expected, `${route}: og:url mismatch`);

    const ogImage = (c.match(
      /<meta[^>]+property="og:image"[^>]+content="([^"]*)"/,
    ) || [])[1];
    assert.ok(
      ogImage && ogImage.startsWith(PROD + '/'),
      `${route}: og:image not absolute prod URL`,
    );

    assert.ok(
      !/localhost|undefined|null/.test(canMatch[1] + ogUrl + ogImage),
      `${route}: localhost/undefined URL`,
    );

    const ld = c.match(
      /<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/,
    );
    if (ld) {
      assert.doesNotThrow(() => JSON.parse(ld[1]), `${route}: invalid JSON-LD`);
    }

    assert.ok(!seen.has(expected), `${route}: duplicate canonical ${expected}`);
    seen.add(expected);
  }
  assert.equal(seen.size, 107, '107 unique canonical routes');
});

test('og:image asset exists in dist', async () => {
  const st = await stat(join(dist, 'brand', 'social-preview.png')).catch(
    () => null,
  );
  assert.ok(st && st.size > 0, 'brand/social-preview.png exists');
});

test('sitemap.xml lists exactly the 107 canonical routes', async () => {
  const sitemap = await readFile(join(dist, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 107, '107 sitemap locs');
  assert.ok(
    locs.every((u) => u.startsWith(PROD + '/')),
    'all sitemap locs absolute prod',
  );
  assert.equal(new Set(locs).size, 107, 'sitemap locs unique');
});

test('robots.txt references the sitemap and does not block crawling', async () => {
  const robots = await readFile(join(dist, 'robots.txt'), 'utf8');
  assert.ok(
    /Sitemap:\s*https?:\/\//i.test(robots),
    'robots has absolute Sitemap',
  );
  assert.ok(
    !/Disallow:\s*\/+\s*$/m.test(robots),
    'robots does not disallow all',
  );
});

test('llms.txt references the production origin', async () => {
  const llms = await readFile(join(dist, 'llms.txt'), 'utf8');
  assert.ok(llms.includes(PROD), 'llms.txt mentions prod origin');
});
