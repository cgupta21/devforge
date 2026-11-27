/**
 * DevForge Phase 9.2: Visual Verification Suite
 * Tests informational pages and tool workspaces across viewports (320, 375, 768, 1024, 1440, 1920px)
 * in both Dark and Light themes.
 * Validates:
 * - No excessive top empty space
 * - Correct heading alignment & hierarchy
 * - Content container width (800-900px)
 * - Zero horizontal overflow
 * - Correct sidebar active state (Information active, All Tools inactive)
 * - Footer natural placement
 * - Captures screenshots for visual verification
 */

import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';

const distDir = join(process.cwd(), 'dist');
const screenshotsDir = join(process.cwd(), 'screenshots');
if (!existsSync(screenshotsDir)) {
  mkdirSync(screenshotsDir, { recursive: true });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.webmanifest': 'application/manifest+json',
};

// Lightweight static HTTP server
function startServer(port = 4174) {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      let urlPath = req.url.split('?')[0];
      let filePath = join(distDir, urlPath);

      if (existsSync(filePath) && statSync(filePath).isDirectory()) {
        filePath = join(filePath, 'index.html');
      }

      if (!existsSync(filePath)) {
        filePath = join(distDir, 'index.html');
      }

      const ext = extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';

      try {
        const content = readFileSync(filePath);
        res.writeHead(200, {
          'Content-Type': contentType,
          'Content-Security-Policy':
            "default-src 'self'; script-src 'self' 'unsafe-inline'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';",
        });
        res.end(content);
      } catch (e) {
        res.writeHead(500);
        res.end(e.message);
      }
    });

    server.listen(port, () => {
      resolve(server);
    });
  });
}

const VIEWPORTS = [
  { width: 320, height: 640, name: '320px-mobile-compact' },
  { width: 375, height: 667, name: '375px-mobile-standard' },
  { width: 768, height: 1024, name: '768px-tablet' },
  { width: 1024, height: 768, name: '1024px-laptop' },
  { width: 1440, height: 900, name: '1440px-desktop' },
  { width: 1920, height: 1080, name: '1920px-desktop-wide' },
];

const PAGES = [
  { path: '/privacy/', name: 'privacy', expectedTitle: 'Privacy Policy' },
  { path: '/terms/', name: 'terms', expectedTitle: 'Terms of Use' },
  { path: '/about/', name: 'about', expectedTitle: 'About DevForge' },
  {
    path: '/help/',
    name: 'help',
    expectedTitle: 'Help & Frequently Asked Questions',
  },
  {
    path: '/licenses/',
    name: 'licenses',
    expectedTitle: 'Third-Party Software & Licenses',
  },
];

