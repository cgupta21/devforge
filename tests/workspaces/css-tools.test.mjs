import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { before, test } from 'node:test';
import { expect } from '@playwright/test';
import {
  expectWorkspaceToFit,
  openWorkspace,
  startWorkspaceBrowser,
} from './browser.mjs';

const browserName = process.env.DEVFORGE_TEST_BROWSER || 'chromium';
let session;
before(async (test) => {
  session = await startWorkspaceBrowser(test, browserName);
});

async function verifyLayouts(page, id) {
  const widths = process.env.DEVFORGE_EXPANDED
    ? [320, 375, 390, 768, 1024, 1440, 1686]
    : [375, 1440];
  for (const theme of ['dark', 'light']) {
    if (theme === 'light')
      await page.getByRole('button', { name: 'Switch theme' }).click();
    for (const width of widths) {
      await expectWorkspaceToFit(page, width);
      const directory = process.env.DEVFORGE_SCREENSHOTS;
      if (
        directory &&
        browserName === 'chromium' &&
        width === (theme === 'light' ? 375 : 1440)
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

test('css-gradient keeps its controls, browser preview and exports in sync', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'css-gradient',
  );
  const workspace = page.locator('#interactive-container');
  const angle = workspace.getByRole('spinbutton', {
    name: 'Angle numeric value',
  });
  const output = workspace.locator('pre code');
  const preview = workspace.locator('.gradient-preview-box');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  const preset = workspace.getByLabel('Preset', { exact: true });
  await expect(output).toHaveText(
    'background-image: linear-gradient(135deg, #171717 0%, #A31C1B 50%, #D12F2F 100%);',
  );
  await preset.selectOption('High Precision (Conic)');
  await expect(angle).toHaveValue('0', { timeout: 2000 });
  await expect(output).toContainText('conic-gradient(from 0deg');
  await preset.selectOption('Molten Core (Radial)');
  await expect(angle).toBeHidden();
  await workspace.getByLabel('Shape').selectOption('ellipse');
  await expect(output).toContainText('radial-gradient(ellipse');
  await workspace.getByLabel('Gradient Type').selectOption('linear');
  await angle.fill('45');
  await expect(
    workspace.getByRole('slider', { name: 'Angle slider' }),
  ).toHaveValue('45');
  await button('Add Color Stop').click();
  await workspace.getByLabel('Color 4', { exact: true }).fill('blue');
  await workspace.getByLabel('Position 4', { exact: true }).fill('85');
  await button('Remove Color Stop 3').click();
  const gradient = 'linear-gradient(45deg, #D12F2F 0%, #A31C1B 40%, blue 85%)';
  await expect(output).toHaveText('background-image: ' + gradient + ';');
  const computed = await preview.evaluate(
    (element) => getComputedStyle(element).backgroundImage,
  );
  expect(computed).toContain('linear-gradient(45deg');
  expect(computed).toContain('rgb(0, 0, 255) 85%');
  await workspace.getByLabel('Color 3', { exact: true }).fill('invalid-color');
  await expect(workspace.getByRole('status')).toContainText('valid CSS color');
  await expect(button('Copy CSS')).toBeDisabled();
  await workspace.getByLabel('Color 3', { exact: true }).fill('blue');
  const format = workspace.getByLabel('Output Format');
  await format.selectOption('background');
  await expect(output).toHaveText('background: ' + gradient + ';');
  await format.selectOption('full-rule');
  const rule =
    '.devforge-gradient {\n  background-image: ' +
    gradient +
    ';\n  background-repeat: no-repeat;\n}';
  expect(await output.textContent()).toBe(rule);
  const pending = page.waitForEvent('download');
  await button('Download CSS').click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe('devforge-gradient.css');
  expect(await readFile(await file.path(), 'utf8')).toBe(rule);
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy CSS').click();
    await expect(workspace.getByRole('status')).toHaveText(
      'Copied CSS to clipboard.',
    );
    expect(
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
        '\r\n',
        '\n',
      ),
    ).toBe(rule);
  }
  await verifyLayouts(page, 'css-gradient');
  await button('Reset Defaults').click();
  await expect(preset).toHaveValue('Industrial Forge (Brand)');
  await expect(angle).toHaveValue('135');
  await expect(format).toHaveValue('background-image');
  await expect(output).toContainText('linear-gradient(135deg');
  expect(errors).toEqual([]);
});

