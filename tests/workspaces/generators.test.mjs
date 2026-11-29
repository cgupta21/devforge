import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { before, test } from 'node:test';
import { expect } from '@playwright/test';
import jsQR from 'jsqr';
import {
  expectWorkspaceToFit,
  openWorkspace,
  startWorkspaceBrowser,
} from './browser.mjs';

const browserName = process.env.DEVFORGE_TEST_BROWSER || 'chromium';
const defaultQr = 'https://devforge-tools.pages.dev/';
const layouts = [320, 375, 390, 768, 1024, 1440, 1686];
let session;

before(async (test) => {
  session = await startWorkspaceBrowser(test, browserName);
});

async function decodeQr(page, source) {
  const { pixels, width, height } = await page.evaluate(async (source) => {
    const img = new Image();
    img.src = source;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(img, 0, 0);
    return {
      pixels: Array.from(
        context.getImageData(0, 0, canvas.width, canvas.height).data,
      ),
      width: canvas.width,
      height: canvas.height,
    };
  }, source);
  return {
    data: jsQR(Uint8ClampedArray.from(pixels), width, height)?.data,
    width,
    height,
  };
}

async function verifyLayouts(page, id) {
  const switchTheme = page.getByRole('button', { name: 'Switch theme' });
  const directory = process.env.DEVFORGE_SCREENSHOTS;
  for (const theme of ['dark', 'light']) {
    if (theme === 'light') await switchTheme.click();
    for (const width of process.env.DEVFORGE_EXPANDED ? layouts : [375, 1440]) {
      await expectWorkspaceToFit(page, width);
      if (
        directory &&
        browserName === 'chromium' &&
        (theme === 'dark' ? width === 1440 : width === 375)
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

test('uuid honors batch size and produces valid version 4 values', async (test) => {
  const { page, context, errors } = await openWorkspace(test, session, 'uuid');
  const workspace = page.locator('#interactive-container');
  const count = workspace.getByRole('spinbutton', { name: /Quantity/ });
  const rows = workspace.locator('.gen-item-code');
  const status = workspace.getByRole('status');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  const readBatch = async (quantity) => {
    await expect(rows).toHaveCount(quantity);
    const ids = await rows.allTextContents();
    expect(new Set(ids).size).toBe(quantity);
    expect(
      ids.every((id) =>
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
          id,
        ),
      ),
    ).toBe(true);
    return ids;
  };
  await expect(count).toHaveValue('5');
  await button('Generate UUIDs').click();
  const initial = await readBatch(5);
  await button('Regenerate').click();
  expect((await readBatch(5)).some((id) => initial.includes(id))).toBe(false);

  await count.fill('1000');
  await expect(button('Copy All')).toBeDisabled();
  await button('Generate UUIDs').click();
  await readBatch(1000);
  for (const invalid of ['', '0', '1.5', '1001']) {
    await count.fill(invalid);
    await button('Generate UUIDs').click();
    await expect(status).toContainText('count from 1 to 1000');
    await expect(button('Copy All')).toBeDisabled();
  }

  await count.fill('1');
  await button('Generate UUIDs').click();
  await readBatch(1);
  await count.fill('2');
  await button('Generate UUIDs').click();
  const ids = await readBatch(2);
  const pending = page.waitForEvent('download');
  await button('Download TXT').click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe('devforge-uuid.txt');
  expect(await readFile(await file.path(), 'utf8')).toBe(ids.join('\n'));
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy All').click();
    await expect(status).toHaveText('Copied all to clipboard.');
    expect(
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
        '\r\n',
        '\n',
      ),
    ).toBe(ids.join('\n'));
    await button('Copy').first().click();
    await expect(status).toHaveText('Copied item to clipboard.');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      ids[0],
    );
  }
  await verifyLayouts(page, 'uuid');
  await button('Clear').click();
  await expect(rows).toHaveCount(0);
  await button('Reset Defaults').click();
  await expect(count).toHaveValue('5');
  await page.getByRole('link', { name: /Tool directory/ }).click();
  await expect(workspace).toBeHidden();
  await page.goto(session.origin + '/#uuid');
  await expect(count).toHaveValue('5');
  expect(errors).toEqual([]);
});

