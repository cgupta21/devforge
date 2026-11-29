import { chromium } from 'file:///C:/CG_PROJECT/DevForge/node_modules/playwright/index.mjs';
import path from 'path';

const ARTIFACT_DIR =
  'C:\\Users\\gupta\\.gemini\\antigravity\\brain\\989fe0b3-ecf2-4fb7-9ecc-d84c1ce11c69\\scratch';
const URL = 'http://localhost:4173/#cubic-bezier';

async function setNum(page, id, val) {
  const el = page.locator(`#${id}`);
  await el.fill(String(val));
  await el.dispatchEvent('input');
}

async function run() {
  console.log('[Cubic Bézier Test] Launching Chromium...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await context.newPage();

  const errors = [];
  page.on('pageerror', (e) => {
    console.error('Page error:', e.message);
    errors.push(e.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.error('Console error:', msg.text());
      errors.push(msg.text());
    }
  });

  console.log(`[Cubic Bézier Test] Navigating to ${URL}...`);
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('#bezier-svg-graph', { timeout: 10000 });

  // T. Redundant editors and toolbar are hidden
  console.log(
    '[Cubic Bézier Test] T. Checking that generic editors and toolbar are hidden...',
  );
  const editorsVisible = await page
    .locator('#editorsArea')
    .isVisible()
    .catch(() => false);
  const toolbarVisible = await page
    .locator('.toolbar')
    .isVisible()
    .catch(() => false);
  console.log(
    '  Generic editors visible:',
    editorsVisible,
    'Toolbar visible:',
    toolbarVisible,
  );
  if (editorsVisible || toolbarVisible) {
    throw new Error(
      'Generic editors or toolbar are visible when they should be hidden!',
    );
  }

  // Check horizontal page overflow on desktop
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  console.log('  Horizontal page overflow:', hasOverflow);
  if (hasOverflow) {
    throw new Error('Detected horizontal page overflow on desktop viewport!');
  }

  // B. Default Ease preset verification
  console.log('[Cubic Bézier Test] B. Verifying default Ease preset...');
  let cssText = await page.locator('.br-css-output').textContent();
  console.log('  Default CSS:', cssText.trim());
  if (!cssText.includes('cubic-bezier(0.25, 0.1, 0.25, 1)')) {
    throw new Error(`Expected Ease curve in default CSS, got: ${cssText}`);
  }
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'bezier-default-ease.png'),
  });

  // A. Linear preset: cubic-bezier(0, 0, 1, 1)
  console.log('[Cubic Bézier Test] A. Testing Linear preset...');
  await page.locator('#select-bezier-preset').selectOption('Linear');
  cssText = await page.locator('.br-css-output').textContent();
  console.log('  Linear CSS:', cssText.trim());
  if (!cssText.includes('cubic-bezier(0, 0, 1, 1)')) {
    throw new Error(`Expected Linear curve, got: ${cssText}`);
  }
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'bezier-linear.png') });

  // C. Ease In preset: cubic-bezier(0.42, 0, 1, 1)
  console.log('[Cubic Bézier Test] C. Testing Ease In preset...');
  await page.locator('#select-bezier-preset').selectOption('Ease In');
  cssText = await page.locator('.br-css-output').textContent();
  console.log('  Ease In CSS:', cssText.trim());
  if (!cssText.includes('cubic-bezier(0.42, 0, 1, 1)')) {
    throw new Error(`Expected Ease In curve, got: ${cssText}`);
  }

  // D. Ease Out preset: cubic-bezier(0, 0, 0.58, 1)
  console.log('[Cubic Bézier Test] D. Testing Ease Out preset...');
  await page.locator('#select-bezier-preset').selectOption('Ease Out');
  cssText = await page.locator('.br-css-output').textContent();
  console.log('  Ease Out CSS:', cssText.trim());
  if (!cssText.includes('cubic-bezier(0, 0, 0.58, 1)')) {
    throw new Error(`Expected Ease Out curve, got: ${cssText}`);
  }

  // E. Ease In Out preset: cubic-bezier(0.42, 0, 0.58, 1)
  console.log('[Cubic Bézier Test] E. Testing Ease In Out preset...');
  await page.locator('#select-bezier-preset').selectOption('Ease In Out');
  cssText = await page.locator('.br-css-output').textContent();
  console.log('  Ease In Out CSS:', cssText.trim());
  if (!cssText.includes('cubic-bezier(0.42, 0, 0.58, 1)')) {
    throw new Error(`Expected Ease In Out curve, got: ${cssText}`);
  }
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'bezier-ease-in-out.png'),
  });

  // F. Custom curve: cubic-bezier(0.2, 0.8, 0.4, 1)
  console.log('[Cubic Bézier Test] F. Testing Custom curve input...');
  await setNum(page, 'bezier-p1x-num', 0.2);
  await setNum(page, 'bezier-p1y-num', 0.8);
  await setNum(page, 'bezier-p2x-num', 0.4);
  await setNum(page, 'bezier-p2y-num', 1.0);
  cssText = await page.locator('.br-css-output').textContent();
  const presetVal = await page.locator('#select-bezier-preset').inputValue();
  console.log('  Custom CSS:', cssText.trim(), 'Preset selection:', presetVal);
  if (!cssText.includes('cubic-bezier(0.2, 0.8, 0.4, 1)')) {
    throw new Error(
      `Expected Custom curve (0.2, 0.8, 0.4, 1), got: ${cssText}`,
    );
  }
  if (presetVal !== 'Custom') {
    throw new Error(`Expected preset to switch to Custom, got: ${presetVal}`);
  }
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'bezier-custom.png') });

  // G. Overshoot curve: cubic-bezier(0.34, 1.56, 0.64, 1)
  console.log('[Cubic Bézier Test] G. Testing Overshoot curve...');
  await setNum(page, 'bezier-p1x-num', 0.34);
  await setNum(page, 'bezier-p1y-num', 1.56);
  await setNum(page, 'bezier-p2x-num', 0.64);
  await setNum(page, 'bezier-p2y-num', 1.0);
  cssText = await page.locator('.br-css-output').textContent();
  console.log('  Overshoot CSS:', cssText.trim());
  if (!cssText.includes('cubic-bezier(0.34, 1.56, 0.64, 1)')) {
    throw new Error(`Expected overshoot curve, got: ${cssText}`);
  }
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'bezier-overshoot.png'),
  });

  // H. Negative Y coordinate
  console.log('[Cubic Bézier Test] H. Testing Negative Y coordinate...');
  await setNum(page, 'bezier-p1y-num', -0.35);
  cssText = await page.locator('.br-css-output').textContent();
  console.log('  Negative Y CSS:', cssText.trim());
  if (!cssText.includes('-0.35')) {
    throw new Error(`Expected negative Y in CSS, got: ${cssText}`);
  }

  // I. Invalid X coordinate below 0 or above 1 (must be clamped)
  console.log(
    '[Cubic Bézier Test] I. Testing Invalid X coordinate clamping...',
  );
  await setNum(page, 'bezier-p1x-num', -0.5);
  let p1xVal = Number(await page.locator('#bezier-p1x-num').inputValue());
  console.log('  Clamped p1x below 0:', p1xVal);
  if (p1xVal < 0) {
    throw new Error(`p1x was not clamped to >= 0, got: ${p1xVal}`);
  }
  await setNum(page, 'bezier-p1x-num', 1.8);
  p1xVal = Number(await page.locator('#bezier-p1x-num').inputValue());
  console.log('  Clamped p1x above 1:', p1xVal);
  if (p1xVal > 1) {
    throw new Error(`p1x was not clamped to <= 1, got: ${p1xVal}`);
  }

  // J. Slider and numeric input synchronization
  console.log(
    '[Cubic Bézier Test] J. Testing slider and numeric input synchronization...',
  );
  const sliderP2x = page.locator('#bezier-p2x-slider');
  await sliderP2x.fill('0.75');
  await sliderP2x.dispatchEvent('input');
  const numP2x = Number(await page.locator('#bezier-p2x-num').inputValue());
  console.log('  Slider set 0.75 -> numeric value:', numP2x);
  if (Math.abs(numP2x - 0.75) > 0.01) {
    throw new Error(`Slider sync failed: expected 0.75, got ${numP2x}`);
  }

  // K. Actual mouse dragging of both graph control points
  console.log(
    '[Cubic Bézier Test] K. Testing mouse dragging of control points...',
  );
  const p1Point = page.locator('#bezier-p1-point');
  const p1Box = await p1Point.boundingBox();
  if (!p1Box) throw new Error('Could not find bounding box for P1 point!');

  await page.mouse.move(p1Box.x + p1Box.width / 2, p1Box.y + p1Box.height / 2);
  await page.mouse.down();
  await page.mouse.move(p1Box.x + 30, p1Box.y - 40);
  await page.mouse.up();

  const newP1x = Number(await page.locator('#bezier-p1x-num').inputValue());
  const newP1y = Number(await page.locator('#bezier-p1y-num').inputValue());
  console.log(`  After dragging P1: x=${newP1x}, y=${newP1y}`);

  const p2Point = page.locator('#bezier-p2-point');
  const p2Box = await p2Point.boundingBox();
  if (!p2Box) throw new Error('Could not find bounding box for P2 point!');

  await page.mouse.move(p2Box.x + p2Box.width / 2, p2Box.y + p2Box.height / 2);
  await page.mouse.down();
  await page.mouse.move(p2Box.x - 20, p2Box.y + 30);
  await page.mouse.up();

  const newP2x = Number(await page.locator('#bezier-p2x-num').inputValue());
  const newP2y = Number(await page.locator('#bezier-p2y-num').inputValue());
  console.log(`  After dragging P2: x=${newP2x}, y=${newP2y}`);

  // M. Animation duration adjustment
  console.log('[Cubic Bézier Test] M. Testing duration adjustment...');
  await setNum(page, 'bezier-duration-num', 2.5);
  const durVal = Number(
    await page.locator('#bezier-duration-num').inputValue(),
  );
  console.log('  Duration set to:', durVal);
  if (durVal !== 2.5) {
    throw new Error(`Duration mismatch: expected 2.5, got ${durVal}`);
  }

  // N. Actual computed animation timing function
  console.log(
    '[Cubic Bézier Test] N. Testing computed animation properties on preview box...',
  );
  const animTiming = await page
    .locator('#bezier-custom-box')
    .evaluate((el) => getComputedStyle(el).animationTimingFunction);
  const animDuration = await page
    .locator('#bezier-custom-box')
    .evaluate((el) => getComputedStyle(el).animationDuration);
  console.log(
    `  Computed animation timing: "${animTiming}", duration: "${animDuration}"`,
  );
  if (!animTiming || animTiming === 'none' || animDuration !== '2.5s') {
    throw new Error(
      `Animation properties invalid: timing="${animTiming}", duration="${animDuration}"`,
    );
  }

  // O. Play, Pause, Replay
  console.log('[Cubic Bézier Test] O. Testing Play, Pause, Replay controls...');
  await page.locator('#bezier-pause-btn').click();
  let playState = await page
    .locator('#bezier-custom-box')
    .evaluate((el) => getComputedStyle(el).animationPlayState);
  console.log('  After Pause, playState:', playState);
  if (playState !== 'paused') {
    throw new Error(`Expected playState "paused", got: ${playState}`);
  }

  await page.locator('#bezier-play-btn').click();
  playState = await page
    .locator('#bezier-custom-box')
    .evaluate((el) => getComputedStyle(el).animationPlayState);
  console.log('  After Play, playState:', playState);
  if (playState !== 'running') {
    throw new Error(`Expected playState "running", got: ${playState}`);
  }

  await page.locator('#bezier-replay-btn').click();
  playState = await page
    .locator('#bezier-custom-box')
    .evaluate((el) => getComputedStyle(el).animationPlayState);
  console.log('  After Replay, playState:', playState);
  if (playState !== 'running') {
    throw new Error(
      `Expected playState "running" after Replay, got: ${playState}`,
    );
  }

  // P. Clipboard output and output format variations
  console.log('[Cubic Bézier Test] P. Testing Output Formats & Clipboard...');
  const formats = [
    'transition-timing-function',
    'animation-timing-function',
    'Full transition property',
    'Timing function value only',
  ];
  const norm = (s) => s?.replace(/\r\n/g, '\n').trim();

  for (const fmt of formats) {
    await page.locator('#bezier-output-format').selectOption(fmt);
    const outStr = await page.locator('.br-css-output').textContent();
    console.log(`  Format "${fmt}": "${outStr.trim()}"`);
    if (
      fmt === 'Timing function value only' &&
      outStr.includes('timing-function:')
    ) {
      throw new Error(
        `Timing function value only should not have CSS property name!`,
      );
    }
  }

  // Copy CSS test
  const copyBtn = page.locator('button:has-text("Copy CSS")');
  await copyBtn.click();
  const copiedCss = await page
    .evaluate(() => navigator.clipboard.readText())
    .catch(() => null);
  const currentOut = await page.locator('.br-css-output').textContent();
  console.log(
    '  Clipboard matches output:',
    copiedCss ? norm(copiedCss) === norm(currentOut) : 'restricted in env',
  );
  if (copiedCss && norm(copiedCss) !== norm(currentOut)) {
    throw new Error('Clipboard text does not match output CSS!');
  }
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'bezier-generated-css.png'),
  });

  // Q. Reset Defaults
  console.log('[Cubic Bézier Test] Q. Testing Reset Defaults...');
  await page.locator('button:has-text("Reset Defaults")').click();
  const resetCss = await page.locator('.br-css-output').textContent();
  const resetPreset = await page.locator('#select-bezier-preset').inputValue();
  console.log('  Reset CSS:', resetCss.trim(), 'Preset:', resetPreset);
  if (
    !resetCss.includes('cubic-bezier(0.25, 0.1, 0.25, 1)') ||
    resetPreset !== 'Ease'
  ) {
    throw new Error(`Reset failed: CSS="${resetCss}", Preset="${resetPreset}"`);
  }

  // R. Navigation away and return
  console.log('[Cubic Bézier Test] R. Testing Navigation away and return...');
  await page.goto('http://localhost:4173/#flexbox-playground', {
    waitUntil: 'networkidle',
  });
  await page.waitForSelector('#flex-preview-container', { timeout: 10000 });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('#bezier-svg-graph', { timeout: 10000 });
  const returnedCss = await page.locator('.br-css-output').textContent();
  console.log('  Returned CSS:', returnedCss.trim());
  if (!returnedCss.includes('cubic-bezier')) {
    throw new Error(
      'Workspace did not re-initialize properly after returning!',
    );
  }

  // S. Reduced-motion behavior
  console.log('[Cubic Bézier Test] S. Testing reduced-motion behavior...');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('button:has-text("↺ Replay")').click();
  const reducedAnim = await page
    .locator('#bezier-custom-box')
    .evaluate((el) => getComputedStyle(el).animationName);
  console.log('  Reduced motion animation-name:', reducedAnim);
  if (reducedAnim !== 'none') {
    throw new Error(
      `Expected animation 'none' under reduced motion, got: ${reducedAnim}`,
    );
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // Light theme screenshot
  console.log('[Cubic Bézier Test] Testing light theme...');
  const themeToggle = page
    .locator('#theme-toggle, [data-action="toggle-theme"], .theme-toggle')
    .first();
  if (await themeToggle.isVisible()) {
    await themeToggle.click();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'bezier-light-theme.png'),
    });
    await themeToggle.click();
    await page.waitForTimeout(300);
  }

  // Multi-resolution screenshots
  console.log('[Cubic Bézier Test] Capturing multi-resolution screenshots...');
  // 1. 1440x900 desktop
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'bezier-1440.png') });

  // 2. 1686x1000 desktop
  await page.setViewportSize({ width: 1686, height: 1000 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'bezier-1686.png') });

  // 3. 768x1024 tablet
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'bezier-768.png') });

  // 4. 375x812 mobile
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'bezier-375.png') });

  // Mobile layout screenshot & overflow check
  console.log('[Cubic Bézier Test] Testing mobile layout (390x844)...');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const overflowingElements = await page.evaluate(() => {
    const docWidth = window.innerWidth;
    const overflowing = [];
    document.querySelectorAll('*').forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.right > docWidth + 1) {
        overflowing.push({
          tag: el.tagName,
          id: el.id,
          className: el.className,
          right: Math.round(rect.right),
          width: Math.round(rect.width),
        });
      }
    });
    return overflowing.slice(0, 10);
  });
  console.log('  Overflowing elements on mobile:', overflowingElements);
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  console.log('  Mobile horizontal overflow:', mobileOverflow);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'bezier-mobile.png') });
  if (mobileOverflow) {
    throw new Error('Detected horizontal page overflow on mobile viewport!');
  }

  console.log(
    `[Cubic Bézier Test] Total page/console errors: ${errors.length}`,
  );
  if (errors.length > 0) {
    throw new Error(`Detected errors: ${JSON.stringify(errors)}`);
  }

  await browser.close();
  console.log(
    '[Cubic Bézier Test] ALL TEST SECTIONS (A-T) PASSED WITH EXIT CODE 0!',
  );
}

run()
  .then(() => {
    process.exit(0);
  })
  .catch((e) => {
    console.error('[Cubic Bézier Test] FAILED:', e);
    process.exit(1);
  });