test('box-shadow renders and exports the configured layers in their displayed order', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'box-shadow',
  );
  const workspace = page.locator('#interactive-container');
  const preview = workspace.locator('.shadow-preview-element');
  const output = workspace.locator('.br-css-output');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  await expect(output).toHaveText(
    'box-shadow: 12px 12px 20px 0px rgba(0, 0, 0, 0.35);',
  );
  await expect(preview).toHaveCSS(
    'box-shadow',
    'rgba(0, 0, 0, 0.35) 12px 12px 20px 0px',
  );
  await button('+ Add Shadow Layer').click();
  await workspace
    .getByRole('spinbutton', { name: 'Horizontal Offset' })
    .fill('-10');
  await expect(
    workspace.getByRole('slider', { name: 'Horizontal Offset' }),
  ).toHaveValue('-10', { timeout: 2000 });
  await workspace.getByRole('spinbutton', { name: 'Blur Radius' }).fill('8');
  await workspace.getByLabel('Shadow color value').fill('#112233');
  await workspace.getByRole('checkbox', { name: 'Inset Shadow' }).check();
  await workspace.getByTitle('Move Up').nth(1).click();
  const declaration =
    'box-shadow: inset -10px 4px 8px 0px #112233, 12px 12px 20px 0px rgba(0, 0, 0, 0.35);';
  await expect(output).toHaveText(declaration);
  expect(
    await preview.evaluate((element) => getComputedStyle(element).boxShadow),
  ).toMatch(/^rgb\(17, 34, 51\) -10px 4px 8px 0px inset,/);
  await button('Dark').click();
  await expect(
    workspace.locator('.shadow-preview-element').locator('..'),
  ).toHaveCSS('background-color', 'rgb(17, 19, 24)');
  const format = workspace.getByLabel('CSS output style');
  await format.selectOption('Multi-line property');
  expect(await output.textContent()).toContain('box-shadow:\n');
  await format.selectOption('Full selector rule');
  const rule = await output.textContent();
  expect(rule).toContain('.devforge-shadow {');
  expect(rule).toContain('inset -10px 4px 8px 0px #112233');
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy CSS').click();
    await expect(workspace.getByRole('status')).toHaveText(
      'Copied CSS to clipboard.',
    );
    expect(
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
        '\r\n',
        '\n',
      ),
    ).toBe(rule);
  }
  await verifyLayouts(page, 'box-shadow');
  await workspace.getByTitle('Remove Layer').first().click();
  await expect(output).not.toContainText('inset');
  await button('Reset Defaults').click();
  await expect(format).toHaveValue('Single-line property');
  await expect(output).toHaveText(
    'box-shadow: 12px 12px 20px 0px rgba(0, 0, 0, 0.35);',
  );
  expect(errors).toEqual([]);
});