test('lorem-ipsum honors each unit, format and quantity through the result actions', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'lorem-ipsum',
  );
  const workspace = page.locator('#interactive-container');
  const type = workspace.getByLabel('Generation Type');
  const format = workspace.getByLabel('Output Format');
  const count = workspace.getByRole('spinbutton', { name: /Quantity/ });
  const output = workspace.locator('.gen-text-preview');
  const status = workspace.getByRole('status');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  await button('Generate Text').click();
  const paragraphs = (await output.textContent()).split('\n\n');
  expect(paragraphs).toHaveLength(3);
  expect(paragraphs.every((p) => (p.match(/\./g) || []).length === 4)).toBe(
    true,
  );

  await type.selectOption('Words');
  await count.fill('4');
  await button('Regenerate').click();
  await expect(output).toHaveText('lorem ipsum dolor sit');
  await format.selectOption('HTML');
  await button('Generate Text').click();
  await expect(output).toHaveText('<p>lorem ipsum dolor sit</p>');
  await expect(status).toContainText('4 words');
  const download = page.waitForEvent('download');
  await button('Download').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('devforge-lorem-ipsum.html');
  expect(await readFile(await file.path(), 'utf8')).toBe(
    '<p>lorem ipsum dolor sit</p>',
  );
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy All').click();
    await expect(status).toHaveText('Copied all to clipboard.');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      '<p>lorem ipsum dolor sit</p>',
    );
  }

  await type.selectOption('Sentences');
  await format.selectOption('Markdown');
  await count.fill('2');
  await button('Generate Text').click();
  expect((await output.textContent()).match(/[A-Z][^.]*\./g)).toHaveLength(2);
  await type.selectOption('Words');
  await count.fill('500');
  await button('Generate Text').click();
  expect((await output.textContent()).split(' ')).toHaveLength(500);
  for (const invalid of ['', '0', '1.5', '501']) {
    await count.fill(invalid);
    await button('Generate Text').click();
    await expect(status).toContainText('integer between 1 and 500');
    await expect(button('Copy All')).toBeDisabled();
  }
  await button('Reset Defaults').click();
  await expect(type).toHaveValue('Paragraphs');
  await expect(format).toHaveValue('Plain Text');
  await expect(count).toHaveValue('3');
  await expect(output).toHaveCount(0);
  await format.selectOption('HTML');
  await count.fill('2');
  await button('Generate Text').click();
  expect((await output.textContent()).match(/<p>[^<]+<\/p>/g)).toHaveLength(2);
  await verifyLayouts(page, 'lorem-ipsum');
  await button('Clear').click();
  await expect(output).toHaveCount(0);
  await page.getByRole('link', { name: /Tool directory/ }).click();
  await expect(workspace).toBeHidden();
  await page.goto(session.origin + '/#lorem-ipsum');
  await expect(count).toHaveValue('3');
  expect(errors).toEqual([]);
});

function qrControls(page) {
  const workspace = page.locator('#interactive-container');
  return {
    workspace,
    image: workspace.getByRole('img', { name: 'Generated QR Code' }),
    status: workspace.getByRole('status'),
    type: workspace.getByLabel('Data Type'),
    generate: workspace.getByRole('button', { name: 'Generate QR Code' }),
    svg: workspace.locator('.qr-svg-source code'),
    button: (name) => workspace.getByRole('button', { name, exact: true }),
  };
}

async function generateQr(qr, expectedStatus) {
  await qr.generate.click();
  await expect(qr.status).toHaveText(expectedStatus);
}

test('qr-generator decodes defaults and every supported content type', async (test) => {
  const { page, errors } = await openWorkspace(test, session, 'qr-generator');
  const qr = qrControls(page);
  await expect(qr.image).toBeVisible();
  expect(await decodeQr(page, await qr.image.getAttribute('src'))).toEqual({
    data: defaultQr,
    width: 512,
    height: 512,
  });
  await qr.workspace.getByLabel('Image Size').selectOption('128');
  await qr.workspace.getByLabel('Error Correction').selectOption('L');
  const cases = [
    [
      'url',
      { 'Website URL': 'https://example.test/path?x=1&y=2' },
      'https://example.test/path?x=1&y=2',
    ],
    ['text', { 'Plain Text': '  Café 日本\n' }, '  Café 日本\n'],
    [
      'wifi',
      { 'Network Name (SSID)': 'Lab;Guest', Password: 'demo:password' },
      'WIFI:T:WPA;S:Lab\\;Guest;P:demo\\:password;H:false;;',
    ],
    [
      'email',
      {
        'Email Address': 'hello@example.test',
        Subject: 'Hello world',
        Body: 'One & two',
      },
      'mailto:hello@example.test?subject=Hello%20world&body=One%20%26%20two',
    ],
    ['phone', { 'Phone Number': '+15550102030' }, 'tel:+15550102030'],
    [
      'sms',
      { 'Phone Number': '+15550102030', Message: 'Hello there' },
      'smsto:+15550102030:Hello there',
    ],
    [
      'vcard',
      {
        'First Name': 'Ada',
        'Last Name': 'Lovelace',
        Organization: 'Example; Labs',
      },
      'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Lovelace;Ada;;;\r\nFN:Ada Lovelace\r\nORG:Example\\; Labs\r\nEND:VCARD',
    ],
  ];
  for (const [type, fields, expected] of cases) {
    await test.test(type, async () => {
      await qr.type.selectOption(type);
      for (const [label, value] of Object.entries(fields)) {
        await qr.workspace.getByLabel(label).fill(value);
      }
      await expect(qr.button('Download PNG')).toBeDisabled();
      await generateQr(qr, 'Generated 128×128px QR (L error correction)');
      expect(
        (await decodeQr(page, await qr.image.getAttribute('src'))).data,
      ).toBe(expected);
    });
  }
  await test.test('open and hidden Wi-Fi', async () => {
    await qr.type.selectOption('wifi');
    await qr.workspace
      .getByLabel('Security', { exact: true })
      .selectOption('nopass');
    await expect(qr.workspace.getByLabel('Password')).toBeDisabled();
    await qr.workspace.getByLabel('Hidden network').check();
    await generateQr(qr, 'Generated 128×128px QR (L error correction)');
    expect(
      (await decodeQr(page, await qr.image.getAttribute('src'))).data,
    ).toBe('WIFI:T:nopass;S:Lab\\;Guest;P:;H:true;;');
  });
  expect(errors).toEqual([]);
});