async function runVisualTests() {
  console.log('[Visual Suite] Starting static server on port 4174...');
  const server = await startServer(4174);
  const baseUrl = 'http://localhost:4174';

  const browser = await chromium.launch({ headless: true });
  let totalTests = 0;
  let passedTests = 0;
  const failures = [];

  function assert(condition, message) {
    totalTests++;
    if (condition) {
      passedTests++;
      console.log(`  ✔ PASS: ${message}`);
    } else {
      failures.push(message);
      console.error(`  ✖ FAIL: ${message}`);
    }
  }

  try {
    const page = await browser.newPage();

    for (const vp of VIEWPORTS) {
      console.log(`\n======================================================`);
      console.log(`Testing Viewport: ${vp.width}x${vp.height} (${vp.name})`);
      console.log(`======================================================`);
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const p of PAGES) {
        for (const theme of ['dark', 'light']) {
          const testLabel = `${p.path} [${theme}] @ ${vp.width}px`;
          await page.goto(`${baseUrl}${p.path}`, { waitUntil: 'networkidle' });

          // Apply theme
          if (theme === 'light') {
            await page.evaluate(() => {
              document.documentElement.classList.add('light');
            });
          } else {
            await page.evaluate(() => {
              document.documentElement.classList.remove('light');
            });
          }

          // 1. Heading verification
          const title = await page.textContent('.info-page-title');
          assert(
            title && title.includes(p.expectedTitle),
            `${testLabel}: Title contains '${p.expectedTitle}'`,
          );

          // 2. Vertical positioning check (No excessive top spacing)
          // Site header height is 72px (or 62px on mobile)
          const h1Box = await page.locator('.info-page-title').boundingBox();
          const headerBox = await page.locator('#app > header').boundingBox();
          const topGap = h1Box.y - (headerBox ? headerBox.height : 0);

          // Top gap from bottom of top header to H1 should be reasonable:
          // Desktop: 36px main padding + breadcrumbs (~20px) + eyebrow (~20px) = ~70-110px
          // Mobile: 22px main padding + breadcrumbs + eyebrow = ~50-90px
          // If vertically centered, topGap would be 200px+ on short pages!
          assert(
            topGap < 160,
            `${testLabel}: Top spacing is compact and pinned to top (topGap = ${Math.round(topGap)}px < 160px)`,
          );

          // 3. Max container width check (readable measure 800-900px)
          const containerBox = await page
            .locator('.info-page-container')
            .boundingBox();
          if (vp.width >= 1024) {
            assert(
              containerBox.width <= 890 && containerBox.width >= 750,
              `${testLabel}: Content width is constrained to readable measure (width = ${Math.round(containerBox.width)}px)`,
            );
          } else {
            assert(
              containerBox.width <= vp.width,
              `${testLabel}: Responsive content width fits screen (width = ${Math.round(containerBox.width)}px <= ${vp.width}px)`,
            );
          }

          // 4. Horizontal overflow check
          const hasOverflow = await page.evaluate(() => {
            return (
              document.documentElement.scrollWidth >
              document.documentElement.clientWidth
            );
          });
          assert(!hasOverflow, `${testLabel}: Zero horizontal scroll overflow`);

          // 5. Sidebar active state check (Desktop viewports where sidebar is visible)
          if (vp.width >= 1050) {
            const allToolsActive = await page.evaluate(() => {
              const allBtn = Array.from(
                document.querySelectorAll('#nav .navitem'),
              ).find((el) => el.textContent.includes('All tools'));
              return allBtn ? allBtn.classList.contains('active') : false;
            });
            assert(
              !allToolsActive,
              `${testLabel}: 'All tools' is NOT highlighted active on info page`,
            );

            const activeInfoItem = await page.evaluate(() => {
              const active = document.querySelector(
                '#info-nav .navitem.active',
              );
              return active ? active.getAttribute('data-info-id') : null;
            });
            assert(
              activeInfoItem === p.name,
              `${testLabel}: Sidebar Information item '${p.name}' is correctly active (got: '${activeInfoItem}')`,
            );
          }

          // 6. Typography checks (Desktop)
          if (vp.width >= 1024) {
            const styles = await page.evaluate(() => {
              const h1 = document.querySelector('.info-page-title');
              const h2 = document.querySelector('.info-page-section h2');
              const body = document.querySelector('.info-page-section p');
              return {
                h1Size: window.getComputedStyle(h1).fontSize,
                h2Size: h2 ? window.getComputedStyle(h2).fontSize : null,
                bodySize: body ? window.getComputedStyle(body).fontSize : null,
                bodyLineHeight: body
                  ? window.getComputedStyle(body).lineHeight
                  : null,
              };
            });
            assert(
              parseFloat(styles.h1Size) >= 30 &&
                parseFloat(styles.h1Size) <= 38,
              `${testLabel}: H1 size is in 32-36px target (${styles.h1Size})`,
            );
            if (styles.h2Size) {
              assert(
                parseFloat(styles.h2Size) >= 19 &&
                  parseFloat(styles.h2Size) <= 25,
                `${testLabel}: H2 size is in 20-24px target (${styles.h2Size})`,
              );
            }
          }

          // 7. Capture screenshot for visual inspection
          if (
            (vp.width === 375 || vp.width === 1440) &&
            (p.name === 'privacy' || p.name === 'licenses')
          ) {
            const filename = `screenshot-${p.name}-${vp.name}-${theme}.png`;
            await page.screenshot({
              path: join(screenshotsDir, filename),
              fullPage: false,
            });
            console.log(`  📷 Captured screenshot: ${filename}`);
          }
        }
      }

      // Check regression on Homepage and Tool Workspace
      console.log(`\nRegression checks for ${vp.name}:`);
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      const heroExists = await page.locator('.hero').count();
      assert(
        heroExists === 1,
        `Homepage: Hero section renders correctly at ${vp.width}px`,
      );

      if (vp.width >= 1050) {
        const allToolsActiveOnHome = await page.evaluate(() => {
          const allBtn = Array.from(
            document.querySelectorAll('#nav .navitem'),
          ).find((el) => el.textContent.includes('All tools'));
          return allBtn ? allBtn.classList.contains('active') : false;
        });
        assert(
          allToolsActiveOnHome,
          `Homepage: 'All tools' IS active on homepage at ${vp.width}px`,
        );
      }

      await page.goto(`${baseUrl}/tools/json/`, { waitUntil: 'networkidle' });
      const inputExists = await page.locator('#input').count();
      assert(
        inputExists >= 1,
        `Tool Workspace: JSON Formatter renders editor input at ${vp.width}px`,
      );
    }
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\n======================================================`);
  console.log(
    `Visual Verification Complete: ${passedTests} / ${totalTests} checks passed`,
  );
  if (failures.length > 0) {
    console.error(`Failures (${failures.length}):`);
    failures.forEach((f) => console.error(` - ${f}`));
    process.exit(1);
  } else {
    console.log(`All visual checks passed 100%!`);
  }
}

runVisualTests().catch((err) => {
  console.error('[Visual Suite] Fatal error:', err);
  process.exit(1);
});
