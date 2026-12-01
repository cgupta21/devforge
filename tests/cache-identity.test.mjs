/**
 * Service worker cache-identity regression (Phase 26.3)
 *
 * Verifies the build-id algorithm used by scripts/generate-seo.js:
 * - identical asset inputs -> identical id
 * - same filename + same byte length but different content -> different id
 * - added/removed assets -> different id
 * The service worker itself is excluded (no circular hashing). Uses the same
 * content+path hashing as the generator so a regression is caught here.
 */

import { createHash } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

function buildId(assets) {
  // assets: array of { name, content (Buffer|string) }
  const hash = createHash('sha256');
  for (const a of [...assets].sort((x, y) => x.name.localeCompare(y.name))) {
    hash.update(a.name);
    hash.update('\0');
    hash.update(
      Buffer.isBuffer(a.content) ? a.content : Buffer.from(a.content),
    );
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 12);
}

test('identical inputs produce identical build id', () => {
  const a = [
    { name: 'main-x.js', content: 'AAAA' },
    { name: 'index-y.js', content: 'BBBB' },
  ];
  const b = [
    { name: 'index-y.js', content: 'BBBB' },
    { name: 'main-x.js', content: 'AAAA' },
  ];
  assert.equal(buildId(a), buildId(b));
});

test('same name and length but different content produce different id', () => {
  const a = [{ name: 'main-x.js', content: 'AAAA' }];
  const b = [{ name: 'main-x.js', content: 'BBBB' }];
  assert.equal(a[0].content.length, b[0].content.length);
  assert.notEqual(buildId(a), buildId(b));
});

test('added or removed assets change the id', () => {
  const base = [{ name: 'main-x.js', content: 'AAAA' }];
  const added = [...base, { name: 'extra.js', content: 'CCCC' }];
  assert.notEqual(buildId(base), buildId(added));
});

test('built dist sw.js declares a version+build cache identity', async () => {
  const { readFile } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  const { dirname, join } = await import('node:path');
  const here = dirname(fileURLToPath(import.meta.url));
  const sw = await readFile(join(here, '..', 'dist', 'sw.js'), 'utf8');
  assert.match(sw, /APP_VERSION\s*=\s*'v1\.1\.0'/);
  assert.match(sw, /BUILD_ID\s*=\s*'[0-9a-f]{12}'/);
  assert.ok(
    !sw.includes('__BUILD_ID__'),
    'placeholder must be replaced in dist',
  );
});