test('border-radius applies four-corner, linked and elliptical CSS', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'border-radius',
  );
  const workspace = page.locator('#interactive-container');
  const shape = workspace.locator('.radius-preview-box');
  const value = (name) =>
    workspace.getByRole('spinbutton', { name: name + ' numeric value' });
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  const output = workspace.locator('.qr-svg-source code');
  await expect(shape).toHaveCSS('border-top-left-radius', '16px', {
    timeout: 2000,
  });
  await expect(shape).toHaveCSS('background-color', 'rgb(163, 28, 27)');
  await value('Top Left').fill('35');
  await value('Bottom Right').fill('6');
  await expect(output).toHaveText('border-radius: 35px 16px 6px;');
  await expect(shape).toHaveCSS('border-bottom-right-radius', '6px');
  await expect(shape).toHaveCSS('border-bottom-left-radius', '16px');
  await value('Bottom Left').fill('11');
  await expect(output).toHaveText('border-radius: 35px 16px 6px 11px;');
  const link = workspace.getByRole('checkbox', { name: 'Link corners' });
  await link.check();
  await value('Top Right').fill('22');
  await expect(value('Bottom Left')).toHaveValue('22');
  await expect(output).toHaveText('border-radius: 22px;');
  await link.uncheck();
  await workspace.getByLabel('Unit').selectOption('%');
  await workspace.getByRole('checkbox', { name: 'Elliptical corners' }).check();
  await value('Top Left vertical').fill('40');
  await expect(shape).toHaveCSS('border-top-left-radius', '22% 40%');
  const format = workspace.getByLabel('Output Format');
  await format.selectOption('Full CSS class');
  const rule =
    '.devforge-radius {\n  border-radius: 22% 22% 22% 22% / 40% 24% 24% 24%;\n}';
  expect(await output.textContent()).toBe(rule);
  const pending = page.waitForEvent('download');
  await button('Download CSS').click();
  expect(await readFile(await (await pending).path(), 'utf8')).toBe(rule);
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy CSS').click();
    await expect(workspace.getByRole('status')).toHaveText(
      'Copied CSS to clipboard.',
    );
    expect(
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
        '\r\n',
        '\n',
      ),
    ).toBe(rule);
  }
  await verifyLayouts(page, 'border-radius');
  await value('Top Left').fill('-1');
  await expect(workspace.getByRole('status')).toContainText('nonnegative');
  await expect(button('Copy CSS')).toBeDisabled();
  await button('Reset Defaults').click();
  await expect(workspace.getByLabel('Unit')).toHaveValue('px');
  await expect(output).toHaveText('border-radius: 16px;');
  expect(errors).toEqual([]);
});

test('css-transform computes and exports 2D and 3D transforms', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'css-transform',
  );
  const workspace = page.locator('#interactive-container');
  const output = workspace.locator('.qr-svg-source code');
  const shape = workspace.locator('.tr-preview-box');
  const field = (name) =>
    workspace.getByRole('spinbutton', { name: name + ' numeric value' });
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  await field('Translate X').fill('24');
  await expect(output).toContainText('translate(24px, 0px)');
  expect(
    await shape.evaluate(
      (node) => new DOMMatrix(getComputedStyle(node).transform).m41,
    ),
  ).toBe(24);
  await workspace
    .getByText('Advanced transforms', { exact: true })
    .click({ timeout: 2000 });
  await field('Perspective').fill('800');
  await field('Translate Z').fill('16');
  await field('Rotate Y (3D)').fill('30');
  await field('Scale X').fill('1.5');
  await field('Skew Y').fill('10');
  await workspace.getByLabel('Transform Origin').selectOption('100% 0%');
  const transform =
    'perspective(800px) translate3d(24px, 0px, 16px) rotateY(30deg) scale(1.5, 1) skewY(10deg)';
  await expect(output).toContainText('transform: ' + transform + ';');
  await expect(output).toContainText('transform-origin: 100% 0%;');
  const matchesPreview = await shape.evaluate((node, expected) => {
    const reference = document.createElement('div');
    reference.style.transform = expected;
    document.body.append(reference);
    const equal =
      getComputedStyle(reference).transform ===
      getComputedStyle(node).transform;
    reference.remove();
    return equal;
  }, transform);
  expect(matchesPreview).toBe(true);
  await workspace
    .getByLabel('Output Format')
    .selectOption('transform property only');
  await expect(output).toHaveText('transform: ' + transform + ';');
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy CSS').click();
    await expect(workspace.getByRole('status')).toContainText('Copied CSS');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'transform: ' + transform + ';',
    );
  }
  await verifyLayouts(page, 'css-transform');
  await button('Reset Defaults').click();
  await expect(field('Translate X')).toHaveValue('0');
  await expect(workspace.getByLabel('Output Format')).toHaveValue(
    'Full CSS class with origin',
  );
  await expect(output).toContainText('transform: perspective(1000px);');
  expect(errors).toEqual([]);
});