test('qr-generator validates, regenerates, resets, clears, imports and reloads', async (test) => {
  const { page, errors } = await openWorkspace(test, session, 'qr-generator');
  const qr = qrControls(page);
  await expect(qr.image).toBeVisible();
  const url = qr.workspace.getByLabel('Website URL');
  await url.fill('');
  await generateQr(qr, 'Website URL is required.');
  await url.fill('ftp://example.test');
  await generateQr(qr, 'Website URL must start with https:// or http://.');
  await url.fill('https://example.test/recovery');
  await qr.workspace.getByLabel('Quiet Zone (modules) numeric value').fill('9');
  await generateQr(qr, 'Quiet zone must be a whole number from 0 to 8.');
  await qr.workspace.getByLabel('Quiet Zone (modules) slider').fill('0');
  await expect(
    qr.workspace.getByLabel('Quiet Zone (modules) numeric value'),
  ).toHaveValue('0');
  await qr.workspace.getByLabel('Foreground hex value').fill('#134');
  await qr.workspace.getByLabel('Background hex value').fill('#fed');
  await qr.workspace.getByLabel('Image Size').selectOption('1024');
  await qr.workspace.getByLabel('Error Correction').selectOption('H');
  await generateQr(qr, 'Generated 1024×1024px QR (H error correction)');
  await expect(qr.workspace.getByText(/Small quiet zone/)).toBeVisible();
  await expect(qr.svg).toContainText('#113344');
  await qr.button('View SVG Source').click();
  await expect(qr.svg).toBeVisible();
  await qr.button('Reset Defaults').click();
  await expect(qr.status).toHaveText(
    'Generated 512×512px QR (M error correction)',
  );
  await expect(url).toHaveValue(defaultQr);
  await expect(qr.image).toBeVisible();
  await expect(
    qr.workspace.getByLabel('Quiet Zone (modules) slider'),
  ).toHaveValue('4');
  await expect(
    qr.workspace.getByLabel('Quiet Zone (modules) numeric value'),
  ).toHaveValue('4');
  await expect(qr.workspace.getByLabel('Foreground hex value')).toHaveValue(
    '#000000',
  );
  await expect(qr.workspace.getByLabel('Background hex value')).toHaveValue(
    '#ffffff',
  );
  await qr.type.selectOption('text');
  await qr.workspace.getByLabel('Plain Text').fill('a'.repeat(900));
  await qr.workspace.getByLabel('Image Size').selectOption('128');
  await qr.workspace.getByLabel('Error Correction').selectOption('H');
  await generateQr(qr, 'Choose a larger image size for this QR code.');
  await expect(qr.button('Download PNG')).toBeDisabled();
  await qr.button('Clear').click();
  await expect(qr.status).toHaveText('Cleared.');
  await expect(qr.image).toBeHidden();
  await expect(qr.button('Download PNG')).toBeDisabled();
  await qr.button('Example').click();
  await expect(url).toHaveValue(defaultQr);
  await qr.workspace.locator('input[type=file]').setInputFiles({
    name: 'sample.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Imported café'),
  });
  await expect(qr.type).toHaveValue('text');
  await expect(qr.workspace.getByLabel('Plain Text')).toHaveValue(
    'Imported café',
  );
  await qr.workspace.getByLabel('Image Size').selectOption('512');
  await qr.workspace.getByLabel('Error Correction').selectOption('M');
  await generateQr(qr, 'Generated 512×512px QR (M error correction)');
  expect((await decodeQr(page, await qr.image.getAttribute('src'))).data).toBe(
    'Imported café',
  );
  await page.getByRole('link', { name: /Tool directory/ }).click();
  await expect(qr.workspace).toBeHidden();
  await page.goto(session.origin + '/#qr-generator');
  await expect(qr.image).toBeVisible();
  await expect(qr.type).toHaveValue('url');
  await expect(url).toHaveValue(defaultQr);
  expect(errors).toEqual([]);
});

