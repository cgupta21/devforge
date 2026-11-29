import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, firefox, webkit } from '@playwright/test';

const browsers = { chromium, firefox, webkit };
const dist = fileURLToPath(new URL('../../dist', import.meta.url));
const mimeTypes = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};

export async function startWorkspaceBrowser(
  test,
  browserName,
  { origin: suppliedOrigin } = {},
) {
  if (suppliedOrigin) {
    const browser = await browsers[browserName].launch();
    test.after(() => browser.close());
    return { browser, origin: suppliedOrigin };
  }
  const rules = await readFile(resolve(dist, '_headers'), 'utf8');
  const headers = Object.fromEntries(
    rules
      .split(/\r?\n\r?\n/, 1)[0]
      .split(/\r?\n/)
      .filter((line) => /^\s+[\w-]+:/.test(line))
      .map((line) => {
        const separator = line.indexOf(':');
        return [
          line.slice(0, separator).trim(),
          line.slice(separator + 1).trim(),
        ];
      }),
  );
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(
        new URL(request.url, 'http://127.0.0.1').pathname,
      );
      const file = resolve(
        dist,
        '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname),
      );
      if (!file.startsWith(dist + sep)) {
        response.writeHead(400).end();
        return;
      }
      const content = await readFile(file);
      response
        .writeHead(200, {
          ...headers,
          'Content-Type':
            mimeTypes[extname(file)] || 'application/octet-stream',
        })
        .end(content);
    } catch {
      response.writeHead(404, headers).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  test.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await browsers[browserName].launch();
  test.after(() => browser.close());
  return { browser, origin };
}

export async function openWorkspace(test, session, id, options = {}) {
  const { browser, origin } = session;
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    ...options,
  });
  test.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(origin + '/tools/' + id + '/');
  await expect(
    page.locator('#interactive-container:visible, #input:visible'),
  ).toBeVisible();
  return { context, page, errors };
}

export async function expectWorkspaceToFit(page, width) {
  await page.setViewportSize({ width, height: 900 });
  const sizes = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
    controls: Array.from(
      document.querySelectorAll(
        ':is(#interactive-container, .editors-area, .toolbar) :is(button, input, select, textarea)',
      ),
    )
      .filter((element) => element.getClientRects().length > 0)
      .map((element) => {
        const { left, right, width } = element.getBoundingClientRect();
        return {
          label:
            element.getAttribute('aria-label') ||
            element.textContent ||
            element.id,
          left,
          right,
          width,
        };
      }),
  }));
  expect(sizes.page, 'page width at ' + width + 'px').toBeLessThanOrEqual(
    sizes.viewport,
  );
  for (const control of sizes.controls) {
    expect(control.left, control.label).toBeGreaterThanOrEqual(-1);
    expect(control.right, control.label).toBeLessThanOrEqual(width + 1);
    expect(control.width, control.label).toBeGreaterThan(0);
  }
}

export async function verifyWorkspaceLayouts(page, id, browserName) {
  const widths = process.env.DEVFORGE_EXPANDED
    ? [320, 375, 390, 768, 1024, 1440, 1686]
    : [375, 1440];
  const directory = process.env.DEVFORGE_SCREENSHOTS;
  for (const theme of ['dark', 'light']) {
    if (theme === 'light')
      await page.getByRole('button', { name: 'Switch theme' }).click();
    for (const width of widths) {
      await expectWorkspaceToFit(page, width);
      if (
        directory &&
        browserName === 'chromium' &&
        width === (theme === 'dark' ? 1440 : 375)
      ) {
        await mkdir(directory, { recursive: true });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: resolve(directory, [id, theme, width].join('-') + '.png'),
          fullPage: true,
        });
      }
    }
  }
}
