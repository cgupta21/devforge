import { chromium } from 'file:///C:/CG_PROJECT/DevForge/node_modules/playwright/index.mjs';
import path from 'path';

const ARTIFACT_DIR =
  'C:\\Users\\gupta\\.gemini\\antigravity\\brain\\989fe0b3-ecf2-4fb7-9ecc-d84c1ce11c69\\scratch';
const URL = 'http://localhost:4173/#flexbox-playground';

const matchAlign = (computed, expected) => {
  if (computed === expected) return true;
  if (expected === 'flex-start')
    return ['flex-start', 'flow-start', 'start'].includes(computed);
  if (expected === 'flex-end')
    return ['flex-end', 'flow-end', 'end'].includes(computed);
  return false;
};

async function setNum(page, id, val) {
  const el = page.locator(`#${id}`);
  await el.fill(String(val));
  await el.dispatchEvent('input');
}

async function run() {
  console.log('[Flexbox Test] Launching Chromium...');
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

  console.log(`[Flexbox Test] Navigating to ${URL}...`);
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('#flex-preview-container', { timeout: 10000 });

  // 1. Redundant interface elements check
  console.log(
    '[Flexbox Test] 1. Checking redundancy of generic editors and toolbar...',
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

  // 2. Initial state & item count
  console.log('[Flexbox Test] 2. Checking initial item count and styles...');
  let initialItems = await page.locator('.flex-preview-item').count();
  console.log('  Initial items count:', initialItems);
  if (initialItems !== 3) {
    throw new Error(`Expected 3 initial items, got ${initialItems}`);
  }

  // Check horizontal page overflow
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  console.log('  Horizontal page overflow:', hasOverflow);
  if (hasOverflow) {
    throw new Error('Detected horizontal page overflow on desktop viewport!');
  }

  // 3. Flex directions test (row, row-reverse, column, column-reverse)
  console.log('[Flexbox Test] 3. Testing all 4 flex directions...');
  const directions = ['row', 'row-reverse', 'column', 'column-reverse'];
  for (const dir of directions) {
    await page.locator('#select-flex-dir').selectOption(dir);
    const compDir = await page
      .locator('#flex-preview-container')
      .evaluate((el) => getComputedStyle(el).flexDirection);
    const outCss = await page.locator('.br-css-output').textContent();
    console.log(
      `  Direction "${dir}": computed="${compDir}", CSS has line: ${outCss.includes(`flex-direction: ${dir};`)}`,
    );
    if (compDir !== dir || !outCss.includes(`flex-direction: ${dir};`)) {
      throw new Error(
        `Flex direction mismatch for ${dir}: computed=${compDir}`,
      );
    }
  }

  // Verify item coordinate layout in row vs row-reverse (with nowrap to keep on same line)
  await page.locator('#select-flex-wrap').selectOption('nowrap');
  await page.locator('#select-flex-dir').selectOption('row');
  const posRow = await page.locator('.flex-preview-item').evaluateAll((els) =>
    els.map((el) => ({
      text: el.textContent,
      x: Math.round(el.getBoundingClientRect().left),
    })),
  );
  await page.locator('#select-flex-dir').selectOption('row-reverse');
  const posRowRev = await page
    .locator('.flex-preview-item')
    .evaluateAll((els) =>
      els.map((el) => ({
        text: el.textContent,
        x: Math.round(el.getBoundingClientRect().left),
      })),
    );
  console.log('  Row positions:', posRow);
  console.log('  Row-reverse positions:', posRowRev);
  if (posRow[0].x >= posRow[1].x || posRowRev[0].x <= posRowRev[1].x) {
    throw new Error(
      'Visual item ordering did not reverse as expected in row-reverse!',
    );
  }

  // Capture screenshot: horizontal layout
  await page.locator('#select-flex-dir').selectOption('row');
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'flex-a-horizontal.png'),
  });

  // 4. Vertical column layout
  console.log('[Flexbox Test] 4. Testing column layout...');
  await page.locator('#select-flex-dir').selectOption('column');
  const posCol = await page.locator('.flex-preview-item').evaluateAll((els) =>
    els.map((el) => ({
      text: el.textContent,
      y: Math.round(el.getBoundingClientRect().top),
    })),
  );
  console.log('  Column Y positions:', posCol);
  if (posCol[0].y >= posCol[1].y || posCol[1].y >= posCol[2].y) {
    throw new Error('Column layout items not arranged top-to-bottom!');
  }
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'flex-c-vertical.png'),
  });

  // 5. Justify content testing
  console.log('[Flexbox Test] 5. Testing justify-content options...');
  await page.locator('#select-flex-dir').selectOption('row');
  const jcOptions = [
    'flex-start',
    'center',
    'flex-end',
    'space-between',
    'space-around',
    'space-evenly',
  ];
  for (const jc of jcOptions) {
    await page.locator('#select-flex-jc').selectOption(jc);
    const compJc = await page
      .locator('#flex-preview-container')
      .evaluate((el) => getComputedStyle(el).justifyContent);
    const outCss = await page.locator('.br-css-output').textContent();
    console.log(
      `  justify-content "${jc}": computed="${compJc}", CSS has line: ${outCss.includes(`justify-content: ${jc};`)}`,
    );
    if (
      !matchAlign(compJc, jc) ||
      !outCss.includes(`justify-content: ${jc};`)
    ) {
      throw new Error(`justify-content mismatch for ${jc}: computed=${compJc}`);
    }
  }

  // Capture screenshot: centered layout
  await page.locator('#select-flex-jc').selectOption('center');
  await page.locator('#select-flex-ai').selectOption('center');
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'flex-d-centered.png'),
  });

  // 6. Align items testing
  console.log('[Flexbox Test] 6. Testing align-items options...');
  const aiOptions = ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'];
  for (const ai of aiOptions) {
    await page.locator('#select-flex-ai').selectOption(ai);
    const compAi = await page
      .locator('#flex-preview-container')
      .evaluate((el) => getComputedStyle(el).alignItems);
    const outCss = await page.locator('.br-css-output').textContent();
    console.log(
      `  align-items "${ai}": computed="${compAi}", CSS has line: ${outCss.includes(`align-items: ${ai};`)}`,
    );
    if (!matchAlign(compAi, ai) || !outCss.includes(`align-items: ${ai};`)) {
      throw new Error(`align-items mismatch for ${ai}: computed=${compAi}`);
    }
  }

  // 7. Align content & Flex wrap testing
  console.log('[Flexbox Test] 7. Testing flex-wrap & align-content...');
  const wrapOptions = ['nowrap', 'wrap', 'wrap-reverse'];
  for (const wr of wrapOptions) {
    await page.locator('#select-flex-wrap').selectOption(wr);
    const compWr = await page
      .locator('#flex-preview-container')
      .evaluate((el) => getComputedStyle(el).flexWrap);
    const outCss = await page.locator('.br-css-output').textContent();
    console.log(
      `  flex-wrap "${wr}": computed="${compWr}", CSS has line: ${outCss.includes(`flex-wrap: ${wr};`)}`,
    );
    if (compWr !== wr || !outCss.includes(`flex-wrap: ${wr};`)) {
      throw new Error(`flex-wrap mismatch for ${wr}: computed=${compWr}`);
    }
  }

  // Testing align-content
  await page.locator('#select-flex-wrap').selectOption('wrap');
  const acOptions = [
    'normal',
    'flex-start',
    'center',
    'flex-end',
    'space-between',
    'space-around',
    'stretch',
  ];
  for (const ac of acOptions) {
    await page.locator('#select-flex-ac').selectOption(ac);
    const compAc = await page
      .locator('#flex-preview-container')
      .evaluate((el) => getComputedStyle(el).alignContent);
    const outCss = await page.locator('.br-css-output').textContent();
    const shouldBeInCss = ac !== 'normal';
    console.log(
      `  align-content "${ac}": computed="${compAc}", in CSS: ${shouldBeInCss ? outCss.includes(`align-content: ${ac};`) : !outCss.includes('align-content:')}`,
    );
    if (!matchAlign(compAc, ac)) {
      throw new Error(`align-content mismatch for ${ac}: computed=${compAc}`);
    }
    if (shouldBeInCss && !outCss.includes(`align-content: ${ac};`)) {
      throw new Error(`align-content ${ac} missing from CSS output!`);
    }
  }

  // Add items to demonstrate wrapping into multiple lines
  await page.locator('#flex-add-item').click();
  await page.locator('#flex-add-item').click();
  await page.locator('#flex-add-item').click();
  const wrappedCount = await page.locator('.flex-preview-item').count();
  console.log('  Items after adding 3:', wrappedCount);
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'flex-f-wrapped.png'),
  });

  // 8. Row and column gaps & container height
  console.log('[Flexbox Test] 8. Testing row/column gaps & height...');
  await setNum(page, 'flex-row-gap-num', 28);
  await setNum(page, 'flex-col-gap-num', 14);
  await setNum(page, 'flex-height-num', 320);

  const compBox = await page
    .locator('#flex-preview-container')
    .evaluate((el) => ({
      rowGap: getComputedStyle(el).rowGap,
      columnGap: getComputedStyle(el).columnGap,
      minHeight: getComputedStyle(el).minHeight,
    }));
  console.log('  Computed gaps & height:', compBox);
  if (
    compBox.rowGap !== '28px' ||
    compBox.columnGap !== '14px' ||
    compBox.minHeight !== '320px'
  ) {
    throw new Error(`Gap/height mismatch: ${JSON.stringify(compBox)}`);
  }
  const outCssGap = await page.locator('.br-css-output').textContent();
  if (!outCssGap.includes('gap: 28px 14px;')) {
    throw new Error(`CSS output missing "gap: 28px 14px;": ${outCssGap}`);
  }

  // 9. Flex item configuration (grow, shrink, basis, align-self, order)
  console.log('[Flexbox Test] 9. Testing individual item properties...');
  // Select Item 1 tab
  await page.locator('button[data-flex-tab="0"]').click();
  await setNum(page, 'flex-item-grow-num', 4);
  await setNum(page, 'flex-item-shrink-num', 2);
  await page.locator('#flex-item-basis').fill('200px');
  await page.locator('#flex-item-basis').dispatchEvent('input');
  await page.locator('#select-flex-item-align-self').selectOption('flex-end');
  await setNum(page, 'flex-item-order-num', 3);

  // Check Item 1 computed styles
  const item1Computed = await page
    .locator('.flex-preview-item[data-item-index="0"]')
    .evaluate((el) => ({
      flexGrow: getComputedStyle(el).flexGrow,
      flexShrink: getComputedStyle(el).flexShrink,
      flexBasis: getComputedStyle(el).flexBasis,
      alignSelf: getComputedStyle(el).alignSelf,
      order: getComputedStyle(el).order,
    }));
  console.log('  Item 1 computed styles:', item1Computed);
  if (
    item1Computed.flexGrow !== '4' ||
    item1Computed.flexShrink !== '2' ||
    item1Computed.flexBasis !== '200px' ||
    !matchAlign(item1Computed.alignSelf, 'flex-end') ||
    item1Computed.order !== '3'
  ) {
    throw new Error(
      `Item 1 computed style mismatch: ${JSON.stringify(item1Computed)}`,
    );
  }

  const outCssItem = await page.locator('.br-css-output').textContent();
  console.log(
    '  CSS output includes item 1 overrides:',
    outCssItem.includes('flex-grow: 4;') &&
      outCssItem.includes('flex-shrink: 2;') &&
      outCssItem.includes('flex-basis: 200px;') &&
      outCssItem.includes('align-self: flex-end;') &&
      outCssItem.includes('order: 3;'),
  );
  if (
    !outCssItem.includes('flex-grow: 4;') ||
    !outCssItem.includes('flex-shrink: 2;') ||
    !outCssItem.includes('flex-basis: 200px;') ||
    !outCssItem.includes('align-self: flex-end;') ||
    !outCssItem.includes('order: 3;')
  ) {
    throw new Error(`Item 1 overrides missing from CSS output:\n${outCssItem}`);
  }
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'flex-hi-item-settings.png'),
  });

  // 10. Add and remove items
  console.log('[Flexbox Test] 10. Testing item addition and removal...');
  const countBefore = await page.locator('.flex-preview-item').count();
  await page.locator('#flex-remove-item').click();
  const countAfter = await page.locator('.flex-preview-item').count();
  console.log(`  Count before: ${countBefore}, after remove: ${countAfter}`);
  if (countAfter !== countBefore - 1) {
    throw new Error(
      `Expected item count ${countBefore - 1}, got ${countAfter}`,
    );
  }

  // 11. Output format testing (Full CSS, Container CSS Only, HTML & CSS Blueprint)
  console.log('[Flexbox Test] 11. Testing output formats...');
  // Container CSS Only
  await page.locator('#flex-output-format').selectOption('Container CSS Only');
  const cssContainerOnly = await page.locator('.br-css-output').textContent();
  if (
    !cssContainerOnly.includes('.flex-container') ||
    cssContainerOnly.includes('.flex-item-1')
  ) {
    throw new Error(`Container CSS Only output invalid:\n${cssContainerOnly}`);
  }
  console.log('  Container CSS Only verified: OK');

  // HTML & CSS Blueprint
  await page
    .locator('#flex-output-format')
    .selectOption('HTML & CSS Blueprint');
  const cssHtmlBlueprint = await page.locator('.br-css-output').textContent();
  if (
    !cssHtmlBlueprint.includes('/* HTML */') ||
    !cssHtmlBlueprint.includes('<div class="flex-container">') ||
    !cssHtmlBlueprint.includes('/* CSS */')
  ) {
    throw new Error(
      `HTML & CSS Blueprint output invalid:\n${cssHtmlBlueprint}`,
    );
  }
  console.log('  HTML & CSS Blueprint verified: OK');

  // Full CSS
  await page
    .locator('#flex-output-format')
    .selectOption('Full CSS (Container & Items)');
  const cssFull = await page.locator('.br-css-output').textContent();
  if (
    !cssFull.includes('.flex-container') ||
    !cssFull.includes('.flex-item-1')
  ) {
    throw new Error(`Full CSS output invalid:\n${cssFull}`);
  }
  console.log('  Full CSS verified: OK');

  // 12. Copy CSS & Copy HTML testing
  console.log('[Flexbox Test] 12. Testing clipboard operations...');
  const norm = (s) => s?.replace(/\r\n/g, '\n').trim();
  const copyCssBtn = page.locator('button:has-text("Copy CSS")');
  await copyCssBtn.click();
  const copiedCss = await page
    .evaluate(() => navigator.clipboard.readText())
    .catch(() => null);
  console.log(
    '  Copied CSS matches output (normalized):',
    norm(copiedCss) === norm(cssFull),
  );
  if (copiedCss && norm(copiedCss) !== norm(cssFull)) {
    throw new Error('Clipboard content does not match displayed CSS!');
  }

  const copyHtmlBtn = page.locator('button:has-text("Copy HTML")');
  await copyHtmlBtn.click();
  const copiedHtml = await page
    .evaluate(() => navigator.clipboard.readText())
    .catch(() => null);
  console.log(
    '  Copied HTML contains <div class="flex-container">:',
    copiedHtml ? copiedHtml.includes('<div class="flex-container">') : false,
  );
  if (copiedHtml && !copiedHtml.includes('<div class="flex-container">')) {
    throw new Error('Clipboard HTML does not contain flex container markup!');
  }

  // 13. Reset Defaults testing
  console.log('[Flexbox Test] 13. Testing Reset Defaults...');
  await page.locator('button:has-text("Reset Defaults")').click();
  const resetCount = await page.locator('.flex-preview-item').count();
  const resetDir = await page
    .locator('#flex-preview-container')
    .evaluate((el) => getComputedStyle(el).flexDirection);
  const resetCss = await page.locator('.br-css-output').textContent();
  console.log(`  Reset item count: ${resetCount}, direction: ${resetDir}`);
  if (resetCount !== 3 || resetDir !== 'row') {
    throw new Error(`Reset failed: count=${resetCount}, dir=${resetDir}`);
  }

  // 14. Theme switching test (Dark / Light)
  console.log('[Flexbox Test] 14. Testing theme switching...');
  const themeToggle = page
    .locator('#theme-toggle, [data-action="toggle-theme"], .theme-toggle')
    .first();
  if (await themeToggle.isVisible()) {
    await themeToggle.click();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'flex-light-theme.png'),
    });
    // Switch back
    await themeToggle.click();
    await page.waitForTimeout(300);
  }

  // 15. Mobile layout verification
  console.log('[Flexbox Test] 15. Testing mobile viewport (390x844)...');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  console.log('  Mobile horizontal overflow:', mobileOverflow);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'flex-mobile.png') });
  if (mobileOverflow) {
    throw new Error('Detected horizontal page overflow on mobile viewport!');
  }

  // Final check: zero errors
  console.log(`[Flexbox Test] Error count: ${errors.length}`);
  if (errors.length > 0) {
    throw new Error(
      `Page or console errors detected: ${JSON.stringify(errors)}`,
    );
  }

  await browser.close();
  console.log(
    '[Flexbox Test] ALL 15 VERIFICATION SECTIONS PASSED WITH EXIT CODE 0!',
  );
}

run()
  .then(() => {
    process.exit(0);
  })
  .catch((e) => {
    console.error('[Flexbox Test] FAILED:', e);
    process.exit(1);
  });