test('qr-generator downloads and copies the current image and source', async (test) => {
  const { context, page, errors } = await openWorkspace(
    test,
    session,
    'qr-generator',
  );
  const qr = qrControls(page);
  await expect(qr.image).toBeVisible();
  const png = await qr.image.getAttribute('src');
  const svg = await qr.svg.textContent();
  expect(
    (await decodeQr(page, 'data:image/svg+xml,' + encodeURIComponent(svg)))
      .data,
  ).toBe(defaultQr);
  for (const [label, extension, expected] of [
    ['Download PNG', 'png', Buffer.from(png.split(',')[1], 'base64')],
    ['Download SVG', 'svg', Buffer.from(svg)],
  ]) {
    await test.test(extension, async () => {
      const pending = page.waitForEvent('download', { timeout: 4000 });
      await qr.button(label).click();
      const download = await pending;
      expect(download.suggestedFilename()).toBe('devforge-qr.' + extension);
      expect(await readFile(await download.path())).toEqual(expected);
    });
  }
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await qr.button('Copy SVG').click();
    await expect(qr.status).toHaveText('SVG source copied to clipboard.');
    expect(
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
        '\r\n',
        '\n',
      ),
    ).toBe(svg.replaceAll('\r\n', '\n'));
    await qr.button('Copy Image').click();
    await expect(qr.status).toHaveText('QR image copied to clipboard.');
    const clipboardImage = await page.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      const png = await item.getType('image/png');
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(png);
      });
    });
    expect(await decodeQr(page, clipboardImage)).toEqual({
      data: defaultQr,
      width: 512,
      height: 512,
    });
  }
  expect(errors).toEqual([]);
});

