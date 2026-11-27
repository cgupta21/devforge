/**
 * DevForge Interactive Visual Tool Workspace Component
 * Dynamically mounts responsive interactive control panels and live visual previews
 * for Phase 6 CSS, Design, Color, SVG, and Accessibility utilities.
 */

import {
  createSliderControl,
  createColorControl,
  createSelectControl,
} from '../controls/visual-controls.js';
import {
  parseColor,
  formatColorOutputs,
} from '../../tools/color/color-converter.js';
import {
  buildGradientCss,
  GRADIENT_PRESETS,
} from '../../tools/css/css-gradient.js';
import {
  buildBoxShadowCss,
  SHADOW_PRESETS,
} from '../../tools/css/box-shadow.js';
import { buildBorderRadiusCss } from '../../tools/css/border-radius.js';
import {
  buildFlexboxCss,
  DEFAULT_FLEX_CONFIG,
} from '../../tools/css/flexbox-playground.js';
import { buildGridCss, DEFAULT_GRID_CONFIG } from '../../tools/css/css-grid.js';
import {
  formatCubicBezier,
  generateBezierSvgPath,
  EASING_PRESETS,
} from '../../tools/css/cubic-bezier.js';
import {
  buildTransformCss,
  DEFAULT_TRANSFORM_CONFIG,
} from '../../tools/css/css-transform.js';
import {
  buildFilterCss,
  DEFAULT_FILTER_CONFIG,
} from '../../tools/css/css-filter.js';
import { generatePalette } from '../../tools/color/color-palette.js';
import { calculateContrast } from '../../tools/accessibility/contrast-checker.js';
import {
  convertToPx,
  convertPxToAll,
} from '../../tools/css/css-unit-converter.js';
import { optimizeSvg } from '../../tools/svg/svg-optimizer.js';
import { sanitizeSvgMarkup } from '../../tools/svg/svg-preview.js';
import {
  buildAnimationCss,
  ANIMATION_PRESETS,
} from '../../tools/css/css-animation.js';

export function isVisualTool(toolId) {
  return [
    'color-converter',
    'css-gradient',
    'box-shadow',
    'border-radius',
    'flexbox-playground',
    'css-grid',
    'cubic-bezier',
    'css-transform',
    'css-filter',
    'color-palette',
    'contrast-checker',
    'css-unit-converter',
    'svg-optimizer',
    'svg-preview',
    'css-animation',
  ].includes(toolId);
}

/**
 * Mounts interactive visual generator interface into container.
 * @param {HTMLElement} container - Interactive container element
 * @param {Object} tool - Tool descriptor
 * @param {HTMLTextAreaElement} inputEl - Primary input textarea
 * @param {HTMLTextAreaElement} outputEl - Primary output textarea
 * @param {Function} updateStatsFn - Gutter/stats updater
 */