test('css-filter applies and exports the configured filter chain', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'css-filter',
  );
  const workspace = page.locator('#interactive-container');
  const output = workspace.locator('.qr-svg-source code');
  const field = (name) =>
    workspace.getByRole('spinbutton', {
      name: name + ' numeric value',
      exact: true,
    });
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  await field('Blur').fill('4');
  await expect(output).toContainText('filter: blur(4px);', { timeout: 2000 });
  await field('Brightness').fill('125');
  await field('Grayscale').fill('25');
  await workspace.getByText('Advanced filters', { exact: true }).click();
  await field('Hue Rotate').fill('45');
  await field('Invert').fill('20');
  await field('Opacity').fill('60');
  await field('Saturate').fill('150');
  await field('Sepia').fill('30');
  await workspace.getByRole('checkbox', { name: 'Drop shadow' }).check();
  await field('Shadow X').fill('6');
  const expected =
    'blur(4px) brightness(125%) grayscale(25%) hue-rotate(45deg) invert(20%) opacity(60%) saturate(150%) sepia(30%) drop-shadow(6px 4px 8px #171717)';
  const format = workspace.getByLabel('Output Format');
  await format.selectOption('filter property only');
  await expect(output).toHaveText('filter: ' + expected + ';');
  const sample = workspace.locator('.filter-sample');
  await expect(sample).toHaveCSS(
    'filter',
    'blur(4px) brightness(1.25) grayscale(0.25) hue-rotate(45deg) invert(0.2) opacity(0.6) saturate(1.5) sepia(0.3) drop-shadow(rgb(23, 23, 23) 6px 4px 8px)',
  );
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 3;
    const context = canvas.getContext('2d');
    context.fillStyle = '#d12f2f';
    context.fillRect(0, 0, 2, 3);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await workspace.getByLabel('Local preview image').setInputFiles({
    name: 'sample.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  });
  const image = workspace.getByRole('img', { name: 'Local filter preview' });
  await expect(image).toBeVisible();
  expect(
    await image.evaluate((element) => [
      element.naturalWidth,
      element.naturalHeight,
    ]),
  ).toEqual([2, 3]);
  expect(
    await image.evaluate((element) => getComputedStyle(element).filter),
  ).toContain('blur(4px)');
  await button('Use Sample').click();
  await expect(sample).toBeVisible();
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy CSS').click();
    await expect(workspace.getByRole('status')).toContainText('Copied CSS');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'filter: ' + expected + ';',
    );
  }
  await verifyLayouts(page, 'css-filter');
  await button('Reset Defaults').click();
  await expect(field('Brightness')).toHaveValue('100');
  await expect(field('Blur')).toHaveValue('0');
  await expect(output).toHaveText('.devforge-filtered { filter: none; }');
  await expect(sample).toHaveCSS('filter', 'none');
  expect(errors).toEqual([]);
});

test('css-unit-converter honors font, viewport and physical unit context', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'css-unit-converter',
  );
  const workspace = page.locator('#interactive-container');
  const output = workspace.locator('.qr-svg-source code');
  const number = (name) =>
    workspace.getByRole('spinbutton', { name, exact: true });
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  const unit = workspace.getByLabel('Unit', { exact: true });
  await unit.selectOption('rem');
  await workspace.getByRole('spinbutton', { name: /^Value/ }).fill('2');
  await workspace
    .getByRole('spinbutton', { name: /^Root Font Size/ })
    .fill('20');
  await expect(output).toContainText('40px', { timeout: 2000 });
  await number('Parent Font Size (px)').fill('10');
  await number('Viewport Width (px)').fill('1000');
  await number('Viewport Height (px)').fill('500');
  const conversions = JSON.parse(await output.textContent());
  expect(conversions).toMatchObject({
    px: '40px',
    rem: '2rem',
    em: '4em',
    vw: '4vw',
    vh: '8vh',
    vmin: '8vmin',
    vmax: '4vmax',
    pt: '30pt',
    pc: '2.5pc',
    context: {
      rootFontSize: '20px',
      parentFontSize: '10px',
      viewport: '1000x500px',
    },
  });
  await unit.selectOption('cm');
  await number('Value').fill('2.54');
  const target = workspace.getByLabel('Target Unit');
  await target.selectOption('px');
  await expect(output).toHaveText('96px');
  await unit.selectOption('px');
  await number('Value').fill('-16');
  await target.selectOption('em');
  await expect(output).toHaveText('-1.6em');
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy Result').click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      '-1.6em',
    );
  }
  await verifyLayouts(page, 'css-unit-converter');
  await number('Root Font Size (px)').fill('0');
  await expect(workspace.getByRole('status')).toContainText('positive');
  await expect(button('Copy Result')).toBeDisabled();
  await button('Reset Defaults').click();
  await expect(unit).toHaveValue('px');
  await expect(number('Value')).toHaveValue('16');
  await expect(number('Root Font Size (px)')).toHaveValue('16');
  expect(JSON.parse(await output.textContent()).rem).toBe('1rem');
  expect(errors).toEqual([]);
});