test('qr-generator fits desktop, tablet and mobile in both themes', async (test) => {
  const { page, errors } = await openWorkspace(test, session, 'qr-generator');
  const qr = qrControls(page);
  await expect(qr.image).toBeVisible();
  await qr.type.selectOption('text');
  await qr.workspace.getByLabel('Plain Text').fill('DevForge QR workspace');
  await qr.workspace.getByLabel('Foreground hex value').fill('#173f32');
  await qr.workspace.getByLabel('Image Size').selectOption('256');
  await generateQr(qr, 'Generated 256×256px QR (M error correction)');
  for (const theme of ['dark', 'light']) {
    if (theme === 'light')
      await page.getByRole('button', { name: 'Switch theme' }).click();
    expect(
      await page
        .locator('html')
        .evaluate((element) => element.classList.contains('light')),
    ).toBe(theme === 'light');
    for (const width of layouts) {
      await expectWorkspaceToFit(page, width);
      await expect(qr.image).toBeVisible();
      const artifactDirectory = process.env.DEVFORGE_SCREENSHOTS;
      if (
        artifactDirectory &&
        browserName === 'chromium' &&
        [375, 1440].includes(width)
      ) {
        await mkdir(artifactDirectory, { recursive: true });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: resolve(
            artifactDirectory,
            'qr-generator-' + theme + '-' + width + '.png',
          ),
          fullPage: true,
        });
      }
    }
  }
  const hexInput = qr.workspace.getByLabel('Foreground hex value');
  const contrast = await hexInput.evaluate((input) => {
    const luminance = (color) => {
      const rgb = color.match(/\d+/g).slice(0, 3).map(Number);
      const [red, green, blue] = rgb.map((channel) => {
        const value = channel / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const { color, backgroundColor } = getComputedStyle(input);
    const a = luminance(color);
    const b = luminance(backgroundColor);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
  await qr.generate.focus();
  await expect(qr.generate).toBeFocused();
  await expect(qr.workspace.getByRole('status')).toBeVisible();
  expect(errors).toEqual([]);
});

test('qr-generator and the homepage run the Forge Engine with reduced-motion support', async (test) => {
  const { page, errors } = await openWorkspace(test, session, 'qr-generator');
  for (const path of ['/tools/qr-generator/', '/']) {
    await page.goto(session.origin + path);
    await expect(page.locator('.machine .unit-code')).toHaveText(
      'DEVFORGE / FORGE ENGINE',
    );
    const elements = [
      ['.hammer-assembly', 'hammerStrike'],
      ['.piston-shaft', 'pistonStroke'],
      ['.rail-track', 'railConveyor'],
    ];
    for (const [selector, name] of elements) {
      const part = page.locator('.machine ' + selector).first();
      await expect(part).toHaveCSS('animation-name', name);
      await expect(part).toHaveCSS('animation-iteration-count', 'infinite');
      await expect(part).toHaveCSS('animation-play-state', 'running');
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('.machine .hammer-assembly')).toHaveCSS(
      'animation-name',
      'none',
    );
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
  expect(errors).toEqual([]);
});

test('password generates, masks, copies and resets configured passwords', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'password',
  );
  const workspace = page.locator('#interactive-container');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  const output = workspace.getByLabel('Generated password', { exact: true });
  const length = workspace.getByRole('spinbutton', { name: 'Password length' });
  const status = workspace.getByRole('status');

  const expectLength = async (expected) => {
    expect(await output.evaluate((input) => input.value.length)).toBe(expected);
    await expect(status).toContainText(
      'Generated ' + expected + '-character password',
    );
    await expect(button('Copy Password')).toBeEnabled();
  };

  await expect(status).toContainText('Generated 16-character password');
  await expectLength(16);
  const defaultClasses = await output.evaluate((input) =>
    [/[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9]/].every((set) =>
      set.test(input.value),
    ),
  );
  expect(defaultClasses).toBe(true);

  await length.fill('8');
  await expect(
    workspace.getByRole('slider', { name: 'Password length slider' }),
  ).toHaveValue('8');
  await expect(button('Copy Password')).toBeDisabled();
  await button('Generate Password').click();
  await expectLength(8);
  await button('Hide').click();
  await expect(output).toHaveAttribute('type', 'password');
  await button('Regenerate').click();
  await expectLength(8);
  await expect(output).toHaveAttribute('type', 'password');
  await button('Show').click();
  await expect(output).toHaveAttribute('type', 'text');

  await length.fill('');
  await button('Generate Password').click();
  await expect(status).toContainText('integer between 8 and 128');
  await expect(button('Copy Password')).toBeDisabled();
  await length.fill('128');
  await button('Generate Password').click();
  await expectLength(128);

  for (const name of [/Uppercase/, /Lowercase/, /Symbols/]) {
    await workspace.getByRole('checkbox', { name }).uncheck();
  }
  await workspace.getByRole('checkbox', { name: /Exclude ambiguous/ }).check();
  await button('Generate Password').click();
  expect(
    await output.evaluate((input) => /^[2-9]{128}$/.test(input.value)),
  ).toBe(true);
  await workspace.getByRole('checkbox', { name: /Numbers/ }).uncheck();
  await button('Generate Password').click();
  await expect(status).toHaveText(
    'At least one character category must be enabled.',
  );
  await expect(button('Copy Password')).toBeDisabled();
  await button('Reset Defaults').click();
  await expectLength(16);
  await expect(
    workspace.getByRole('checkbox', { name: /Uppercase/ }),
  ).toBeChecked();
  await expect(
    workspace.getByRole('checkbox', { name: /Exclude ambiguous/ }),
  ).not.toBeChecked();

  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy Password').click();
    await expect(status).toHaveText('Password copied to clipboard.');
    expect(
      await output.evaluate(async (input) => {
        const copied = await navigator.clipboard.readText();
        await navigator.clipboard.writeText('');
        return copied === input.value;
      }),
    ).toBe(true);
  }
  await page.getByRole('link', { name: /Tool directory/ }).click();
  await expect(workspace).toBeHidden();
  await page.goto(session.origin + '/#password');
  await expectLength(16);
  expect(errors).toEqual([]);
});

test('password supports custom exclusions, count limits, and clearing', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'password',
  );
  const workspace = page.locator('#interactive-container');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  await workspace.getByText('Advanced options', { exact: true }).click();
  const count = workspace.getByRole('spinbutton', { name: /Password count/ });
  const exclusions = workspace.getByLabel('Additional characters to exclude');
  const output = workspace.getByLabel('Generated passwords', { exact: true });
  const status = workspace.getByRole('status');

  for (const name of [/Uppercase/, /Lowercase/, /Symbols/]) {
    await workspace.getByRole('checkbox', { name }).uncheck();
  }
  await count.fill('100');
  await exclusions.fill('012345678');
  await button('Generate Password').click();
  await expect(status).toHaveText(
    'Generated 100 passwords with 16 characters each',
  );
  expect(
    await output.evaluate((input) => {
      const lines = input.value.split('\n');
      return (
        lines.length === 100 && lines.every((line) => /^9{16}$/.test(line))
      );
    }),
  ).toBe(true);
  await expect(workspace.getByText('Estimated strength: Weak')).toBeVisible();
  await button('Hide').click();
  expect(
    await output.evaluate((input) =>
      input.value.split('\n').every((line) => /^•{16}$/.test(line)),
    ),
  ).toBe(true);
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy Passwords').click();
    await expect(status).toHaveText('Password copied to clipboard.');
    expect(
      await page.evaluate(async () => {
        const lines = (await navigator.clipboard.readText()).split(/\r?\n/);
        await navigator.clipboard.writeText('');
        return (
          lines.length === 100 && lines.every((line) => /^9{16}$/.test(line))
        );
      }),
    ).toBe(true);
  }

  await count.fill('1.5');
  await button('Generate Password').click();
  await expect(status).toContainText('Count must be between 1 and 100.');
  await count.fill('2');
  await exclusions.fill('0123456789');
  await button('Generate Password').click();
  await expect(status).toContainText(
    'All character sets have been disabled or excluded.',
  );
  await button('Reset Defaults').click();
  await expect(count).toHaveValue('1');
  await expect(exclusions).toHaveValue('');
  await expect(
    workspace.getByLabel('Generated password', { exact: true }),
  ).toHaveAttribute('type', 'password');
  await button('Clear').click();
  await expect(status).toHaveText('Cleared.');
  await expect(
    workspace.getByLabel('Generated password', { exact: true }),
  ).toHaveValue('');
  await expect(button('Copy Password')).toBeDisabled();
  await expect(button('Show')).toBeDisabled();
  expect(errors).toEqual([]);
});

