import { chromium } from 'file:///C:/CG_PROJECT/DevForge/node_modules/playwright/index.mjs';
import path from 'path';

const ARTIFACT_DIR =
  'C:\\Users\\gupta\\.gemini\\antigravity\\brain\\989fe0b3-ecf2-4fb7-9ecc-d84c1ce11c69\\scratch';
const URL = 'http://localhost:4173/#css-grid';

async function setNum(page, id, val) {
  const el = page.locator(`#${id}`);
  await el.fill(String(val));
  await el.dispatchEvent('input');
}

async function setSlider(page, id, val) {
  const el = page.locator(`#${id}`);
  await el.fill(String(val));
  await el.dispatchEvent('input');
}

async function run() {
  console.log('[CSS Grid Test] Launching Chromium...');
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

  console.log(`[CSS Grid Test] Navigating to ${URL}...`);
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('#grid-preview-container', { timeout: 10000 });

  // Check redundancy of generic editors and toolbar
  console.log(
    '[CSS Grid Test] Checking that generic editors and toolbar are hidden...',
  );
  const editorsVisible = await page
    .locator('#editors-area')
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

  // A. Default Grid Configuration
  console.log('[CSS Grid Test] A. Verifying default grid configuration...');
  let cssText = await page.locator('.br-css-output').textContent();
  console.log('  Default CSS:\n', cssText.trim());
  if (!cssText.includes('grid-template-columns: repeat(3, 1fr);')) {
    throw new Error(`Expected 3 columns in default CSS, got: ${cssText}`);
  }
  if (!cssText.includes('grid-template-rows: repeat(2, 1fr);')) {
    throw new Error(`Expected 2 rows in default CSS, got: ${cssText}`);
  }
  if (!cssText.includes('gap: 16px;')) {
    throw new Error(`Expected 16px gap in default CSS, got: ${cssText}`);
  }
  let itemCount = await page.locator('.grid-preview-item').count();
  console.log('  Initial item count:', itemCount);
  if (itemCount !== 6) {
    throw new Error(`Expected 6 initial items, got: ${itemCount}`);
  }
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'grid-default.png') });

  // B. Four columns, three rows, twelve visible cells
  console.log(
    '[CSS Grid Test] B. Testing four columns, three rows, twelve visible cells...',
  );
  await setNum(page, 'grid-cols-num', 4);
  await setNum(page, 'grid-rows-num', 3);
  // Add 6 more items to make 12 items
  for (let i = 0; i < 6; i++) {
    await page.locator('#grid-add-item').click();
  }
  itemCount = await page.locator('.grid-preview-item').count();
  cssText = await page.locator('.br-css-output').textContent();
  console.log('  4x3 Item count:', itemCount);
  if (itemCount !== 12) {
    throw new Error(`Expected 12 items for 4x3 grid, got: ${itemCount}`);
  }
  if (!cssText.includes('grid-template-columns: repeat(4, 1fr);')) {
    throw new Error(`Expected repeat(4, 1fr), got: ${cssText}`);
  }
  if (!cssText.includes('grid-template-rows: repeat(3, 1fr);')) {
    throw new Error(`Expected repeat(3, 1fr), got: ${cssText}`);
  }
  // Verify computed browser grid columns
  const computedCols = await page
    .locator('#grid-preview-container')
    .evaluate((el) => getComputedStyle(el).gridTemplateColumns);
  console.log('  Computed gridTemplateColumns:', computedCols);
  const colTracks = computedCols.split(' ');
  if (colTracks.length !== 4) {
    throw new Error(
      `Expected 4 computed column tracks, got ${colTracks.length}: ${computedCols}`,
    );
  }
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'grid-4x3-12cells.png'),
  });

  // C. Two columns, four rows, eight visible cells
  console.log(
    '[CSS Grid Test] C. Testing two columns, four rows, eight visible cells...',
  );
  await setNum(page, 'grid-cols-num', 2);
  await setNum(page, 'grid-rows-num', 4);
  // Remove 4 items from 12 down to 8
  for (let i = 0; i < 4; i++) {
    await page.locator('#grid-remove-item').click();
  }
  itemCount = await page.locator('.grid-preview-item').count();
  cssText = await page.locator('.br-css-output').textContent();
  console.log('  2x4 Item count:', itemCount);
  if (itemCount !== 8) {
    throw new Error(`Expected 8 items for 2x4 grid, got: ${itemCount}`);
  }
  if (!cssText.includes('grid-template-columns: repeat(2, 1fr);')) {
    throw new Error(`Expected repeat(2, 1fr), got: ${cssText}`);
  }
  if (!cssText.includes('grid-template-rows: repeat(4, 1fr);')) {
    throw new Error(`Expected repeat(4, 1fr), got: ${cssText}`);
  }

  // D. One-column grid
  console.log('[CSS Grid Test] D. Testing one-column grid...');
  await setNum(page, 'grid-cols-num', 1);
  cssText = await page.locator('.br-css-output').textContent();
  if (!cssText.includes('grid-template-columns: repeat(1, 1fr);')) {
    throw new Error(`Expected repeat(1, 1fr), got: ${cssText}`);
  }
  const oneColComputed = await page
    .locator('#grid-preview-container')
    .evaluate((el) => getComputedStyle(el).gridTemplateColumns);
  console.log('  One col computed:', oneColComputed);
  if (oneColComputed.split(' ').length !== 1) {
    throw new Error(`Expected 1 column track, got: ${oneColComputed}`);
  }

  // E. Independent row and column gaps
  console.log('[CSS Grid Test] E. Testing independent row and column gaps...');
  await setNum(page, 'grid-cols-num', 3);
  await setNum(page, 'grid-row-gap-num', 24);
  await setNum(page, 'grid-col-gap-num', 12);
  cssText = await page.locator('.br-css-output').textContent();
  console.log('  Gaps in CSS:', cssText.split('\n')[4]);
  if (!cssText.includes('gap: 24px 12px;')) {
    throw new Error(`Expected gap: 24px 12px;, got: ${cssText}`);
  }
  const computedGaps = await page
    .locator('#grid-preview-container')
    .evaluate((el) => {
      const s = getComputedStyle(el);
      return { rowGap: s.rowGap, columnGap: s.columnGap };
    });
  console.log('  Computed gaps:', computedGaps);
  if (computedGaps.rowGap !== '24px' || computedGaps.columnGap !== '12px') {
    throw new Error(`Computed gaps mismatch: ${JSON.stringify(computedGaps)}`);
  }
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'grid-independent-gaps.png'),
  });

  // F. Fractional track sizing
  console.log('[CSS Grid Test] F. Testing fractional track sizing...');
  await page.locator('#select-grid-col-track-type').selectOption('1fr');
  cssText = await page.locator('.br-css-output').textContent();
  if (!cssText.includes('repeat(3, 1fr)')) {
    throw new Error(`Expected repeat(3, 1fr), got: ${cssText}`);
  }

  // G. Pixel-based and supported custom track sizing
  console.log(
    '[CSS Grid Test] G. Testing pixel-based and custom track sizing...',
  );
  await page.locator('#select-grid-col-track-type').selectOption('120px');
  cssText = await page.locator('.br-css-output').textContent();
  if (!cssText.includes('repeat(3, 120px)')) {
    throw new Error(`Expected repeat(3, 120px), got: ${cssText}`);
  }

  // Custom definition
  await page.locator('#select-grid-col-track-type').selectOption('custom');
  const customInput = page.locator('#grid-custom-cols');
  await customInput.fill('150px 1fr 2fr');
  await customInput.dispatchEvent('input');
  cssText = await page.locator('.br-css-output').textContent();
  console.log('  Custom col track CSS:', cssText.split('\n')[2]);
  if (!cssText.includes('grid-template-columns: 150px 1fr 2fr;')) {
    throw new Error(`Expected 150px 1fr 2fr, got: ${cssText}`);
  }
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'grid-custom-tracks.png'),
  });

  // H. Container alignment settings
  console.log('[CSS Grid Test] H. Testing container alignment settings...');
  await page.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => (d.open = true));
  });
  await page.locator('#select-grid-justify-items').selectOption('center');
  await page.locator('#select-grid-align-items').selectOption('start');
  await page
    .locator('#select-grid-justify-content')
    .selectOption('space-between');
  await page.locator('#select-grid-align-content').selectOption('space-around');
  await page.locator('#select-grid-auto-flow').selectOption('column');
  cssText = await page.locator('.br-css-output').textContent();
  if (!cssText.includes('justify-items: center;'))
    throw new Error('Missing justify-items: center');
  if (!cssText.includes('align-items: start;'))
    throw new Error('Missing align-items: start');
  if (!cssText.includes('justify-content: space-between;'))
    throw new Error('Missing justify-content: space-between');
  if (!cssText.includes('align-content: space-around;'))
    throw new Error('Missing align-content: space-around');
  if (!cssText.includes('grid-auto-flow: column;'))
    throw new Error('Missing grid-auto-flow: column');

  // I. Item alignment settings (align-self & justify-self)
  console.log('[CSS Grid Test] I. Testing item alignment settings...');
  await page.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => (d.open = true));
  });
  await page.locator('button[data-grid-tab="0"]').click();
  await page.locator('#select-grid-item-align-self').selectOption('end');
  await page.evaluate(() => {
    const el = document.querySelector('#select-grid-item-justify-self');
    if (el) {
      el.closest('details') && (el.closest('details').open = true);
    }
  });
  await page.locator('#select-grid-item-justify-self').selectOption('center');
  cssText = await page.locator('.br-css-output').textContent();
  if (!cssText.includes('align-self: end;'))
    throw new Error('Missing item align-self: end');
  if (!cssText.includes('justify-self: center;'))
    throw new Error('Missing item justify-self: center');

  // J. Add and remove items
  console.log('[CSS Grid Test] J. Testing add and remove items...');
  const countBefore = await page.locator('.grid-preview-item').count();
  await page.locator('#grid-add-item').click();
  const countAfterAdd = await page.locator('.grid-preview-item').count();
  if (countAfterAdd !== countBefore + 1) throw new Error('Add item failed');
  await page.locator('#grid-remove-item').click();
  const countAfterRemove = await page.locator('.grid-preview-item').count();
  if (countAfterRemove !== countBefore) throw new Error('Remove item failed');

  // K. Explicit item positioning (Column Start & Row Start)
  console.log('[CSS Grid Test] K. Testing explicit item positioning...');
  await page.locator('button[data-grid-tab="0"]').click();
  await setNum(page, 'grid-item-col-start-num', 2);
  await setNum(page, 'grid-item-row-start-num', 2);
  cssText = await page.locator('.br-css-output').textContent();
  if (!cssText.includes('grid-column: 2 / span 1;')) {
    throw new Error(`Expected grid-column: 2 / span 1;, got: ${cssText}`);
  }
  if (!cssText.includes('grid-row: 2 / span 1;')) {
    throw new Error(`Expected grid-row: 2 / span 1;, got: ${cssText}`);
  }

  // L. Item spanning multiple columns
  console.log('[CSS Grid Test] L. Testing item spanning multiple columns...');
  await setNum(page, 'grid-item-col-start-num', 1);
  await setNum(page, 'grid-item-col-span-num', 3);
  cssText = await page.locator('.br-css-output').textContent();
  if (!cssText.includes('grid-column: 1 / span 3;')) {
    throw new Error(`Expected grid-column: 1 / span 3;, got: ${cssText}`);
  }
  const item1Col = await page
    .locator('.grid-preview-item[data-item-index="0"]')
    .evaluate((el) => getComputedStyle(el).gridColumn);
  console.log('  Item 1 computed gridColumn:', item1Col);
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'grid-col-spanning.png'),
  });

  // M. Item spanning multiple rows
  console.log('[CSS Grid Test] M. Testing item spanning multiple rows...');
  await setNum(page, 'grid-item-row-span-num', 2);
  cssText = await page.locator('.br-css-output').textContent();
  if (!cssText.includes('grid-row: 2 / span 2;')) {
    throw new Error(`Expected grid-row: 2 / span 2;, got: ${cssText}`);
  }

  // N. Combined row and column spans
  console.log('[CSS Grid Test] N. Testing combined row and column spans...');
  const item1Badge = await page
    .locator('.grid-preview-item[data-item-index="0"]')
    .textContent();
  console.log('  Item 1 badge text:', item1Badge);
  if (!item1Badge.includes('[3c × 2r]')) {
    throw new Error(`Expected badge [3c × 2r], got: ${item1Badge}`);
  }

  // O. Slider and numeric input synchronization
  console.log(
    '[CSS Grid Test] O. Testing slider and numeric input synchronization...',
  );
  await setSlider(page, 'grid-cols-slider', 5);
  let numVal = await page.locator('#grid-cols-num').inputValue();
  console.log('  Slider set to 5 -> Number input has:', numVal);
  if (numVal !== '5') throw new Error(`Expected number input 5, got ${numVal}`);

  // P. Invalid track sizes and placement values validation
  console.log(
    '[CSS Grid Test] P. Testing bounds clamping on numeric inputs...',
  );
  await setNum(page, 'grid-cols-num', 100);
  numVal = await page.locator('#grid-cols-num').inputValue();
  console.log('  Clamped cols above 12:', numVal);
  if (numVal !== '12') throw new Error(`Expected clamped 12, got ${numVal}`);

  await setNum(page, 'grid-cols-num', -5);
  numVal = await page.locator('#grid-cols-num').inputValue();
  console.log('  Clamped cols below 1:', numVal);
  if (numVal !== '1') throw new Error(`Expected clamped 1, got ${numVal}`);

  // Q. All supported output formats
  console.log('[CSS Grid Test] Q. Testing all supported output formats...');
  await page.locator('#grid-output-format').selectOption('Container CSS Only');
  let containerCss = await page.locator('.br-css-output').textContent();
  console.log('  Container CSS only:\n', containerCss.trim());
  if (containerCss.includes('.grid-item-1')) {
    throw new Error('Container CSS Only should not include item blocks!');
  }
  if (!containerCss.includes('.grid-container {')) {
    throw new Error('Container CSS Only missing .grid-container');
  }

  await page
    .locator('#grid-output-format')
    .selectOption('HTML and CSS Blueprint');
  let blueprint = await page.locator('.br-css-output').textContent();
  console.log('  Blueprint preview snippet:\n', blueprint.slice(0, 150));
  if (
    !blueprint.includes('<!-- HTML -->') ||
    !blueprint.includes('<div class="grid-container">')
  ) {
    throw new Error('Blueprint missing HTML structure');
  }

  await page
    .locator('#grid-output-format')
    .selectOption('Complete CSS with Item Placement');
  let fullCss = await page.locator('.br-css-output').textContent();
  if (
    !fullCss.includes('.grid-container') ||
    !fullCss.includes('.grid-item-1')
  ) {
    throw new Error('Complete CSS missing container or items');
  }

  // R. Copy CSS and Copy HTML
  console.log('[CSS Grid Test] R. Testing clipboard copy actions...');
  await page.locator('#grid-copy-css').click();
  await page.waitForTimeout(100);
  let clipText = await page.evaluate(() => navigator.clipboard.readText());
  const norm = (s) => s.replace(/\r\n/g, '\n').trim();
  console.log(
    '  Clip text length:',
    clipText.length,
    'Full CSS length:',
    fullCss.length,
  );
  if (norm(clipText) !== norm(fullCss)) {
    throw new Error(
      `Copied CSS text does not match output panel text. Clip:\n${norm(clipText)}\nFull:\n${norm(fullCss)}`,
    );
  }
  console.log('  Copied CSS verified matching.');

  await page.locator('#grid-copy-html').click();
  await page.waitForTimeout(100);
  clipText = await page.evaluate(() => navigator.clipboard.readText());
  if (!clipText.includes('<div class="grid-container">')) {
    throw new Error('Copied HTML text does not contain grid container markup');
  }
  console.log('  Copied HTML verified matching.');

  // S. Reset Defaults
  console.log('[CSS Grid Test] S. Testing Reset Defaults...');
  await page.locator('#grid-reset-defaults').click();
  await page.waitForTimeout(150);
  cssText = await page.locator('.br-css-output').textContent();
  itemCount = await page.locator('.grid-preview-item').count();
  console.log('  After reset item count:', itemCount);
  if (itemCount !== 6)
    throw new Error(`Expected 6 items after reset, got: ${itemCount}`);
  if (!cssText.includes('grid-template-columns: repeat(3, 1fr);')) {
    throw new Error(`Expected repeat(3, 1fr) after reset, got: ${cssText}`);
  }
  if (!cssText.includes('grid-template-rows: repeat(2, 1fr);')) {
    throw new Error(`Expected repeat(2, 1fr) after reset, got: ${cssText}`);
  }
  if (!cssText.includes('gap: 16px;')) {
    throw new Error(`Expected 16px gap after reset, got: ${cssText}`);
  }

  // T. Navigation away and return
  console.log('[CSS Grid Test] T. Testing navigation away and return...');
  await page.goto('http://localhost:4173/#flexbox-playground', {
    waitUntil: 'networkidle',
  });
  await page.waitForSelector('.flex-preview-box', { timeout: 10000 });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('#grid-preview-container', { timeout: 10000 });
  const returnedCss = await page.locator('.br-css-output').textContent();
  console.log('  Returned CSS snippet:\n', returnedCss.slice(0, 100));
  if (!returnedCss.includes('grid-template-columns: repeat(3, 1fr);')) {
    throw new Error(
      'Workspace did not re-initialize properly after returning!',
    );
  }

  // U. Dark and light themes

  // ==========================================
  // SECTION W: Testing 11x3 Auto-fill Grid (33 cells & items)
  // ==========================================
  console.log(
    '[CSS Grid Test] W. Testing 11 columns, 3 rows Auto-fill Grid (33 items)...',
  );
  await page.locator('#grid-mode-autofill').click();
  await setNum(page, 'grid-cols-num', 11);
  await setNum(page, 'grid-rows-num', 3);
  await setSlider(page, 'grid-row-gap-slider', 64);
  await setSlider(page, 'grid-col-gap-slider', 37);

  itemCount = await page.locator('.grid-preview-item').count();
  cssText = await page.locator('.br-css-output').textContent();
  const metaText = await page.locator('#grid-meta-bar').textContent();
  console.log('  11x3 Item count:', itemCount, 'Meta text:', metaText);

  if (itemCount !== 33) {
    throw new Error(
      `Expected 33 items for 11x3 auto-fill grid, got: ${itemCount}`,
    );
  }
  if (!cssText.includes('grid-template-columns: repeat(11, 1fr);')) {
    throw new Error('Expected 11 columns repeat in CSS');
  }
  if (!cssText.includes('gap: 64px 37px;')) {
    throw new Error(`Expected gap: 64px 37px;, got: ${cssText}`);
  }
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'grid-11x3-autofill.png'),
  });
  console.log('  Captured grid-11x3-autofill.png');

  // ==========================================
  // SECTION X: Testing Custom Placement Mode & Empty Track Guides
  // ==========================================
  console.log(
    '[CSS Grid Test] X. Testing Custom Placement mode & subtle dashed empty cell guides...',
  );
  await page.locator('#grid-mode-custom').click();
  const guideCount = await page.locator('.grid-cell-guide').count();
  console.log('  Rendered empty cell guide count:', guideCount);
  if (guideCount !== 33) {
    throw new Error(
      `Expected 33 empty cell guides for 11x3 grid, got: ${guideCount}`,
    );
  }

  // Ensure guides do NOT leak into generated CSS or HTML
  cssText = await page.locator('.br-css-output').textContent();
  if (cssText.includes('grid-cell-guide')) {
    throw new Error('grid-cell-guide must not appear in exported CSS');
  }
  await page.locator('#grid-copy-html').click();
  const copiedHtml = await page.evaluate(() => navigator.clipboard.readText());
  if (copiedHtml.includes('grid-cell-guide')) {
    throw new Error('grid-cell-guide must not appear in exported HTML');
  }
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'grid-custom-placement.png'),
  });
  console.log('  Captured grid-custom-placement.png');

  // ==========================================
  // SECTION Y: Button & Tab Styling Verification
  // ==========================================
  console.log('[CSS Grid Test] Y. Testing DevForge button and tab styles...');
  const addBtnClasses = await page
    .locator('#grid-add-item')
    .getAttribute('class');
  const removeBtnClasses = await page
    .locator('#grid-remove-item')
    .getAttribute('class');
  const activeTabClasses = await page
    .locator('button[data-grid-tab="0"]')
    .getAttribute('class');
  console.log('  Add Item classes:', addBtnClasses);
  console.log('  Remove Item classes:', removeBtnClasses);
  console.log('  Active Tab classes:', activeTabClasses);

  if (
    !addBtnClasses.includes('btn') ||
    !addBtnClasses.includes('btn-primary')
  ) {
    throw new Error('Add Item button missing .btn .btn-primary class');
  }
  if (!removeBtnClasses.includes('btn')) {
    throw new Error('Remove Item button missing .btn class');
  }
  if (
    !activeTabClasses.includes('btn') ||
    !activeTabClasses.includes('btn-primary')
  ) {
    throw new Error('Active item tab missing .btn .btn-primary class');
  }

  // ==========================================
  // SECTION Z: Collapsible Details Grouping Verification
  // ==========================================
  console.log('[CSS Grid Test] Z. Testing collapsible details sections...');
  const detailsCount = await page
    .locator('details.visual-control-group')
    .count();
  console.log('  Collapsible details groups count:', detailsCount);
  if (detailsCount < 2) {
    throw new Error(
      `Expected at least 2 collapsible details groups, got: ${detailsCount}`,
    );
  }
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'grid-item-controls.png'),
  });
  console.log('  Captured grid-item-controls.png');

  console.log('[CSS Grid Test] U. Testing theme switching...');
  const themeToggle = page
    .locator('#theme-toggle, [data-action="toggle-theme"], .theme-toggle')
    .first();
  if (await themeToggle.isVisible()) {
    await themeToggle.click();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'grid-light-theme.png'),
    });
    console.log('  Light theme screenshot captured.');
    await themeToggle.click();
    await page.waitForTimeout(300);
  }

  // Multi-resolution screenshots
  console.log('[CSS Grid Test] Capturing multi-resolution screenshots...');
  // 1. 1440x900 desktop
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'grid-1440.png') });

  // 2. 1686x1000 desktop
  await page.setViewportSize({ width: 1686, height: 1000 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'grid-1686.png') });

  // 3. 768x1024 tablet
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'grid-768.png') });

  // 4. 375x812 mobile
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'grid-375.png') });

  // V. Mobile layout (390x844) & overflow check
  console.log('[CSS Grid Test] V. Testing mobile layout (390x844)...');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  console.log('  Mobile horizontal overflow:', mobileOverflow);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'grid-mobile.png') });
  if (mobileOverflow) {
    throw new Error('Detected horizontal page overflow on mobile viewport!');
  }

  console.log(`[CSS Grid Test] Total page/console errors: ${errors.length}`);
  if (errors.length > 0) {
    throw new Error(`Detected errors: ${JSON.stringify(errors)}`);
  }

  await browser.close();
  console.log(
    '[CSS Grid Test] ALL 22 TEST CASES (A-V) PASSED WITH EXIT CODE 0!',
  );
}

run()
  .then(() => {
    process.exit(0);
  })
  .catch((e) => {
    console.error('[CSS Grid Test] FAILED:', e);
    process.exit(1);
  });