test('css-animation previews its generated keyframes and respects reduced motion', async (test) => {
  const { page, context, errors } = await openWorkspace(
    test,
    session,
    'css-animation',
  );
  const workspace = page.locator('#interactive-container');
  const output = workspace.locator('.qr-svg-source code');
  const preview = workspace.locator('.animated-element');
  const button = (name) => workspace.getByRole('button', { name, exact: true });
  await expect(output).toContainText('@keyframes industrial-hammer-strike', {
    timeout: 2000,
  });
  await expect(preview).toHaveCSS('animation-name', 'industrial-hammer-strike');
  await expect(preview).toHaveCSS('animation-duration', '0.8s');
  await workspace.getByLabel('Preset').selectOption('DevForge Heartbeat Pulse');
  await expect(preview).toHaveCSS('animation-name', 'devforge-heartbeat-pulse');
  await workspace
    .getByText('Advanced animation settings', { exact: true })
    .click();
  const keyframes = workspace.getByRole('textbox', {
    name: 'Keyframes (JSON)',
  });
  await keyframes.fill('[{"step":0,"opacity":0.25},{"step":100,"opacity":1}]');
  await workspace.getByLabel('Direction').selectOption('alternate');
  await workspace.getByLabel('Iteration').selectOption('2');
  await expect(output).toContainText('0% { opacity: 0.25; }');
  await expect(preview).toHaveCSS('animation-direction', 'alternate');
  await expect(preview).toHaveCSS('animation-iteration-count', '2');
  const frames = await preview.evaluate((node) =>
    node.getAnimations()[0].effect.getKeyframes(),
  );
  expect(frames.map(({ offset, opacity }) => [offset, opacity])).toEqual([
    [0, '0.25'],
    [1, '1'],
  ]);
  await button('Pause').click();
  await expect(preview).toHaveCSS('animation-play-state', 'paused');
  await button('Replay').click();
  await expect(preview).toHaveCSS('animation-play-state', 'running');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(preview).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const format = workspace.getByLabel('Output Format');
  await format.selectOption('Keyframes Only');
  expect(await output.textContent()).toMatch(
    /^@keyframes devforge-heartbeat-pulse/,
  );
  expect(await output.textContent()).not.toContain('animation:');
  await format.selectOption('animation property only');
  await expect(output).toHaveText(
    'animation: devforge-heartbeat-pulse 1.2s ease-in-out 0s 2 alternate both;',
  );
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await button('Copy CSS').click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      await output.textContent(),
    );
  }
  await format.selectOption('Full Rule with Reduced-Motion');
  await expect(output).toContainText('@media (prefers-reduced-motion: reduce)');
  await verifyLayouts(page, 'css-animation');
  await keyframes.fill('[]');
  await expect(workspace.getByRole('status')).toContainText(
    'at least one keyframe',
  );
  await expect(button('Copy CSS')).toBeDisabled();
  await button('Reset Defaults').click();
  await expect(preview).toHaveCSS('animation-name', 'industrial-hammer-strike');
  expect(errors).toEqual([]);
});