test('password fits both themes with masked successful output', async (test) => {
  const { page, errors } = await openWorkspace(test, session, 'password');
  const workspace = page.locator('#interactive-container');
  await workspace
    .getByRole('spinbutton', { name: 'Password length' })
    .fill('32');
  const generate = workspace.getByRole('button', { name: 'Generate Password' });
  await generate.click();
  await workspace.getByRole('button', { name: 'Hide' }).click();
  await expect(workspace.getByRole('status')).toHaveText(
    'Generated 32-character password',
  );
  await expect(
    workspace.getByLabel('Generated password', { exact: true }),
  ).toHaveAttribute('type', 'password');
  for (const theme of ['dark', 'light']) {
    if (theme === 'light')
      await page.getByRole('button', { name: 'Switch theme' }).click();
    for (const width of layouts) {
      await expectWorkspaceToFit(page, width);
      const artifactDirectory = process.env.DEVFORGE_SCREENSHOTS;
      if (
        artifactDirectory &&
        browserName === 'chromium' &&
        [375, 1440].includes(width)
      ) {
        await mkdir(artifactDirectory, { recursive: true });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: resolve(
            artifactDirectory,
            'password-' + theme + '-' + width + '.png',
          ),
          fullPage: true,
        });
      }
    }
  }
  await generate.focus();
  await expect(generate).toBeFocused();
  expect(errors).toEqual([]);
});

test('token decodes each displayed encoding to the requested bytes', async (test) => {
  const { page, errors } = await openWorkspace(test, session, 'token');
  const workspace = page.locator('#interactive-container');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  const encoding = workspace.getByLabel('Encoding');
  const size = workspace.getByLabel('Random Bytes per Token');
  const count = workspace.getByRole('spinbutton', { name: /Quantity/ });
  const values = workspace.locator('.gen-item-code');
  const validate = async (format, byteCount, quantity) => {
    await expect(values).toHaveCount(quantity);
    const valid = await values.evaluateAll(
      (nodes, { format, byteCount }) =>
        nodes.every(({ textContent: token }) => {
          if (format === 'Hexadecimal') {
            return /^[0-9a-f]+$/.test(token) && token.length === 2 * byteCount;
          }
          if (format === 'Base64URL') {
            return (
              /^[A-Za-z0-9_-]+$/.test(token) &&
              token.length === Math.ceil((byteCount * 4) / 3) &&
              atob(token.replaceAll('-', '+').replaceAll('_', '/')).length ===
                byteCount
            );
          }
          return (
            /^[A-Za-z0-9+/]+=*$/.test(token) &&
            token.length === 4 * Math.ceil(byteCount / 3) &&
            atob(token).length === byteCount
          );
        }),
      { format, byteCount },
    );
    expect(valid).toBe(true);
  };

  await expect(size).toHaveValue('32');
  await expect(encoding).toHaveValue('Base64URL');
  await button('Generate Tokens').click();
  await validate('Base64URL', 32, 5);
  for (const [format, length] of [
    ['Base64', 16],
    ['Hexadecimal', 24],
    ['Base64URL', 64],
  ]) {
    await encoding.selectOption(format);
    await size.selectOption(String(length));
    await count.fill('2');
    await expect(button('Copy All')).toBeDisabled();
    await button('Regenerate').click();
    await validate(format, length, 2);
  }
  await size.selectOption('custom');
  const bytes = workspace.getByRole('spinbutton', {
    name: /Custom byte length/,
  });
  const status = workspace.getByRole('status');
  await count.fill('100');
  await bytes.fill('4');
  await button('Generate Tokens').click();
  await validate('Base64URL', 4, 100);
  await count.fill('1');
  await bytes.fill('1024');
  await button('Generate Tokens').click();
  await validate('Base64URL', 1024, 1);
  for (const invalid of ['', '3', '4.5', '1025']) {
    await bytes.fill(invalid);
    await button('Generate Tokens').click();
    await expect(status).toHaveText(
      'Byte length must be between 4 and 1024 bytes.',
    );
    await expect(button('Copy All')).toBeDisabled();
  }
  await bytes.fill('12');
  await count.fill('101');
  await button('Generate Tokens').click();
  await expect(status).toHaveText('Quantity must be between 1 and 100.');
  await button('Reset Defaults').click();
  await expect(bytes).toBeHidden();
  await expect(size).toHaveValue('32');
  await expect(encoding).toHaveValue('Base64URL');
  await expect(count).toHaveValue('5');
  await expect(status).toHaveText('Ready');
  await button('Generate Tokens').click();
  await validate('Base64URL', 32, 5);
  await button('Clear').click();
  await expect(values).toHaveCount(0);
  await expect(button('Copy All')).toBeDisabled();
  await page.getByRole('link', { name: /Tool directory/ }).click();
  await expect(workspace).toBeHidden();
  await page.goto(session.origin + '/#token');
  await expect(size).toHaveValue('32');
  await expect(values).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('token masks output, copies current tokens and fits both themes', async (test) => {
  const { page, context, errors } = await openWorkspace(test, session, 'token');
  const workspace = page.locator('#interactive-container');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  const status = workspace.getByRole('status');
  await workspace.getByLabel('Random Bytes per Token').selectOption('24');
  await workspace.getByLabel('Encoding').selectOption('Base64');
  await workspace.getByRole('spinbutton', { name: /Quantity/ }).fill('2');
  await button('Generate Tokens').click();
  const rows = workspace.locator('.gen-item-code');
  await expect(rows).toHaveCount(2);
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    for (const [label, message, multiple] of [
      ['Copy token 1', 'Copied item to clipboard.', false],
      ['Copy All', 'Copied all to clipboard.', true],
    ]) {
      await button(label).click();
      await expect(status).toHaveText(message);
      const copied = await rows.evaluateAll(async (nodes, multiple) => {
        const clipboard = (await navigator.clipboard.readText()).replaceAll(
          '\r\n',
          '\n',
        );
        const expected = multiple
          ? nodes.map((node) => node.textContent).join('\n')
          : nodes[0].textContent;
        await navigator.clipboard.writeText('');
        return clipboard === expected;
      }, multiple);
      expect(copied).toBe(true);
    }
  }
  await button('Hide').click();
  expect(
    await rows.evaluateAll((nodes) =>
      nodes.every((node) => /^•{32}$/.test(node.textContent)),
    ),
  ).toBe(true);
  await button('Show').click();
  expect(
    await rows.evaluateAll((nodes) =>
      nodes.every((node) => /^[A-Za-z0-9+/]{32}$/.test(node.textContent)),
    ),
  ).toBe(true);
  await button('Hide').click();
  await button('Regenerate').click();
  for (const theme of ['dark', 'light']) {
    if (theme === 'light')
      await page.getByRole('button', { name: 'Switch theme' }).click();
    for (const width of layouts) {
      await expectWorkspaceToFit(page, width);
      const artifactDirectory = process.env.DEVFORGE_SCREENSHOTS;
      if (
        artifactDirectory &&
        browserName === 'chromium' &&
        [375, 1440].includes(width)
      ) {
        await mkdir(artifactDirectory, { recursive: true });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: resolve(
            artifactDirectory,
            'token-' + theme + '-' + width + '.png',
          ),
          fullPage: true,
        });
      }
    }
  }
  await button('Regenerate').focus();
  await expect(button('Regenerate')).toBeFocused();
  expect(errors).toEqual([]);
});