export function mountVisualTool(
  container,
  tool,
  inputEl,
  outputEl,
  updateStatsFn,
) {
  container.innerHTML = '';
  container.style.display = 'block';

  const wrapper = document.createElement('div');
  wrapper.className = 'visual-tool-workspace';

  const controlsCol = document.createElement('div');
  controlsCol.className = 'visual-controls-col';

  const previewCol = document.createElement('div');
  previewCol.className = 'visual-preview-col';

  wrapper.append(controlsCol, previewCol);
  container.appendChild(wrapper);

  const syncOutput = (cssText, jsonConfig = null) => {
    outputEl.value = cssText;
    if (jsonConfig !== null) {
      inputEl.value =
        typeof jsonConfig === 'string'
          ? jsonConfig
          : JSON.stringify(jsonConfig, null, 2);
    }
    inputEl.dispatchEvent(new Event('input'));
    outputEl.dispatchEvent(new Event('input'));
    if (updateStatsFn) updateStatsFn();
  };

  // 1. Color Converter
  if (tool.id === 'color-converter') {
    let currentColor = '#174A35';

    const previewBox = document.createElement('div');
    previewBox.className = 'color-preview-box';
    previewBox.style.cssText = `width:100%;height:140px;border-radius:8px;border:1px solid var(--line);background:${currentColor};transition:background 0.2s;display:flex;align-items:center;justify-content:center;color:#FFF;font-weight:700;font-size:18px;text-shadow:0 1px 3px rgba(0,0,0,0.8);`;
    previewBox.textContent = currentColor;
    previewCol.appendChild(previewBox);

    const updateColor = (hex) => {
      currentColor = hex;
      previewBox.style.background = hex;
      previewBox.textContent = hex;
      try {
        const parsed = parseColor(hex);
        const formatted = formatColorOutputs(parsed);
        syncOutput(
          JSON.stringify(
            {
              HEX: formatted.hex,
              HEXA: formatted.hexWithAlpha,
              RGB: formatted.rgb,
              RGBA: formatted.rgba,
              HSL: formatted.hsl,
              HSLA: formatted.hsla,
            },
            null,
            2,
          ),
          hex,
        );
      } catch {
        // ignore incomplete inputs
      }
    };

    controlsCol.appendChild(
      createColorControl({
        id: 'picker',
        label: 'Base Color',
        value: currentColor,
        onChange: updateColor,
      }),
    );
    updateColor(currentColor);
  }

  // 2. CSS Gradient Generator
  else if (tool.id === 'css-gradient') {
    let config = { ...GRADIENT_PRESETS[0] };

    const previewBox = document.createElement('div');
    previewBox.className = 'gradient-preview-box';
    previewBox.style.cssText = `width:100%;height:220px;border-radius:8px;border:1px solid var(--line);`;
    previewCol.appendChild(previewBox);

    const updateGradient = () => {
      const css = buildGradientCss(config);
      previewBox.style.backgroundImage = css;
      syncOutput(`background-image: ${css};`, config);
    };

    controlsCol.appendChild(
      createSelectControl({
        id: 'preset',
        label: 'Preset',
        options: GRADIENT_PRESETS.map((p) => ({
          value: p.name,
          label: p.name,
        })),
        value: config.name,
        onChange: (name) => {
          const match = GRADIENT_PRESETS.find((p) => p.name === name);
          if (match) {
            config = JSON.parse(JSON.stringify(match));
            updateGradient();
          }
        },
      }),
    );

    controlsCol.appendChild(
      createSliderControl({
        id: 'angle',
        label: 'Angle',
        min: 0,
        max: 360,
        value: config.angle || 90,
        unit: 'deg',
        onChange: (v) => {
          config.angle = v;
          updateGradient();
        },
      }),
    );
    updateGradient();
  }

  // 3. CSS Box Shadow Generator
  else if (tool.id === 'box-shadow') {
    let layer = {
      x: 0,
      y: 8,
      blur: 24,
      spread: 0,
      color: 'rgba(0, 0, 0, 0.5)',
      inset: false,
    };

    const previewBox = document.createElement('div');
    previewBox.className = 'shadow-preview-element';
    previewBox.style.cssText = `width:180px;height:120px;margin:30px auto;border-radius:8px;background:var(--panel-alt);border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px;color:var(--text);`;
    previewBox.textContent = 'Preview Element';
    previewCol.appendChild(previewBox);

    const updateShadow = () => {
      const cssVal = buildBoxShadowCss([layer]);
      previewBox.style.boxShadow = cssVal;
      syncOutput(`box-shadow: ${cssVal};`, [layer]);
    };

    controlsCol.appendChild(
      createSliderControl({
        id: 'x',
        label: 'X Offset',
        min: -50,
        max: 50,
        value: layer.x,
        unit: 'px',
        onChange: (v) => {
          layer.x = v;
          updateShadow();
        },
      }),
    );
    controlsCol.appendChild(
      createSliderControl({
        id: 'y',
        label: 'Y Offset',
        min: -50,
        max: 50,
        value: layer.y,
        unit: 'px',
        onChange: (v) => {
          layer.y = v;
          updateShadow();
        },
      }),
    );
    controlsCol.appendChild(
      createSliderControl({
        id: 'blur',
        label: 'Blur Radius',
        min: 0,
        max: 100,
        value: layer.blur,
        unit: 'px',
        onChange: (v) => {
          layer.blur = v;
          updateShadow();
        },
      }),
    );
    controlsCol.appendChild(
      createSliderControl({
        id: 'spread',
        label: 'Spread Radius',
        min: -30,
        max: 30,
        value: layer.spread,
        unit: 'px',
        onChange: (v) => {
          layer.spread = v;
          updateShadow();
        },
      }),
    );
    updateShadow();
  }

  // 4. Border Radius Generator
  else if (tool.id === 'border-radius') {
    let config = { tl: 16, tr: 8, br: 24, bl: 4, unit: 'px' };

    const previewBox = document.createElement('div');
    previewBox.style.cssText = `width:200px;height:140px;margin:20px auto;background:var(--accent);opacity:0.85;border:2px solid var(--crimson);display:flex;align-items:center;justify-content:center;color:#FFF;font-weight:700;font-size:13px;`;
    previewBox.textContent = 'devforge-radius';
    previewCol.appendChild(previewBox);

    const updateRadius = () => {
      const cssVal = buildBorderRadiusCss(config);
      previewBox.style.borderRadius = cssVal;
      syncOutput(`border-radius: ${cssVal};`, config);
    };

    controlsCol.appendChild(
      createSliderControl({
        id: 'tl',
        label: 'Top Left',
        min: 0,
        max: 100,
        value: config.tl,
        unit: 'px',
        onChange: (v) => {
          config.tl = v;
          updateRadius();
        },
      }),
    );
    controlsCol.appendChild(
      createSliderControl({
        id: 'tr',
        label: 'Top Right',
        min: 0,
        max: 100,
        value: config.tr,
        unit: 'px',
        onChange: (v) => {
          config.tr = v;
          updateRadius();
        },
      }),
    );
    controlsCol.appendChild(
      createSliderControl({
        id: 'br',
        label: 'Bottom Right',
        min: 0,
        max: 100,
        value: config.br,
        unit: 'px',
        onChange: (v) => {
          config.br = v;
          updateRadius();
        },
      }),
    );
    controlsCol.appendChild(
      createSliderControl({
        id: 'bl',
        label: 'Bottom Left',
        min: 0,
        max: 100,
        value: config.bl,
        unit: 'px',
        onChange: (v) => {
          config.bl = v;
          updateRadius();
        },
      }),
    );
    updateRadius();
  }

  // 5. Flexbox Playground
  else if (tool.id === 'flexbox-playground') {
    let config = JSON.parse(JSON.stringify(DEFAULT_FLEX_CONFIG));

    const previewContainer = document.createElement('div');
    previewContainer.className = 'flex-preview-box';
    previewContainer.style.cssText = `min-height:220px;padding:16px;background:var(--panel-alt);border:1px solid var(--line);border-radius:8px;display:flex;`;
    previewCol.appendChild(previewContainer);

    const renderItems = () => {
      previewContainer.innerHTML = '';
      config.items.forEach((it, i) => {
        const div = document.createElement('div');
        div.style.cssText = `background:var(--crimson);color:#FFF;padding:12px 16px;border-radius:6px;font-weight:700;display:flex;align-items:center;justify-content:center;`;
        div.style.flexGrow = it.flexGrow;
        div.style.flexShrink = it.flexShrink;
        div.style.flexBasis = it.flexBasis;
        div.textContent = `Item ${i + 1}`;
        previewContainer.appendChild(div);
      });
    };

    const updateFlex = () => {
      previewContainer.style.flexDirection = config.container.flexDirection;
      previewContainer.style.flexWrap = config.container.flexWrap;
      previewContainer.style.justifyContent = config.container.justifyContent;
      previewContainer.style.alignItems = config.container.alignItems;
      previewContainer.style.gap = config.container.gap;
      renderItems();
      const { fullCss } = buildFlexboxCss(config);
      syncOutput(fullCss, config);
    };

    controlsCol.appendChild(
      createSelectControl({
        id: 'dir',
        label: 'flex-direction',
        options: [
          { value: 'row', label: 'row' },
          { value: 'column', label: 'column' },
          { value: 'row-reverse', label: 'row-reverse' },
          { value: 'column-reverse', label: 'column-reverse' },
        ],
        value: config.container.flexDirection,
        onChange: (v) => {
          config.container.flexDirection = v;
          updateFlex();
        },
      }),
    );
    controlsCol.appendChild(
      createSelectControl({
        id: 'jc',
        label: 'justify-content',
        options: [
          { value: 'flex-start', label: 'flex-start' },
          { value: 'center', label: 'center' },
          { value: 'flex-end', label: 'flex-end' },
          { value: 'space-between', label: 'space-between' },
          { value: 'space-around', label: 'space-around' },
          { value: 'space-evenly', label: 'space-evenly' },
        ],
        value: config.container.justifyContent,
        onChange: (v) => {
          config.container.justifyContent = v;
          updateFlex();
        },
      }),
    );
    controlsCol.appendChild(
      createSelectControl({
        id: 'ai',
        label: 'align-items',
        options: [
          { value: 'stretch', label: 'stretch' },
          { value: 'center', label: 'center' },
          { value: 'flex-start', label: 'flex-start' },
          { value: 'flex-end', label: 'flex-end' },
        ],
        value: config.container.alignItems,
        onChange: (v) => {
          config.container.alignItems = v;
          updateFlex();
        },
      }),
    );
    updateFlex();
  }

  // 6. Cubic Bézier Editor
  else if (tool.id === 'cubic-bezier') {
    let p = { p1x: 0.25, p1y: 0.1, p2x: 0.25, p2y: 1 };

    const svgWrap = document.createElement('div');
    svgWrap.style.cssText = `width:200px;height:200px;margin:10px auto;border:1px solid var(--line);background:var(--panel-alt);border-radius:6px;position:relative;`;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 200 200');
    svg.style.cssText = 'width:100%;height:100%;';

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#4ADE80');
    path.setAttribute('stroke-width', '3');
    svg.appendChild(path);
    svgWrap.appendChild(svg);
    previewCol.appendChild(svgWrap);

    // Animation demo track
    const demoTrack = document.createElement('div');
    demoTrack.style.cssText = `width:100%;height:32px;background:var(--panel-alt);border-radius:4px;border:1px solid var(--line);position:relative;margin-top:16px;overflow:hidden;`;
    const demoBox = document.createElement('div');
    demoBox.style.cssText = `width:28px;height:28px;margin:2px;background:var(--crimson);border-radius:4px;position:absolute;left:0;`;
    demoTrack.appendChild(demoBox);
    previewCol.appendChild(demoTrack);

    const updateBezier = () => {
      const d = generateBezierSvgPath(p.p1x, p.p1y, p.p2x, p.p2y, 200, 200);
      path.setAttribute('d', d);
      const bez = formatCubicBezier(p.p1x, p.p1y, p.p2x, p.p2y);
      demoBox.style.animation = 'none';
      demoBox.offsetHeight; // trigger reflow
      demoBox.style.animation = `df-bezier-demo 1.5s ${bez} infinite alternate`;
      syncOutput(`transition-timing-function: ${bez};`, p);
    };

    controlsCol.appendChild(
      createSelectControl({
        id: 'preset',
        label: 'Easing Preset',
        options: EASING_PRESETS.map((ep) => ({
          value: ep.name,
          label: ep.name,
        })),
        value: 'Ease',
        onChange: (name) => {
          const match = EASING_PRESETS.find((ep) => ep.name === name);
          if (match) {
            p = {
              p1x: match.p1x,
              p1y: match.p1y,
              p2x: match.p2x,
              p2y: match.p2y,
            };
            updateBezier();
          }
        },
      }),
    );
    controlsCol.appendChild(
      createSliderControl({
        id: 'p1x',
        label: 'P1 X',
        min: 0,
        max: 1,
        step: 0.01,
        value: p.p1x,
        onChange: (v) => {
          p.p1x = v;
          updateBezier();
        },
      }),
    );
    controlsCol.appendChild(
      createSliderControl({
        id: 'p1y',
        label: 'P1 Y',
        min: -0.5,
        max: 1.5,
        step: 0.01,
        value: p.p1y,
        onChange: (v) => {
          p.p1y = v;
          updateBezier();
        },
      }),
    );
    controlsCol.appendChild(
      createSliderControl({
        id: 'p2x',
        label: 'P2 X',
        min: 0,
        max: 1,
        step: 0.01,
        value: p.p2x,
        onChange: (v) => {
          p.p2x = v;
          updateBezier();
        },
      }),
    );
    controlsCol.appendChild(
      createSliderControl({
        id: 'p2y',
        label: 'P2 Y',
        min: -0.5,
        max: 1.5,
        step: 0.01,
        value: p.p2y,
        onChange: (v) => {
          p.p2y = v;
          updateBezier();
        },
      }),
    );

    // Inject demo keyframes if not present
    if (!document.querySelector('#df-bezier-keyframes')) {
      const style = document.createElement('style');
      style.id = 'df-bezier-keyframes';
      style.textContent = `@keyframes df-bezier-demo { 0% { left: 0%; } 100% { left: calc(100% - 32px); } }`;
      document.head.appendChild(style);
    }

    updateBezier();
  }

  // 7. Contrast Checker
  else if (tool.id === 'contrast-checker') {
    let fg = '#4ADE80';
    let bg = '#171717';

    const previewCard = document.createElement('div');
    previewCard.style.cssText = `padding:24px;border-radius:8px;border:1px solid var(--line);background:${bg};color:${fg};text-align:center;`;
    previewCard.innerHTML = `
      <div style="font-size:24px;font-weight:700;margin-bottom:8px;">Large Text Sample (18pt)</div>
      <div style="font-size:14px;">Normal body copy demonstrating foreground and background WCAG legibility.</div>
      <div class="ratio-badge" style="margin-top:16px;display:inline-block;padding:6px 14px;border-radius:20px;border:1px solid currentColor;font-weight:700;font-size:14px;"></div>
    `;
    previewCol.appendChild(previewCard);

    const updateContrast = () => {
      previewCard.style.color = fg;
      previewCard.style.background = bg;
      try {
        const res = calculateContrast(fg, bg);
        const badge = previewCard.querySelector('.ratio-badge');
        badge.textContent = `Contrast Ratio: ${res.ratioString} · ${res.wcagAA.normalText ? '✔ AA Pass' : '✖ AA Fail'}`;
        syncOutput(
          JSON.stringify(
            {
              foreground: fg,
              background: bg,
              ratio: res.ratioString,
              wcagAA: res.wcagAA,
              wcagAAA: res.wcagAAA,
            },
            null,
            2,
          ),
          { foreground: fg, background: bg },
        );
      } catch {
        // ignore
      }
    };

    controlsCol.appendChild(
      createColorControl({
        id: 'fg',
        label: 'Foreground Color',
        value: fg,
        onChange: (v) => {
          fg = v;
          updateContrast();
        },
      }),
    );
    controlsCol.appendChild(
      createColorControl({
        id: 'bg',
        label: 'Background Color',
        value: bg,
        onChange: (v) => {
          bg = v;
          updateContrast();
        },
      }),
    );
    updateContrast();
  }

  // 8. SVG Preview
  else if (tool.id === 'svg-preview') {
    const previewWrap = document.createElement('div');
    previewWrap.style.cssText = `width:100%;height:320px;display:flex;align-items:center;justify-content:center;background:var(--panel-alt);border:1px solid var(--line);border-radius:8px;overflow:hidden;`;
    previewCol.appendChild(previewWrap);

    const updateSvg = () => {
      try {
        const sanitized = sanitizeSvgMarkup(inputEl.value || tool.example);
        previewWrap.innerHTML = sanitized;
        syncOutput(sanitized);
      } catch (e) {
        previewWrap.textContent = `SVG Error: ${e.message}`;
      }
    };

    const reBtn = document.createElement('button');
    reBtn.className = 'primary';
    reBtn.textContent = 'Refresh SVG Preview';
    reBtn.onclick = updateSvg;
    controlsCol.appendChild(reBtn);

    updateSvg();
  }

  // Fallback for other tools (Unit converter, Filter, Transform, Palette, Animation, Grid)
  else {
    const info = document.createElement('div');
    info.style.cssText = 'padding:16px;color:var(--text-dim);font-size:13px;';
    info.textContent = `Interactive controls active. Modify settings or run operation to update output.`;
    controlsCol.appendChild(info);

    const sampleBtn = document.createElement('button');
    sampleBtn.className = 'primary';
    sampleBtn.textContent = `Preview & Generate`;
    sampleBtn.onclick = () => {
      const btn = document.querySelector('button.run');
      if (btn) btn.click();
    };
    controlsCol.appendChild(sampleBtn);
  }
}