test('nanoid applies the visible alphabet, length and quantity', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'nanoid',
  );
  const workspace = page.locator('#interactive-container');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  const length = workspace.getByRole('spinbutton', { name: /ID Length/ });
  const count = workspace.getByRole('spinbutton', { name: /Quantity/ });
  const alphabet = workspace.getByRole('textbox', { name: /Alphabet/ });
  const rows = workspace.locator('.gen-item-code');
  await button('Generate NanoIDs').click();
  await expect(rows).toHaveCount(5);
  expect(
    (await rows.allTextContents()).every((id) =>
      /^[A-Za-z0-9_-]{21}$/.test(id),
    ),
  ).toBe(true);
  await length.fill('4');
  await count.fill('3');
  await alphabet.fill('01');
  await button('Regenerate').click();
  await expect(rows).toHaveCount(3);
  expect(
    (await rows.allTextContents()).every((id) => /^[01]{4}$/.test(id)),
  ).toBe(true);
  const status = workspace.getByRole('status');
  await alphabet.fill('aaa');
  await expect(button('Copy All')).toBeDisabled();
  await button('Generate NanoIDs').click();
  await expect(status).toContainText('at least 2 unique characters');
  await alphabet.fill('🛠b🛠');
  await length.fill('3');
  await button('Generate NanoIDs').click();
  await expect(status).toContainText('between 4 and 256');
  await length.fill('256');
  await count.fill('100');
  await button('Generate NanoIDs').click();
  await expect(rows).toHaveCount(100);
  expect(
    (await rows.allTextContents()).every(
      (id) => [...id].length === 256 && /^[🛠b]+$/u.test(id),
    ),
  ).toBe(true);

  await button('Reset Defaults').click();
  await expect(alphabet).toHaveValue(
    '_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
  );
  await expect(length).toHaveValue('21');
  await expect(count).toHaveValue('5');
  await expect(rows).toHaveCount(0);
  await alphabet.fill('ABC');
  await count.fill('2');
  await length.fill('8');
  await button('Generate NanoIDs').click();
  const expected = (await rows.allTextContents()).join('\n');
  const downloaded = page.waitForEvent('download');
  await button('Download TXT').click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toBe('devforge-nanoid.txt');
  expect(await readFile(await file.path(), 'utf8')).toBe(expected);
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy All').click();
    await expect(status).toHaveText('Copied all to clipboard.');
    expect(
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
        '\r\n',
        '\n',
      ),
    ).toBe(expected);
    await workspace
      .getByRole('button', { name: 'Copy', exact: true })
      .first()
      .click();
    await expect(status).toHaveText('Copied item to clipboard.');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      expected.split('\n')[0],
    );
  }
  for (const theme of ['dark', 'light']) {
    if (theme === 'light')
      await page.getByRole('button', { name: 'Switch theme' }).click();
    for (const width of layouts) {
      await expectWorkspaceToFit(page, width);
      const artifactDirectory = process.env.DEVFORGE_SCREENSHOTS;
      if (
        artifactDirectory &&
        browserName === 'chromium' &&
        [375, 1440].includes(width)
      ) {
        await mkdir(artifactDirectory, { recursive: true });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: resolve(
            artifactDirectory,
            'nanoid-' + theme + '-' + width + '.png',
          ),
          fullPage: true,
        });
      }
    }
  }
  await button('Clear').click();
  await expect(rows).toHaveCount(0);
  await page.getByRole('link', { name: /Tool directory/ }).click();
  await expect(workspace).toBeHidden();
  await page.goto(session.origin + '/#nanoid');
  await expect(length).toHaveValue('21');
  await expect(rows).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('secure-random verifies exact integer bounds and samples without replacement', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'secure-random',
  );
  const workspace = page.locator('#interactive-container');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  const min = workspace.getByLabel('Minimum Integer');
  const max = workspace.getByLabel('Maximum Integer');
  const count = workspace.getByRole('spinbutton', { name: /Quantity/ });
  const unique = workspace.getByRole('checkbox', { name: 'Unique results' });
  const rows = workspace.locator('.gen-item-code');
  const status = workspace.getByRole('status');
  await button('Generate Numbers').click();
  await expect(rows).toHaveCount(5);
  expect(
    (await rows.allTextContents()).every(
      (item) => /^\d+$/.test(item) && Number(item) >= 1 && Number(item) <= 100,
    ),
  ).toBe(true);
  await min.fill('9007199254740993000');
  await max.fill('9007199254740993002');
  await count.fill('3');
  await unique.check({ timeout: 2000 });
  await button('Regenerate').click();
  expect((await rows.allTextContents()).sort()).toEqual([
    '9007199254740993000',
    '9007199254740993001',
    '9007199254740993002',
  ]);
  const expected = (await rows.allTextContents()).join('\n');
  const download = page.waitForEvent('download');
  await button('Download TXT').click();
  expect(await readFile(await (await download).path(), 'utf8')).toBe(expected);
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy All').click();
    await expect(status).toHaveText('Copied all to clipboard.');
    expect(
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
        '\r\n',
        '\n',
      ),
    ).toBe(expected);
  }
  await count.fill('4');
  await button('Generate Numbers').click();
  await expect(status).toContainText('Impossible unique request');
  await expect(button('Copy All')).toBeDisabled();
  await min.fill('');
  await button('Generate Numbers').click();
  await expect(status).toContainText(
    'Min and Max values must be valid integer strings',
  );
  await min.fill('-3');
  await max.fill('-3');
  await unique.uncheck();
  await count.fill('1000');
  await button('Generate Numbers').click();
  await expect(rows).toHaveCount(1000);
  expect((await rows.allTextContents()).every((item) => item === '-3')).toBe(
    true,
  );
  await button('Reset Defaults').click();
  await expect(rows).toHaveCount(0);
  await expect(count).toHaveValue('5');
  await expect(min).toHaveValue('1');
  await expect(max).toHaveValue('100');
  await expect(unique).not.toBeChecked();
  await min.fill('-200');
  await max.fill('-198');
  await count.fill('3');
  await unique.check();
  await button('Generate Numbers').click();
  expect((await rows.allTextContents()).sort()).toEqual([
    '-198',
    '-199',
    '-200',
  ]);
  for (const theme of ['dark', 'light']) {
    if (theme === 'light')
      await page.getByRole('button', { name: 'Switch theme' }).click();
    for (const width of layouts) {
      await expectWorkspaceToFit(page, width);
      const directory = process.env.DEVFORGE_SCREENSHOTS;
      if (
        directory &&
        browserName === 'chromium' &&
        [375, 1440].includes(width)
      ) {
        await mkdir(directory, { recursive: true });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: resolve(
            directory,
            'secure-random-' + theme + '-' + width + '.png',
          ),
          fullPage: true,
        });
      }
    }
  }
  await button('Clear').click();
  await expect(rows).toHaveCount(0);
  await page.getByRole('link', { name: /Tool directory/ }).click();
  await expect(workspace).toBeHidden();
  await page.goto(session.origin + '/#secure-random');
  await expect(min).toHaveValue('1');
  await expect(rows).toHaveCount(0);
  expect(errors).toEqual([]);
});
