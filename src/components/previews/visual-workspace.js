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
  colorConverterTool,
} from '../../tools/color/color-converter.js';
import {
  buildGradientCss,
  formatGradientCss,
  GRADIENT_PRESETS,
} from '../../tools/css/css-gradient.js';
import {
  buildBoxShadowCss,
  formatBoxShadowCss,
} from '../../tools/css/box-shadow.js';
import {
  borderRadiusTool,
  buildBorderRadiusCss,
} from '../../tools/css/border-radius.js';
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
  cssFilterTool,
  DEFAULT_FILTER_CONFIG,
} from '../../tools/css/css-filter.js';
import { mountColorPalette } from './color-workspace.js';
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
import {
  qrGeneratorTool,
  buildQrPayload,
  checkQrScannability,
} from '../../tools/qr/qr-generator.js';
import { copyToClipboard, downloadFile } from '../../core/file-utils.js';
import { updateMachineState } from '../machine.js';
import {
  estimatePasswordEntropy,
  passwordGeneratorTool,
} from '../../tools/generators/password.js';
import { randomTokenTool } from '../../tools/generators/token.js';
import {
  DEFAULT_NANOID_ALPHABET,
  nanoIdTool,
} from '../../tools/generators/nanoid.js';
import { secureRandomTool } from '../../tools/generators/secure-random.js';
import { loremIpsumTool } from '../../tools/generators/lorem-ipsum.js';
import { uuidTool } from '../../tools/legacy/uuid.js';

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
    'qr-generator',
    'password',
    'token',
    'nanoid',
    'secure-random',
    'lorem-ipsum',
    'uuid',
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
    wrapper.classList.add('color-converter-workspace');
    const initial = '#D12F2F';
    const all = 'All Formats (JSON)';
    controlsCol.innerHTML = `
      <div class="qr-field">
        <label for="color-value">Color value</label>
        <input id="color-value" type="text" spellcheck="false" placeholder="#174A35 or rgba(23, 74, 53, 0.5)">
      </div>
      <label class="color-converter-picker">Pick a color <input type="color" value="#d12f2f"></label>`;
    previewCol.innerHTML = `
      <div class="color-swatch-large" aria-label="Color preview"></div>
      <pre class="qr-svg-source"><code></code></pre>
      <div class="qr-status" role="status"></div>
      <div class="qr-actions">
        <button type="button" class="primary color-copy">Copy Result</button>
        <button type="button" class="btn-secondary color-download">Download Result</button>
        <button type="button" class="btn-secondary color-reset">Reset Defaults</button>
      </div>`;
    const input = controlsCol.querySelector('#color-value');
    const picker = controlsCol.querySelector('input[type="color"]');
    const swatch = previewCol.querySelector('.color-swatch-large');
    const output = previewCol.querySelector('code');
    const status = previewCol.querySelector('[role="status"]');
    const copy = previewCol.querySelector('.color-copy');
    const download = previewCol.querySelector('.color-download');
    const formatControl = createSelectControl({
      id: 'color-format',
      label: 'Output Format',
      options: [all, 'HEX', 'RGBA', 'HSLA'].map((value) => ({
        value,
        label: value,
      })),
      value: all,
      onChange: update,
    });
    controlsCol.append(formatControl);
    const format = formatControl.querySelector('select');
    let revision = 0;

    function update() {
      revision++;
      try {
        const parsed = parseColor(input.value);
        const { hex, rgba } = formatColorOutputs(parsed);
        const result = colorConverterTool.run(input.value, 'Convert', {
          format: format.value,
        });
        swatch.style.backgroundColor = rgba;
        picker.value = hex;
        output.textContent = result;
        copy.disabled = download.disabled = false;
        status.className = 'qr-status';
        status.textContent = 'Result ready.';
      } catch (error) {
        output.textContent = '';
        swatch.style.backgroundColor = 'transparent';
        copy.disabled = download.disabled = true;
        status.className = 'qr-status is-error';
        status.textContent = error.message;
      }
    }
    input.oninput = update;
    picker.oninput = () => {
      input.value = picker.value;
      update();
    };
    copy.onclick = async () => {
      const request = revision;
      const copied = await copyToClipboard(output.textContent);
      if (request !== revision || !container.isConnected) return;
      status.className = copied ? 'qr-status is-success' : 'qr-status is-error';
      status.textContent = copied
        ? 'Copied result to clipboard.'
        : 'Unable to copy result.';
    };
    download.onclick = () => {
      if (format.value === all)
        downloadFile(
          'devforge-color.json',
          output.textContent,
          'application/json',
        );
      else
        downloadFile(
          'devforge-color.txt',
          output.textContent,
          'text/plain;charset=utf-8',
        );
    };
    const reset = () => {
      input.value = initial;
      format.value = all;
      update();
    };
    previewCol.querySelector('.color-reset').onclick = reset;
    reset();
  } else if (tool.id === 'color-palette') {
    wrapper.classList.add('color-analysis-workspace');
    mountColorPalette(controlsCol, previewCol, tool);
  }

  // 2. CSS Gradient Generator
  else if (tool.id === 'css-gradient') {
    wrapper.classList.add('gradient-workspace');
    let config = structuredClone(GRADIENT_PRESETS[0]);
    let format = 'background-image';

    const previewBox = document.createElement('div');
    previewBox.className = 'gradient-preview-box';
    previewBox.style.cssText = `width:100%;height:220px;border-radius:8px;border:1px solid var(--border);`;

    const cssOutPre = document.createElement('pre');
    cssOutPre.className = 'qr-svg-source';
    cssOutPre.style.maxHeight = '100px';
    const cssOutCode = document.createElement('code');
    cssOutPre.appendChild(cssOutCode);

    const statusEl = document.createElement('div');
    statusEl.className = 'qr-status';
    statusEl.setAttribute('role', 'status');
    statusEl.textContent = 'Ready';

    const actionsRow = document.createElement('div');
    actionsRow.className = 'qr-actions';
    const copyBtn = document.createElement('button');
    copyBtn.className = 'primary';
    copyBtn.textContent = 'Copy CSS';
    let revision = 0;
    copyBtn.onclick = async () => {
      const request = revision;
      const copied = await copyToClipboard(cssOutCode.textContent);
      if (request !== revision || !container.isConnected) return;
      statusEl.className = copied
        ? 'qr-status is-success'
        : 'qr-status is-error';
      statusEl.textContent = copied
        ? 'Copied CSS to clipboard.'
        : 'Unable to copy CSS.';
    };
    const downloadBtn = document.createElement('button');
    downloadBtn.className = 'btn-secondary';
    downloadBtn.textContent = 'Download CSS';
    downloadBtn.onclick = () =>
      downloadFile(
        'devforge-gradient.css',
        cssOutCode.textContent,
        'text/css;charset=utf-8',
      );
    const resetBtn = document.createElement('button');
    resetBtn.className = 'btn-secondary';
    resetBtn.textContent = 'Reset Defaults';

    actionsRow.append(copyBtn, downloadBtn, resetBtn);
    previewCol.append(previewBox, cssOutPre, statusEl, actionsRow);

    const updateGradient = () => {
      revision++;
      let error = '';
      if (config.stops.some(({ color }) => !CSS.supports('color', color))) {
        error = 'Enter a valid CSS color for every stop.';
      } else if (
        config.stops.some(
          ({ position }) =>
            !Number.isFinite(position) || position < 0 || position > 100,
        )
      ) {
        error = 'Enter a position between 0 and 100 for every stop.';
      } else if (
        config.type !== 'radial' &&
        (!angleNumber.value || !angleNumber.validity.valid)
      ) {
        error = 'Enter a whole angle between 0 and 360 degrees.';
      }
      const css = buildGradientCss(config);
      if (!error && !CSS.supports('background-image', css)) {
        error = 'The current settings do not make a valid CSS gradient.';
      }
      previewBox.style.backgroundImage = error ? '' : css;
      cssOutCode.textContent = error ? '' : formatGradientCss(css, format);
      copyBtn.disabled = downloadBtn.disabled = Boolean(error);
      statusEl.className = error ? 'qr-status is-error' : 'qr-status';
      statusEl.textContent = error || 'CSS ready.';
    };

    const select = (id, label, values, value, onChange) =>
      createSelectControl({
        id,
        label,
        value,
        onChange,
        options: values.map(([value, label]) => ({ value, label })),
      });
    const presetControl = createSelectControl({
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
          config = structuredClone(match);
          refreshControls();
        }
      },
    });
    const typeControl = select(
      'gradient-type',
      'Gradient Type',
      [
        ['linear', 'Linear'],
        ['radial', 'Radial'],
        ['conic', 'Conic'],
      ],
      config.type,
      (type) => {
        config.type = type;
        refreshControls();
      },
    );
    const shapeControl = select(
      'gradient-shape',
      'Shape',
      [
        ['circle', 'Circle'],
        ['ellipse', 'Ellipse'],
      ],
      'circle',
      (shape) => {
        config.shape = shape;
        updateGradient();
      },
    );

    const angleControl = createSliderControl({
      id: 'angle',
      label: 'Angle',
      min: 0,
      max: 360,
      value: config.angle,
      unit: 'deg',
      onChange: (v) => {
        config.angle = v;
        updateGradient();
      },
    });
    const angleNumber = angleControl.querySelector('input[type="number"]');
    const angleSlider = angleControl.querySelector('input[type="range"]');
    angleNumber.addEventListener('input', () => {
      if (!angleNumber.value) updateGradient();
    });
    const formatControl = select(
      'gradient-format',
      'Output Format',
      [
        ['background-image', 'Background image'],
        ['background', 'Background'],
        ['full-rule', 'Full CSS rule'],
      ],
      format,
      (value) => {
        format = value;
        updateGradient();
      },
    );

    const stops = document.createElement('fieldset');
    stops.className = 'gradient-stops';
    const addStop = document.createElement('button');
    addStop.type = 'button';
    addStop.className = 'btn-secondary';
    addStop.textContent = 'Add Color Stop';
    addStop.onclick = () => {
      config.stops.push({ color: '#ffffff', position: 100 });
      renderStops();
      updateGradient();
      stops.lastElementChild.querySelector('input').focus();
    };

    function renderStops() {
      const legend = document.createElement('legend');
      legend.textContent = 'Color stops';
      stops.replaceChildren(legend);
      for (const [index, stop] of config.stops.entries()) {
        const row = document.createElement('div');
        row.className = 'gradient-stop qr-field';
        const n = index + 1;
        row.innerHTML = `
          <label>Color ${n}<input type="text" spellcheck="false"></label>
          <label>Position ${n}<input type="number" min="0" max="100" step="any"></label>
          <button type="button" class="btn-secondary" aria-label="Remove Color Stop ${n}">Remove</button>`;
        const [color, position] = row.querySelectorAll('input');
        color.value = stop.color;
        position.value = stop.position;
        color.oninput = () => {
          stop.color = color.value.trim();
          updateGradient();
        };
        position.oninput = () => {
          stop.position = position.valueAsNumber;
          updateGradient();
        };
        const remove = row.querySelector('button');
        remove.disabled = config.stops.length <= 2;
        remove.onclick = () => {
          config.stops.splice(index, 1);
          renderStops();
          updateGradient();
          addStop.focus();
        };
        stops.append(row);
      }
    }

    const refreshControls = () => {
      typeControl.querySelector('select').value = config.type;
      shapeControl.querySelector('select').value = config.shape ?? 'circle';
      angleNumber.value = angleSlider.value = String(config.angle ?? 90);
      angleControl.hidden = config.type === 'radial';
      shapeControl.hidden = config.type !== 'radial';
      renderStops();
      updateGradient();
    };
    controlsCol.append(
      presetControl,
      typeControl,
      angleControl,
      shapeControl,
      stops,
      addStop,
      formatControl,
    );
    resetBtn.onclick = () => {
      config = structuredClone(GRADIENT_PRESETS[0]);
      format = 'background-image';
      presetControl.querySelector('select').value = config.name;
      formatControl.querySelector('select').value = format;
      refreshControls();
      statusEl.textContent = 'Reset to defaults.';
    };

    refreshControls();
  } else if (tool.id === 'box-shadow') {
    wrapper.classList.add('shadow-workspace');
    const DEFAULT_LAYER = () => ({
      x: 12,
      y: 12,
      blur: 20,
      spread: 0,
      color: 'rgba(0, 0, 0, 0.35)',
      inset: false,
    });

    let layers = [DEFAULT_LAYER()];
    let activeIdx = 0;
    let outputFormat = 'Single-line property';
    let canvasBg = '#f4f5f7';

    const hexToRgb = (hex) => {
      const clean = hex.replace('#', '');
      const full =
        clean.length === 3
          ? clean
              .split('')
              .map((c) => c + c)
              .join('')
          : clean;
      const num = parseInt(full, 16);
      if (Number.isNaN(num)) return { r: 0, g: 0, b: 0 };
      return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
    };

    const previewBox = document.createElement('div');
    previewBox.className = 'shadow-preview-element';
    previewBox.style.cssText = `width:180px;height:120px;border-radius:10px;background:linear-gradient(135deg,#a31c1b,#d12f2f);border:2px solid #fca5a5;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;color:#ffffff;user-select:none;`;
    previewBox.textContent = 'Preview Element';
    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'shadow-preview-canvas';
    canvasWrap.style.background = canvasBg;
    const colorSample = document.createElement('span');
    colorSample.hidden = true;
    canvasWrap.appendChild(colorSample);
    canvasWrap.appendChild(previewBox);
    previewCol.appendChild(canvasWrap);

    const parseColorParts = (color) => {
      colorSample.style.color = '';
      colorSample.style.color = color;
      try {
        const { r, g, b, a } = parseColor(getComputedStyle(colorSample).color);
        const hex = [r, g, b]
          .map((value) => value.toString(16).padStart(2, '0'))
          .join('');
        return { hex: '#' + hex, opacity: a };
      } catch {
        return { hex: '#000000', opacity: 1 };
      }
    };

    // Canvas Background Selector
    const bgBar = document.createElement('div');
    bgBar.style.cssText =
      'display:flex;align-items:center;gap:8px;margin-bottom:14px;flex-wrap:wrap;';
    const bgLabel = document.createElement('span');
    bgLabel.style.cssText =
      'font-size:12px;color:var(--muted);font-weight:600;margin-right:4px;';
    bgLabel.textContent = 'Preview Canvas:';
    bgBar.appendChild(bgLabel);

    const bgOptions = [
      { label: 'Light', value: '#f4f5f7' },
      { label: 'Dark', value: '#111318' },
      { label: 'Neutral Grey', value: '#6b7280' },
    ];
    const bgButtons = [];
    bgOptions.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-sm';
      btn.textContent = opt.label;
      btn.dataset.canvasBg = opt.value;
      btn.onclick = () => {
        canvasBg = opt.value;
        canvasWrap.style.background = canvasBg;
        bgButtons.forEach((b) =>
          b.classList.toggle('btn-primary', b.dataset.canvasBg === canvasBg),
        );
      };
      if (opt.value === canvasBg) btn.classList.add('btn-primary');
      bgButtons.push(btn);
      bgBar.appendChild(btn);
    });
    previewCol.appendChild(bgBar);

    // Dedicated CSS Output Panel
    const cssPanel = document.createElement('div');
    cssPanel.className = 'br-css-panel';

    const cssHeader = document.createElement('div');
    cssHeader.className = 'br-css-header';
    const cssTitle = document.createElement('span');
    cssTitle.textContent = 'Generated CSS';
    cssTitle.style.cssText = 'font-weight:600;font-size:13px;';
    cssHeader.appendChild(cssTitle);

    const formatSelect = document.createElement('select');
    formatSelect.className = 'visual-select';
    formatSelect.id = 'box-shadow-output-format';
    formatSelect.setAttribute('aria-label', 'CSS output style');
    formatSelect.style.cssText = 'max-width:190px;font-size:12px;';
    [
      'Single-line property',
      'Multi-line property',
      'Full selector rule',
    ].forEach((fmt) => {
      const o = document.createElement('option');
      o.value = fmt;
      o.textContent = fmt;
      if (fmt === outputFormat) o.selected = true;
      formatSelect.appendChild(o);
    });
    cssHeader.appendChild(formatSelect);
    cssPanel.appendChild(cssHeader);

    const cssOutPre = document.createElement('pre');
    cssOutPre.className = 'br-css-output';
    cssPanel.appendChild(cssOutPre);

    const cssActions = document.createElement('div');
    cssActions.className = 'qr-actions';
    const status = document.createElement('div');
    status.className = 'qr-status';
    status.setAttribute('role', 'status');
    let revision = 0;

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'primary';
    copyBtn.textContent = 'Copy CSS';
    copyBtn.onclick = async () => {
      const request = revision;
      const copied = await copyToClipboard(cssOutPre.textContent);
      if (request !== revision || !container.isConnected) return;
      status.className = copied ? 'qr-status is-success' : 'qr-status is-error';
      status.textContent = copied
        ? 'Copied CSS to clipboard.'
        : 'Unable to copy CSS.';
    };

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn-secondary';
    resetBtn.textContent = 'Reset Defaults';

    cssActions.appendChild(copyBtn);
    cssActions.appendChild(resetBtn);
    cssPanel.append(status, cssActions);
    previewCol.appendChild(cssPanel);

    // Controls Column: Layers Manager + Active Layer Controls
    const layersSection = document.createElement('div');
    layersSection.style.cssText =
      'margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid var(--line);';

    const layersHeader = document.createElement('div');
    layersHeader.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;';
    const layersTitle = document.createElement('span');
    layersTitle.style.cssText = 'font-weight:600;font-size:13px;';
    layersTitle.textContent = 'Shadow Layers';
    const addLayerBtn = document.createElement('button');
    addLayerBtn.type = 'button';
    addLayerBtn.className = 'btn btn-sm btn-primary';
    addLayerBtn.id = 'box-shadow-add-layer';
    addLayerBtn.textContent = '+ Add Shadow Layer';
    layersHeader.appendChild(layersTitle);
    layersHeader.appendChild(addLayerBtn);
    layersSection.appendChild(layersHeader);

    const layersList = document.createElement('div');
    layersList.id = 'box-shadow-layers-list';
    layersList.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
    layersSection.appendChild(layersList);
    controlsCol.appendChild(layersSection);

    const activeControlsWrap = document.createElement('div');
    activeControlsWrap.id = 'box-shadow-active-controls';
    controlsCol.appendChild(activeControlsWrap);

    const updateShadow = () => {
      revision++;
      const shadowVal = buildBoxShadowCss(layers);
      const cssValue = shadowVal.replace(/\n\s*/g, ' ');
      const valid =
        layers.every(({ color }) => CSS.supports('color', color)) &&
        CSS.supports('box-shadow', cssValue);
      previewBox.style.boxShadow = valid ? cssValue : '';
      const fullCss = valid ? formatBoxShadowCss(shadowVal, outputFormat) : '';
      cssOutPre.textContent = fullCss;
      status.className = valid ? 'qr-status' : 'qr-status is-error';
      status.textContent = valid
        ? 'CSS ready.'
        : 'Enter a valid CSS color and shadow values.';
      copyBtn.disabled = !valid;
    };

    const renderLayersList = () => {
      layersList.innerHTML = '';
      layers.forEach((l, idx) => {
        const row = document.createElement('div');
        row.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;border-radius:6px;border:1px solid ${idx === activeIdx ? 'var(--accent, #d12f2f)' : 'var(--line)'};background:${idx === activeIdx ? 'rgba(209,47,47,0.08)' : 'var(--panel-alt)'};cursor:pointer;font-size:12px;`;
        row.dataset.layerIndex = String(idx);

        const label = document.createElement('button');
        label.type = 'button';
        label.setAttribute('aria-pressed', String(idx === activeIdx));
        label.style.cssText =
          'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left;border:0;background:none;padding:4px 0;';
        label.textContent = `Layer ${idx + 1}: ${l.inset ? 'inset ' : ''}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px`;
        row.appendChild(label);

        const btnGroup = document.createElement('div');
        btnGroup.style.cssText = 'display:flex;gap:4px;';

        if (layers.length > 1) {
          const upBtn = document.createElement('button');
          upBtn.type = 'button';
          upBtn.className = 'btn btn-sm';
          upBtn.textContent = '↑';
          upBtn.title = 'Move Up';
          upBtn.disabled = idx === 0;
          upBtn.onclick = (e) => {
            e.stopPropagation();
            if (idx > 0) {
              [layers[idx - 1], layers[idx]] = [layers[idx], layers[idx - 1]];
              activeIdx = idx - 1;
              renderLayersList();
              renderActiveControls();
              updateShadow();
            }
          };

          const downBtn = document.createElement('button');
          downBtn.type = 'button';
          downBtn.className = 'btn btn-sm';
          downBtn.textContent = '↓';
          downBtn.title = 'Move Down';
          downBtn.disabled = idx === layers.length - 1;
          downBtn.onclick = (e) => {
            e.stopPropagation();
            if (idx < layers.length - 1) {
              [layers[idx + 1], layers[idx]] = [layers[idx], layers[idx + 1]];
              activeIdx = idx + 1;
              renderLayersList();
              renderActiveControls();
              updateShadow();
            }
          };

          const removeBtn = document.createElement('button');
          removeBtn.type = 'button';
          removeBtn.className = 'btn btn-sm';
          removeBtn.textContent = '×';
          removeBtn.title = 'Remove Layer';
          removeBtn.onclick = (e) => {
            e.stopPropagation();
            layers.splice(idx, 1);
            if (activeIdx >= layers.length) {
              activeIdx = Math.max(0, layers.length - 1);
            }
            renderLayersList();
            renderActiveControls();
            updateShadow();
          };

          btnGroup.appendChild(upBtn);
          btnGroup.appendChild(downBtn);
          btnGroup.appendChild(removeBtn);
        }

        row.appendChild(btnGroup);
        row.onclick = (event) => {
          activeIdx = idx;
          renderLayersList();
          renderActiveControls();
          if (event.target === label)
            layersList.children[idx].firstElementChild.focus();
        };
        layersList.appendChild(row);
      });
    };

    const createSyncedSlider = ({
      id,
      label,
      min,
      max,
      step = 1,
      value,
      unit = 'px',
      onChange,
    }) => {
      const wrap = document.createElement('div');
      wrap.className = 'visual-control-group';
      wrap.style.marginBottom = '10px';

      const header = document.createElement('div');
      header.style.cssText =
        'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;';
      const lbl = document.createElement('label');
      lbl.htmlFor = `bs-${id}-num`;
      lbl.textContent = label;
      lbl.style.cssText = 'font-size:12px;font-weight:600;';

      const numWrap = document.createElement('div');
      numWrap.style.cssText = 'display:flex;align-items:center;gap:4px;';
      const numInput = document.createElement('input');
      numInput.type = 'number';
      numInput.id = `bs-${id}-num`;
      numInput.min = String(min);
      numInput.max = String(max);
      numInput.step = String(step);
      numInput.value = String(value);
      numInput.style.cssText =
        'width:68px;padding:3px 6px;font-size:12px;border-radius:4px;border:1px solid var(--line);background:var(--panel-alt);color:var(--text);';
      numWrap.appendChild(numInput);
      if (unit) {
        const u = document.createElement('span');
        u.textContent = unit;
        u.style.cssText = 'font-size:11px;color:var(--muted);';
        numWrap.appendChild(u);
      }

      header.appendChild(lbl);
      header.appendChild(numWrap);
      wrap.appendChild(header);

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.id = `bs-${id}-slider`;
      slider.setAttribute('aria-label', label);
      slider.min = String(min);
      slider.max = String(max);
      slider.step = String(step);
      slider.value = String(value);
      slider.style.width = '100%';
      wrap.appendChild(slider);

      const applyVal = (raw) => {
        let v = Number(raw);
        if (Number.isNaN(v)) return;
        if (id === 'blur' && v < 0) v = 0;
        if (id === 'opacity') v = Math.min(1, Math.max(0, v));
        slider.value = String(Math.min(max, Math.max(min, v)));
        numInput.value = String(v);
        onChange(v);
        renderLayersList();
      };

      slider.oninput = () => applyVal(slider.value);
      numInput.oninput = () => applyVal(numInput.value);

      return wrap;
    };

    const renderActiveControls = () => {
      activeControlsWrap.innerHTML = '';
      const layer = layers[activeIdx];
      if (!layer) return;

      activeControlsWrap.appendChild(
        createSyncedSlider({
          id: 'x',
          label: 'Horizontal Offset',
          min: -100,
          max: 100,
          value: layer.x,
          unit: 'px',
          onChange: (v) => {
            layer.x = v;
            updateShadow();
          },
        }),
      );
      activeControlsWrap.appendChild(
        createSyncedSlider({
          id: 'y',
          label: 'Vertical Offset',
          min: -100,
          max: 100,
          value: layer.y,
          unit: 'px',
          onChange: (v) => {
            layer.y = v;
            updateShadow();
          },
        }),
      );
      activeControlsWrap.appendChild(
        createSyncedSlider({
          id: 'blur',
          label: 'Blur Radius',
          min: 0,
          max: 150,
          value: layer.blur,
          unit: 'px',
          onChange: (v) => {
            layer.blur = Math.max(0, v);
            updateShadow();
          },
        }),
      );
      activeControlsWrap.appendChild(
        createSyncedSlider({
          id: 'spread',
          label: 'Spread Radius',
          min: -50,
          max: 50,
          value: layer.spread,
          unit: 'px',
          onChange: (v) => {
            layer.spread = v;
            updateShadow();
          },
        }),
      );

      // Color & Opacity
      const { hex, opacity } = parseColorParts(layer.color);

      const colorRow = document.createElement('div');
      colorRow.style.cssText =
        'display:flex;align-items:center;gap:8px;margin:12px 0;';
      const colorLbl = document.createElement('label');
      colorLbl.htmlFor = 'bs-color-picker';
      colorLbl.textContent = 'Shadow Color';
      colorLbl.style.cssText = 'font-size:12px;font-weight:600;min-width:90px;';

      const colorPicker = document.createElement('input');
      colorPicker.type = 'color';
      colorPicker.id = 'bs-color-picker';
      colorPicker.value = hex;
      colorPicker.style.cssText =
        'width:36px;height:28px;border:none;background:none;cursor:pointer;';

      const colorText = document.createElement('input');
      colorText.type = 'text';
      colorText.id = 'bs-color-text';
      colorText.setAttribute('aria-label', 'Shadow color value');
      colorText.value = layer.color;
      colorText.style.cssText =
        'flex:1;min-width:0;padding:4px 8px;font-size:12px;border-radius:4px;border:1px solid var(--line);background:var(--panel-alt);color:var(--text);font-family:monospace;';

      colorRow.appendChild(colorLbl);
      colorRow.appendChild(colorPicker);
      colorRow.appendChild(colorText);
      activeControlsWrap.appendChild(colorRow);

      const opacityControl = createSyncedSlider({
        id: 'opacity',
        label: 'Shadow Opacity',
        min: 0,
        max: 1,
        step: 0.01,
        value: opacity,
        unit: '',
        onChange: (v) => {
          const { r, g, b } = hexToRgb(colorPicker.value);
          layer.color = `rgba(${r}, ${g}, ${b}, ${v})`;
          colorText.value = layer.color;
          updateShadow();
        },
      });
      activeControlsWrap.appendChild(opacityControl);

      colorPicker.oninput = () => {
        const opSlider = opacityControl.querySelector('#bs-opacity-slider');
        const op = opSlider ? Number(opSlider.value) : opacity;
        const { r, g, b } = hexToRgb(colorPicker.value);
        layer.color = `rgba(${r}, ${g}, ${b}, ${op})`;
        colorText.value = layer.color;
        updateShadow();
      };

      colorText.oninput = () => {
        const val = colorText.value.trim();
        layer.color = val;
        const parsed = parseColorParts(val);
        colorPicker.value = parsed.hex;
        const opSlider = opacityControl.querySelector('#bs-opacity-slider');
        const opNum = opacityControl.querySelector('#bs-opacity-num');
        if (opSlider) opSlider.value = String(parsed.opacity);
        if (opNum) opNum.value = String(parsed.opacity);
        updateShadow();
      };

      // Inset checkbox
      const insetWrap = document.createElement('label');
      insetWrap.style.cssText =
        'display:flex;align-items:center;gap:8px;margin-top:8px;cursor:pointer;font-size:12px;font-weight:600;';
      const insetCb = document.createElement('input');
      insetCb.type = 'checkbox';
      insetCb.id = 'bs-inset-checkbox';
      insetCb.checked = Boolean(layer.inset);
      insetCb.onchange = () => {
        layer.inset = insetCb.checked;
        renderLayersList();
        updateShadow();
      };
      insetWrap.appendChild(insetCb);
      insetWrap.appendChild(document.createTextNode('Inset Shadow'));
      activeControlsWrap.appendChild(insetWrap);
    };

    addLayerBtn.onclick = () => {
      layers.push({
        x: 0,
        y: 4,
        blur: 12,
        spread: 0,
        color: 'rgba(0, 0, 0, 0.25)',
        inset: false,
      });
      activeIdx = layers.length - 1;
      renderLayersList();
      renderActiveControls();
      updateShadow();
    };

    formatSelect.onchange = () => {
      outputFormat = formatSelect.value;
      updateShadow();
    };

    resetBtn.onclick = () => {
      layers = [DEFAULT_LAYER()];
      activeIdx = 0;
      outputFormat = 'Single-line property';
      formatSelect.value = outputFormat;
      canvasBg = '#f4f5f7';
      canvasWrap.style.background = canvasBg;
      bgButtons.forEach((b) =>
        b.classList.toggle('btn-primary', b.dataset.canvasBg === canvasBg),
      );
      renderLayersList();
      renderActiveControls();
      updateShadow();
    };

    renderLayersList();
    renderActiveControls();
    updateShadow();
  }

  // 4. Border Radius Generator
  else if (tool.id === 'border-radius') {
    wrapper.classList.add('radius-workspace');
    const defaults = {
      tl: 16,
      tr: 16,
      br: 16,
      bl: 16,
      vTL: 24,
      vTR: 24,
      vBR: 24,
      vBL: 24,
    };
    let config = { ...defaults, unit: 'px', elliptical: false };
    let outputRule = 'Property only';
    let revision = 0;

    previewCol.innerHTML = `
      <div class="radius-preview-box" aria-label="Border radius preview"></div>
      <pre class="qr-svg-source"><code></code></pre>
      <div class="qr-status" role="status"></div>
      <div class="qr-actions">
        <button type="button" class="primary radius-copy">Copy CSS</button>
        <button type="button" class="btn-secondary radius-download">Download CSS</button>
        <button type="button" class="btn-secondary radius-reset">Reset Defaults</button>
      </div>`;
    const box = previewCol.querySelector('.radius-preview-box');
    const output = previewCol.querySelector('code');
    const status = previewCol.querySelector('[role="status"]');
    const copy = previewCol.querySelector('.radius-copy');
    const download = previewCol.querySelector('.radius-download');
    const fields = {};

    const update = () => {
      revision++;
      const keys = config.elliptical
        ? Object.keys(defaults)
        : Object.keys(defaults).slice(0, 4);
      const valid = keys.every(
        (key) => Number.isFinite(config[key]) && config[key] >= 0,
      );
      const values = {
        ...config,
        hTL: config.tl,
        hTR: config.tr,
        hBR: config.br,
        hBL: config.bl,
      };
      box.style.borderRadius = valid ? buildBorderRadiusCss(values) : '';
      output.textContent = valid
        ? borderRadiusTool.run(JSON.stringify(values), 'Generate CSS', {
            outputRule,
          })
        : '';
      copy.disabled = download.disabled = !valid;
      status.className = valid ? 'qr-status' : 'qr-status is-error';
      status.textContent = valid
        ? 'CSS ready.'
        : 'Enter nonnegative corner values.';
    };

    const addCheck = (text, onChange) => {
      const label = document.createElement('label');
      label.className = 'pw-check-item';
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.onchange = onChange;
      label.append(check, text);
      controlsCol.append(label);
      return check;
    };
    const link = addCheck('Link corners', () => {
      if (link.checked) {
        setCorner('tl', config.tl);
        if (config.elliptical) setCorner('vTL', config.vTL);
      }
    });
    const elliptical = addCheck('Elliptical corners', () => {
      config.elliptical = elliptical.checked;
      for (const key of Object.keys(defaults).slice(4))
        fields[key].hidden = !config.elliptical;
      if (config.elliptical && link.checked) setCorner('vTL', config.vTL);
      else update();
    });
    const unitControl = createSelectControl({
      id: 'radius-unit',
      label: 'Unit',
      options: [
        { value: 'px', label: 'Pixels' },
        { value: '%', label: 'Percent' },
      ],
      value: 'px',
      onChange: (unit) => {
        config.unit = unit;
        update();
      },
    });
    controlsCol.append(unitControl);

    function setCorner(key, value) {
      const siblings = Object.keys(defaults).filter(
        (name) => name.startsWith('v') === key.startsWith('v'),
      );
      for (const corner of link.checked ? siblings : [key]) {
        config[corner] = value;
        if (corner !== key && Number.isFinite(value) && value >= 0) {
          for (const input of fields[corner].querySelectorAll('input'))
            input.value = String(value);
        }
      }
      update();
    }

    for (const [key, label] of [
      ['tl', 'Top Left'],
      ['tr', 'Top Right'],
      ['br', 'Bottom Right'],
      ['bl', 'Bottom Left'],
      ['vTL', 'Top Left vertical'],
      ['vTR', 'Top Right vertical'],
      ['vBR', 'Bottom Right vertical'],
      ['vBL', 'Bottom Left vertical'],
    ]) {
      const field = createSliderControl({
        id: 'radius-' + key,
        label,
        min: 0,
        max: 100,
        value: config[key],
        onChange: (value) => setCorner(key, value),
      });
      const number = field.querySelector('input[type="number"]');
      number.addEventListener('input', () => {
        if (!number.value) setCorner(key, NaN);
      });
      field.hidden = key.startsWith('v');
      fields[key] = field;
      controlsCol.append(field);
    }

    const format = createSelectControl({
      id: 'radius-format',
      label: 'Output Format',
      options: ['Property only', 'Full CSS class'].map((value) => ({
        value,
        label: value,
      })),
      value: outputRule,
      onChange: (value) => {
        outputRule = value;
        update();
      },
    });
    controlsCol.append(format);

    copy.onclick = async () => {
      const request = revision;
      const copied = await copyToClipboard(output.textContent);
      if (request !== revision || !container.isConnected) return;
      status.className = copied ? 'qr-status is-success' : 'qr-status is-error';
      status.textContent = copied
        ? 'Copied CSS to clipboard.'
        : 'Unable to copy CSS.';
    };
    download.onclick = () =>
      downloadFile(
        'devforge-radius.css',
        output.textContent,
        'text/css;charset=utf-8',
      );
    previewCol.querySelector('.radius-reset').onclick = () => {
      config = { ...defaults, unit: 'px', elliptical: false };
      outputRule = 'Property only';
      link.checked = elliptical.checked = false;
      unitControl.querySelector('select').value = config.unit;
      format.querySelector('select').value = outputRule;
      for (const [key, field] of Object.entries(fields)) {
        field.hidden = key.startsWith('v');
        for (const input of field.querySelectorAll('input'))
          input.value = String(config[key]);
      }
      update();
    };
    update();
  }

  // 5. Flexbox Playground
  else if (tool.id === 'flexbox-playground') {
    let config = JSON.parse(JSON.stringify(DEFAULT_FLEX_CONFIG));
    let rowGap = 16;
    let colGap = 16;
    let containerHeight = 280;
    let activeItemIdx = 0;
    let outputFormat = 'Full CSS (Container & Items)';

    const createSyncedNum = ({
      id,
      label,
      min,
      max,
      step = 1,
      value,
      unit = 'px',
      onChange,
    }) => {
      const wrap = document.createElement('div');
      wrap.className = 'visual-control-group';
      wrap.style.marginBottom = '10px';

      const header = document.createElement('div');
      header.style.cssText =
        'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;';
      const lbl = document.createElement('label');
      lbl.htmlFor = `flex-${id}-num`;
      lbl.textContent = label;
      lbl.style.cssText = 'font-size:12px;font-weight:600;';

      const numWrap = document.createElement('div');
      numWrap.style.cssText = 'display:flex;align-items:center;gap:4px;';
      const numInput = document.createElement('input');
      numInput.type = 'number';
      numInput.id = `flex-${id}-num`;
      numInput.min = String(min);
      numInput.max = String(max);
      numInput.step = String(step);
      numInput.value = String(value);
      numInput.style.cssText =
        'width:64px;padding:3px 6px;font-size:12px;border-radius:4px;border:1px solid var(--line);background:var(--panel-alt);color:var(--text);';
      numWrap.appendChild(numInput);
      if (unit) {
        const u = document.createElement('span');
        u.textContent = unit;
        u.style.cssText = 'font-size:11px;color:var(--muted);';
        numWrap.appendChild(u);
      }
      header.appendChild(lbl);
      header.appendChild(numWrap);
      wrap.appendChild(header);

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.id = `flex-${id}-slider`;
      slider.min = String(min);
      slider.max = String(max);
      slider.step = String(step);
      slider.value = String(value);
      slider.style.width = '100%';
      wrap.appendChild(slider);

      const apply = (raw) => {
        const v = Number(raw);
        if (Number.isNaN(v)) return;
        slider.value = String(Math.min(max, Math.max(min, v)));
        numInput.value = String(v);
        onChange(v);
      };
      slider.oninput = () => apply(slider.value);
      numInput.oninput = () => apply(numInput.value);
      return wrap;
    };

    // Preview Container
    const previewContainer = document.createElement('div');
    previewContainer.className = 'flex-preview-box';
    previewContainer.id = 'flex-preview-container';
    previewContainer.style.cssText = `min-height:${containerHeight}px;padding:16px;background:var(--panel-alt);border:2px dashed var(--line);border-radius:10px;display:flex;margin-bottom:14px;overflow:auto;`;
    previewCol.appendChild(previewContainer);

    // Dedicated CSS & HTML Output Panel
    const cssPanel = document.createElement('div');
    cssPanel.className = 'br-css-panel';

    const cssHeader = document.createElement('div');
    cssHeader.className = 'br-css-header';
    const cssTitle = document.createElement('span');
    cssTitle.textContent = 'Generated CSS';
    cssTitle.style.cssText = 'font-weight:600;font-size:13px;';
    cssHeader.appendChild(cssTitle);

    const formatSelect = document.createElement('select');
    formatSelect.className = 'visual-select';
    formatSelect.id = 'flex-output-format';
    formatSelect.style.cssText = 'max-width:210px;font-size:12px;';
    [
      'Full CSS (Container & Items)',
      'Container CSS Only',
      'HTML & CSS Blueprint',
    ].forEach((fmt) => {
      const o = document.createElement('option');
      o.value = fmt;
      o.textContent = fmt;
      if (fmt === outputFormat) o.selected = true;
      formatSelect.appendChild(o);
    });
    cssHeader.appendChild(formatSelect);
    cssPanel.appendChild(cssHeader);

    const cssOutPre = document.createElement('pre');
    cssOutPre.className = 'br-css-output';
    cssPanel.appendChild(cssOutPre);

    const cssActions = document.createElement('div');
    cssActions.style.cssText =
      'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;';

    const copyCssBtn = document.createElement('button');
    copyCssBtn.type = 'button';
    copyCssBtn.className = 'btn btn-primary btn-sm';
    copyCssBtn.textContent = 'Copy CSS';
    copyCssBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(cssOutPre.textContent);
        const orig = copyCssBtn.textContent;
        copyCssBtn.textContent = 'Copied!';
        setTimeout(() => {
          copyCssBtn.textContent = orig;
        }, 1400);
      } catch {
        // Ignore clipboard errors in restricted contexts
      }
    };

    const getHtmlMarkup = () => {
      const htmlDivs = config.items
        .map(
          (_, i) =>
            `  <div class="flex-item flex-item-${i + 1}">Item ${i + 1}</div>`,
        )
        .join('\n');
      return `<div class="flex-container">\n${htmlDivs}\n</div>`;
    };

    const copyHtmlBtn = document.createElement('button');
    copyHtmlBtn.type = 'button';
    copyHtmlBtn.className = 'btn btn-sm';
    copyHtmlBtn.textContent = 'Copy HTML';
    copyHtmlBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(getHtmlMarkup());
        const orig = copyHtmlBtn.textContent;
        copyHtmlBtn.textContent = 'Copied HTML!';
        setTimeout(() => {
          copyHtmlBtn.textContent = orig;
        }, 1400);
      } catch {
        // Ignore clipboard errors in restricted contexts
      }
    };

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-sm';
    resetBtn.textContent = 'Reset Defaults';

    cssActions.appendChild(copyCssBtn);
    cssActions.appendChild(copyHtmlBtn);
    cssActions.appendChild(resetBtn);
    cssPanel.appendChild(cssActions);
    previewCol.appendChild(cssPanel);

    const renderItems = () => {
      previewContainer.innerHTML = '';
      config.items.forEach((it, i) => {
        const div = document.createElement('div');
        div.className = 'flex-preview-item';
        div.dataset.itemIndex = String(i);
        const isSelected = i === activeItemIdx;
        div.style.cssText = `background:linear-gradient(135deg,#a31c1b,#d12f2f);color:#fff;padding:12px 16px;border-radius:8px;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;border:2px solid ${isSelected ? '#ffffff' : '#fca5a5'};cursor:pointer;min-width:64px;min-height:48px;box-sizing:border-box;`;
        div.style.flexGrow = String(it.flexGrow ?? 0);
        div.style.flexShrink = String(it.flexShrink ?? 1);
        div.style.flexBasis = it.flexBasis || 'auto';
        div.style.alignSelf = it.alignSelf || 'auto';
        div.style.order = String(it.order ?? 0);
        div.textContent = `Item ${i + 1}`;
        div.onclick = () => {
          activeItemIdx = i;
          renderItemControls();
          renderItems();
        };
        previewContainer.appendChild(div);
      });
    };

    const updateFlex = () => {
      config.container.gap =
        rowGap === colGap ? `${rowGap}px` : `${rowGap}px ${colGap}px`;
      previewContainer.style.flexDirection = config.container.flexDirection;
      previewContainer.style.flexWrap = config.container.flexWrap;
      previewContainer.style.justifyContent = config.container.justifyContent;
      previewContainer.style.alignItems = config.container.alignItems;
      previewContainer.style.alignContent =
        config.container.alignContent || 'normal';
      previewContainer.style.rowGap = `${rowGap}px`;
      previewContainer.style.columnGap = `${colGap}px`;
      previewContainer.style.minHeight = `${containerHeight}px`;

      renderItems();

      const { containerCss, fullCss } = buildFlexboxCss(config);
      let out = fullCss;
      if (outputFormat === 'Container CSS Only') {
        out = containerCss;
      } else if (outputFormat === 'HTML & CSS Blueprint') {
        out = `/* HTML */\n${getHtmlMarkup()}\n\n/* CSS */\n${fullCss}`;
      }
      cssOutPre.textContent = out;
      syncOutput(out, config);
    };

    // Container Controls Section
    const containerWrap = document.createElement('div');
    containerWrap.style.cssText =
      'margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid var(--line);';
    const containerTitle = document.createElement('div');
    containerTitle.style.cssText =
      'font-weight:700;font-size:13px;margin-bottom:10px;';
    containerTitle.textContent = 'Container Properties';
    containerWrap.appendChild(containerTitle);

    const renderContainerControls = () => {
      while (containerWrap.children.length > 1) {
        containerWrap.removeChild(containerWrap.lastChild);
      }

      containerWrap.appendChild(
        createSelectControl({
          id: 'flex-dir',
          label: 'flex-direction',
          options: [
            { value: 'row', label: 'row' },
            { value: 'row-reverse', label: 'row-reverse' },
            { value: 'column', label: 'column' },
            { value: 'column-reverse', label: 'column-reverse' },
          ],
          value: config.container.flexDirection,
          onChange: (v) => {
            config.container.flexDirection = v;
            updateFlex();
          },
        }),
      );

      containerWrap.appendChild(
        createSelectControl({
          id: 'flex-wrap',
          label: 'flex-wrap',
          options: [
            { value: 'nowrap', label: 'nowrap' },
            { value: 'wrap', label: 'wrap' },
            { value: 'wrap-reverse', label: 'wrap-reverse' },
          ],
          value: config.container.flexWrap,
          onChange: (v) => {
            config.container.flexWrap = v;
            updateFlex();
          },
        }),
      );

      containerWrap.appendChild(
        createSelectControl({
          id: 'flex-jc',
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

      containerWrap.appendChild(
        createSelectControl({
          id: 'flex-ai',
          label: 'align-items',
          options: [
            { value: 'stretch', label: 'stretch' },
            { value: 'flex-start', label: 'flex-start' },
            { value: 'center', label: 'center' },
            { value: 'flex-end', label: 'flex-end' },
            { value: 'baseline', label: 'baseline' },
          ],
          value: config.container.alignItems,
          onChange: (v) => {
            config.container.alignItems = v;
            updateFlex();
          },
        }),
      );

      containerWrap.appendChild(
        createSelectControl({
          id: 'flex-ac',
          label: 'align-content',
          options: [
            { value: 'normal', label: 'normal' },
            { value: 'flex-start', label: 'flex-start' },
            { value: 'center', label: 'center' },
            { value: 'flex-end', label: 'flex-end' },
            { value: 'space-between', label: 'space-between' },
            { value: 'space-around', label: 'space-around' },
            { value: 'stretch', label: 'stretch' },
          ],
          value: config.container.alignContent || 'normal',
          onChange: (v) => {
            config.container.alignContent = v;
            updateFlex();
          },
        }),
      );

      const acHelp = document.createElement('div');
      acHelp.style.cssText =
        'font-size:11px;color:var(--muted);margin:-4px 0 10px;';
      acHelp.textContent =
        'Note: align-content only applies when flex-wrap is wrap/wrap-reverse and there are multiple lines.';
      containerWrap.appendChild(acHelp);

      containerWrap.appendChild(
        createSyncedNum({
          id: 'row-gap',
          label: 'Row Gap',
          min: 0,
          max: 64,
          value: rowGap,
          unit: 'px',
          onChange: (v) => {
            rowGap = v;
            updateFlex();
          },
        }),
      );

      containerWrap.appendChild(
        createSyncedNum({
          id: 'col-gap',
          label: 'Column Gap',
          min: 0,
          max: 64,
          value: colGap,
          unit: 'px',
          onChange: (v) => {
            colGap = v;
            updateFlex();
          },
        }),
      );

      containerWrap.appendChild(
        createSyncedNum({
          id: 'height',
          label: 'Container Height',
          min: 160,
          max: 500,
          value: containerHeight,
          unit: 'px',
          onChange: (v) => {
            containerHeight = v;
            updateFlex();
          },
        }),
      );
    };

    controlsCol.appendChild(containerWrap);

    // Item Controls Section
    const itemSection = document.createElement('div');
    const itemHeader = document.createElement('div');
    itemHeader.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:6px;flex-wrap:wrap;';
    const itemTitle = document.createElement('span');
    itemTitle.style.cssText = 'font-weight:700;font-size:13px;';
    itemTitle.textContent = 'Flex Items';

    const itemBtns = document.createElement('div');
    itemBtns.style.cssText = 'display:flex;gap:6px;';
    const addItemBtn = document.createElement('button');
    addItemBtn.type = 'button';
    addItemBtn.className = 'btn btn-sm btn-primary';
    addItemBtn.id = 'flex-add-item';
    addItemBtn.textContent = '+ Add Item';

    const removeItemBtn = document.createElement('button');
    removeItemBtn.type = 'button';
    removeItemBtn.className = 'btn btn-sm';
    removeItemBtn.id = 'flex-remove-item';
    removeItemBtn.textContent = '− Remove';

    itemBtns.appendChild(addItemBtn);
    itemBtns.appendChild(removeItemBtn);
    itemHeader.appendChild(itemTitle);
    itemHeader.appendChild(itemBtns);
    itemSection.appendChild(itemHeader);

    const itemTabs = document.createElement('div');
    itemTabs.id = 'flex-item-tabs';
    itemTabs.style.cssText =
      'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;';
    itemSection.appendChild(itemTabs);

    const activeItemWrap = document.createElement('div');
    activeItemWrap.id = 'flex-active-item-controls';
    itemSection.appendChild(activeItemWrap);
    controlsCol.appendChild(itemSection);

    const renderItemControls = () => {
      itemTabs.innerHTML = '';
      config.items.forEach((_, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `btn btn-sm${i === activeItemIdx ? ' btn-primary' : ''}`;
        btn.textContent = `Item ${i + 1}`;
        btn.dataset.flexTab = String(i);
        btn.onclick = () => {
          activeItemIdx = i;
          renderItemControls();
          renderItems();
        };
        itemTabs.appendChild(btn);
      });

      removeItemBtn.disabled = config.items.length <= 1;

      activeItemWrap.innerHTML = '';
      const it = config.items[activeItemIdx];
      if (!it) return;

      activeItemWrap.appendChild(
        createSyncedNum({
          id: 'item-grow',
          label: `Item ${activeItemIdx + 1} flex-grow`,
          min: 0,
          max: 5,
          value: it.flexGrow ?? 0,
          unit: '',
          onChange: (v) => {
            it.flexGrow = v;
            updateFlex();
          },
        }),
      );

      activeItemWrap.appendChild(
        createSyncedNum({
          id: 'item-shrink',
          label: `Item ${activeItemIdx + 1} flex-shrink`,
          min: 0,
          max: 5,
          value: it.flexShrink ?? 1,
          unit: '',
          onChange: (v) => {
            it.flexShrink = v;
            updateFlex();
          },
        }),
      );

      const basisWrap = document.createElement('div');
      basisWrap.className = 'visual-control-group';
      basisWrap.style.marginBottom = '10px';
      const basisLbl = document.createElement('label');
      basisLbl.htmlFor = 'flex-item-basis';
      basisLbl.textContent = `Item ${activeItemIdx + 1} flex-basis`;
      basisLbl.style.cssText =
        'display:block;font-size:12px;font-weight:600;margin-bottom:4px;';
      const basisInput = document.createElement('input');
      basisInput.type = 'text';
      basisInput.id = 'flex-item-basis';
      basisInput.value = it.flexBasis || 'auto';
      basisInput.style.cssText =
        'width:100%;padding:5px 8px;font-size:12px;border-radius:4px;border:1px solid var(--line);background:var(--panel-alt);color:var(--text);font-family:monospace;box-sizing:border-box;';
      basisInput.oninput = () => {
        it.flexBasis = basisInput.value.trim() || 'auto';
        updateFlex();
      };
      basisWrap.appendChild(basisLbl);
      basisWrap.appendChild(basisInput);
      activeItemWrap.appendChild(basisWrap);

      activeItemWrap.appendChild(
        createSelectControl({
          id: 'flex-item-align-self',
          label: `Item ${activeItemIdx + 1} align-self`,
          options: [
            { value: 'auto', label: 'auto' },
            { value: 'flex-start', label: 'flex-start' },
            { value: 'center', label: 'center' },
            { value: 'flex-end', label: 'flex-end' },
            { value: 'stretch', label: 'stretch' },
            { value: 'baseline', label: 'baseline' },
          ],
          value: it.alignSelf || 'auto',
          onChange: (v) => {
            it.alignSelf = v;
            updateFlex();
          },
        }),
      );

      activeItemWrap.appendChild(
        createSyncedNum({
          id: 'item-order',
          label: `Item ${activeItemIdx + 1} order`,
          min: -5,
          max: 5,
          value: it.order ?? 0,
          unit: '',
          onChange: (v) => {
            it.order = v;
            updateFlex();
          },
        }),
      );
    };

    addItemBtn.onclick = () => {
      const nextId = config.items.length + 1;
      config.items.push({
        id: nextId,
        text: `Item ${nextId}`,
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: '120px',
        alignSelf: 'auto',
        order: 0,
      });
      activeItemIdx = config.items.length - 1;
      renderItemControls();
      updateFlex();
    };

    removeItemBtn.onclick = () => {
      if (config.items.length <= 1) return;
      config.items.splice(activeItemIdx, 1);
      if (activeItemIdx >= config.items.length) {
        activeItemIdx = config.items.length - 1;
      }
      renderItemControls();
      updateFlex();
    };

    formatSelect.onchange = () => {
      outputFormat = formatSelect.value;
      updateFlex();
    };

    resetBtn.onclick = () => {
      config = JSON.parse(JSON.stringify(DEFAULT_FLEX_CONFIG));
      rowGap = 16;
      colGap = 16;
      containerHeight = 280;
      activeItemIdx = 0;
      outputFormat = 'Full CSS (Container & Items)';
      formatSelect.value = outputFormat;
      renderContainerControls();
      renderItemControls();
      updateFlex();
    };

    renderContainerControls();
    renderItemControls();
    updateFlex();
  }

  // 6. Cubic Bézier Editor
  else if (tool.id === 'cubic-bezier') {
    const DEFAULT_CONFIG = {
      p1x: 0.25,
      p1y: 0.1,
      p2x: 0.25,
      p2y: 1.0,
      duration: 1.5,
    };

    let p = { ...DEFAULT_CONFIG };
    let selectedPreset = 'Ease';
    let outputFormat = 'transition-timing-function';
    let isPlaying = true;
    let isLooping = true;
    let activePoint = null;

    const PRESETS = [
      { name: 'Ease', p1x: 0.25, p1y: 0.1, p2x: 0.25, p2y: 1.0 },
      { name: 'Linear', p1x: 0.0, p1y: 0.0, p2x: 1.0, p2y: 1.0 },
      { name: 'Ease In', p1x: 0.42, p1y: 0.0, p2x: 1.0, p2y: 1.0 },
      { name: 'Ease Out', p1x: 0.0, p1y: 0.0, p2x: 0.58, p2y: 1.0 },
      { name: 'Ease In Out', p1x: 0.42, p1y: 0.0, p2x: 0.58, p2y: 1.0 },
      { name: 'Ease-In-Back', p1x: 0.6, p1y: -0.28, p2x: 0.735, p2y: 0.045 },
      { name: 'Ease-Out-Back', p1x: 0.175, p1y: 0.885, p2x: 0.32, p2y: 1.275 },
      {
        name: 'Ease-In-Out-Back',
        p1x: 0.68,
        p1y: -0.55,
        p2x: 0.265,
        p2y: 1.55,
      },
      { name: 'Custom', p1x: 0.25, p1y: 0.1, p2x: 0.25, p2y: 1.0 },
    ];

    const findMatchingPreset = (coords) => {
      for (const pr of PRESETS) {
        if (pr.name === 'Custom') continue;
        if (
          Math.abs(pr.p1x - coords.p1x) < 0.005 &&
          Math.abs(pr.p1y - coords.p1y) < 0.005 &&
          Math.abs(pr.p2x - coords.p2x) < 0.005 &&
          Math.abs(pr.p2y - coords.p2y) < 0.005
        ) {
          return pr.name;
        }
      }
      return 'Custom';
    };

    const formatOutput = (bezStr) => {
      if (outputFormat === 'Timing function value only') {
        return bezStr;
      }
      if (outputFormat === 'animation-timing-function') {
        return `animation-timing-function: ${bezStr};`;
      }
      if (outputFormat === 'Full transition property') {
        return `transition: all ${p.duration}s ${bezStr};`;
      }
      return `transition-timing-function: ${bezStr};`;
    };

    // Coordinate mapping: Math (X: [0, 1], Y: [-0.5, 1.5]) <-> SVG (260x260)
    const PAD_X = 30;
    const PAD_Y = 30;
    const PLOT_W = 200;
    const PLOT_H = 200;
    const MIN_Y = -0.5;
    const MAX_Y = 1.5;
    const SPAN_Y = MAX_Y - MIN_Y;

    const mathToSvg = (mx, my) => {
      const sx = PAD_X + mx * PLOT_W;
      const sy = PAD_Y + ((MAX_Y - my) / SPAN_Y) * PLOT_H;
      return { sx, sy };
    };

    const svgToMath = (sx, sy) => {
      const mx = Math.max(0, Math.min(1, (sx - PAD_X) / PLOT_W));
      const my = MAX_Y - ((sy - PAD_Y) / PLOT_H) * SPAN_Y;
      return {
        mx: Math.round(mx * 1000) / 1000,
        my: Math.round(my * 1000) / 1000,
      };
    };

    // Right Column: Interactive Graph + Animation Comparison + Generated CSS
    const graphWrap = document.createElement('div');
    graphWrap.className = 'bezier-graph-container';
    graphWrap.style.cssText =
      'background:var(--panel-alt);border:1px solid var(--line);border-radius:10px;padding:12px;margin-bottom:14px;display:flex;flex-direction:column;align-items:center;';

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 260 260');
    svg.setAttribute('id', 'bezier-svg-graph');
    svg.style.cssText =
      'width:100%;max-width:260px;height:auto;display:block;user-select:none;touch-action:none;';

    // SVG background
    const bgRect = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'rect',
    );
    bgRect.setAttribute('x', '0');
    bgRect.setAttribute('y', '0');
    bgRect.setAttribute('width', '260');
    bgRect.setAttribute('height', '260');
    bgRect.setAttribute('rx', '8');
    bgRect.setAttribute('fill', 'var(--panel-bg, #0d1117)');
    svg.appendChild(bgRect);

    // SVG Grid lines
    const addLine = (x1, y1, x2, y2, stroke, dash = '') => {
      const line = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'line',
      );
      line.setAttribute('x1', String(x1));
      line.setAttribute('y1', String(y1));
      line.setAttribute('x2', String(x2));
      line.setAttribute('y2', String(y2));
      line.setAttribute('stroke', stroke);
      line.setAttribute('stroke-width', '1');
      if (dash) line.setAttribute('stroke-dasharray', dash);
      svg.appendChild(line);
      return line;
    };

    // Overshoot bounds (dashed)
    addLine(PAD_X, 30, PAD_X + PLOT_W, 30, '#334155', '3 3'); // Y = 1.5
    addLine(PAD_X, 230, PAD_X + PLOT_W, 230, '#334155', '3 3'); // Y = -0.5

    // Standard bounds (solid)
    addLine(PAD_X, 80, PAD_X + PLOT_W, 80, 'var(--line, #21262d)'); // Y = 1.0
    addLine(PAD_X, 130, PAD_X + PLOT_W, 130, 'var(--line, #21262d)', '2 2'); // Y = 0.5
    addLine(PAD_X, 180, PAD_X + PLOT_W, 180, 'var(--line, #21262d)'); // Y = 0.0

    addLine(PAD_X, 30, PAD_X, 230, 'var(--line, #21262d)'); // X = 0.0
    addLine(PAD_X + 100, 30, PAD_X + 100, 230, 'var(--line, #21262d)', '2 2'); // X = 0.5
    addLine(PAD_X + PLOT_W, 30, PAD_X + PLOT_W, 230, 'var(--line, #21262d)'); // X = 1.0

    // Linear diagonal reference line
    addLine(PAD_X, 180, PAD_X + PLOT_W, 80, 'var(--muted, #64748b)', '4 4');

    // Start & End Anchor Circles
    const addAnchor = (cx, cy) => {
      const c = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'circle',
      );
      c.setAttribute('cx', String(cx));
      c.setAttribute('cy', String(cy));
      c.setAttribute('r', '4');
      c.setAttribute('fill', 'var(--muted, #94a3b8)');
      svg.appendChild(c);
    };
    addAnchor(PAD_X, 180);
    addAnchor(PAD_X + PLOT_W, 80);

    // Dynamic curve path
    const curvePath = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'path',
    );
    curvePath.setAttribute('id', 'bezier-curve-path');
    curvePath.setAttribute('stroke', '#10b981');
    curvePath.setAttribute('stroke-width', '3');
    curvePath.setAttribute('fill', 'none');
    svg.appendChild(curvePath);

    // P1 Handle Line & Circle
    const p1Line = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'line',
    );
    p1Line.setAttribute('id', 'bezier-p1-line');
    p1Line.setAttribute('stroke', '#ef4444');
    p1Line.setAttribute('stroke-width', '1.5');
    p1Line.setAttribute('stroke-dasharray', '3 3');
    svg.appendChild(p1Line);

    const p1Point = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'circle',
    );
    p1Point.setAttribute('id', 'bezier-p1-point');
    p1Point.setAttribute('r', '8');
    p1Point.setAttribute('fill', '#d12f2f');
    p1Point.setAttribute('stroke', '#ffffff');
    p1Point.setAttribute('stroke-width', '2');
    p1Point.style.cursor = 'grab';
    svg.appendChild(p1Point);

    // P2 Handle Line & Circle
    const p2Line = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'line',
    );
    p2Line.setAttribute('id', 'bezier-p2-line');
    p2Line.setAttribute('stroke', '#3b82f6');
    p2Line.setAttribute('stroke-width', '1.5');
    p2Line.setAttribute('stroke-dasharray', '3 3');
    svg.appendChild(p2Line);

    const p2Point = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'circle',
    );
    p2Point.setAttribute('id', 'bezier-p2-point');
    p2Point.setAttribute('r', '8');
    p2Point.setAttribute('fill', '#2563eb');
    p2Point.setAttribute('stroke', '#ffffff');
    p2Point.setAttribute('stroke-width', '2');
    p2Point.style.cursor = 'grab';
    svg.appendChild(p2Point);

    graphWrap.appendChild(svg);
    previewCol.appendChild(graphWrap);

    // Animation Comparison Tracks
    const animSection = document.createElement('div');
    animSection.style.cssText =
      'background:var(--panel-alt);border:1px solid var(--line);border-radius:10px;padding:12px;margin-bottom:14px;';

    const animHeader = document.createElement('div');
    animHeader.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;flex-wrap:wrap;gap:8px;';
    const animTitle = document.createElement('span');
    animTitle.textContent = 'Animation Preview';
    animTitle.style.cssText = 'font-weight:700;font-size:13px;';
    animHeader.appendChild(animTitle);

    const animBtnGroup = document.createElement('div');
    animBtnGroup.style.cssText = 'display:flex;gap:6px;align-items:center;';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'btn btn-sm';
    playBtn.id = 'bezier-play-btn';
    playBtn.textContent = '▶ Play';

    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'btn btn-sm';
    pauseBtn.id = 'bezier-pause-btn';
    pauseBtn.textContent = '⏸ Pause';

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'btn btn-sm';
    replayBtn.id = 'bezier-replay-btn';
    replayBtn.textContent = '↺ Replay';

    const loopLabel = document.createElement('label');
    loopLabel.style.cssText =
      'display:flex;align-items:center;gap:4px;font-size:12px;cursor:pointer;margin-left:4px;';
    const loopCb = document.createElement('input');
    loopCb.type = 'checkbox';
    loopCb.id = 'bezier-loop-cb';
    loopCb.checked = true;
    loopLabel.appendChild(loopCb);
    loopLabel.appendChild(document.createTextNode('Loop'));

    animBtnGroup.appendChild(playBtn);
    animBtnGroup.appendChild(pauseBtn);
    animBtnGroup.appendChild(replayBtn);
    animBtnGroup.appendChild(loopLabel);
    animHeader.appendChild(animBtnGroup);
    animSection.appendChild(animHeader);

    // Track 1: Custom Curve
    const track1Wrap = document.createElement('div');
    track1Wrap.style.cssText = 'margin-bottom:10px;';
    const track1Lbl = document.createElement('div');
    track1Lbl.style.cssText =
      'font-size:11px;font-weight:600;color:var(--muted);margin-bottom:4px;';
    track1Lbl.textContent = 'Custom Cubic Bézier:';
    const track1 = document.createElement('div');
    track1.id = 'bezier-custom-track';
    track1.style.cssText =
      'width:100%;height:32px;background:var(--panel-bg, #0d1117);border:1px solid var(--line);border-radius:6px;position:relative;overflow:hidden;padding:2px;box-sizing:border-box;';
    const box1 = document.createElement('div');
    box1.id = 'bezier-custom-box';
    box1.style.cssText =
      'width:26px;height:26px;background:linear-gradient(135deg,#a31c1b,#d12f2f);border:2px solid #fca5a5;border-radius:6px;position:absolute;left:2px;';
    track1.appendChild(box1);
    track1Wrap.appendChild(track1Lbl);
    track1Wrap.appendChild(track1);
    animSection.appendChild(track1Wrap);

    // Track 2: Linear Reference
    const track2Wrap = document.createElement('div');
    const track2Lbl = document.createElement('div');
    track2Lbl.style.cssText =
      'font-size:11px;font-weight:600;color:var(--muted);margin-bottom:4px;';
    track2Lbl.textContent = 'Linear Reference:';
    const track2 = document.createElement('div');
    track2.id = 'bezier-linear-track';
    track2.style.cssText =
      'width:100%;height:32px;background:var(--panel-bg, #0d1117);border:1px solid var(--line);border-radius:6px;position:relative;overflow:hidden;padding:2px;box-sizing:border-box;';
    const box2 = document.createElement('div');
    box2.id = 'bezier-linear-box';
    box2.style.cssText =
      'width:26px;height:26px;background:linear-gradient(135deg,#475569,#64748b);border:2px solid #94a3b8;border-radius:6px;position:absolute;left:2px;';
    track2.appendChild(box2);
    track2Wrap.appendChild(track2Lbl);
    track2Wrap.appendChild(track2);
    animSection.appendChild(track2Wrap);

    previewCol.appendChild(animSection);

    // Dedicated CSS Output Panel
    const cssPanel = document.createElement('div');
    cssPanel.className = 'br-css-panel';

    const cssHeader = document.createElement('div');
    cssHeader.className = 'br-css-header';
    const cssTitle = document.createElement('span');
    cssTitle.textContent = 'Generated CSS';
    cssTitle.style.cssText = 'font-weight:600;font-size:13px;';
    cssHeader.appendChild(cssTitle);

    const formatSelect = document.createElement('select');
    formatSelect.className = 'visual-select';
    formatSelect.id = 'bezier-output-format';
    formatSelect.style.cssText = 'max-width:220px;font-size:12px;';
    [
      'transition-timing-function',
      'animation-timing-function',
      'Full transition property',
      'Timing function value only',
    ].forEach((fmt) => {
      const o = document.createElement('option');
      o.value = fmt;
      o.textContent = fmt;
      if (fmt === outputFormat) o.selected = true;
      formatSelect.appendChild(o);
    });
    cssHeader.appendChild(formatSelect);
    cssPanel.appendChild(cssHeader);

    const cssOutPre = document.createElement('pre');
    cssOutPre.className = 'br-css-output';
    cssOutPre.style.cssText =
      'white-space:pre-wrap;word-break:break-all;overflow-x:auto;max-width:100%;box-sizing:border-box;max-height:340px;';
    cssPanel.appendChild(cssOutPre);

    const cssActions = document.createElement('div');
    cssActions.style.cssText = 'display:flex;gap:8px;margin-top:10px;';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-primary btn-sm';
    copyBtn.textContent = 'Copy CSS';
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(cssOutPre.textContent);
        const orig = copyBtn.textContent;
        copyBtn.textContent = 'Copied!';
        setTimeout(() => {
          copyBtn.textContent = orig;
        }, 1400);
      } catch {
        // Fallback ignored
      }
    };

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-sm';
    resetBtn.textContent = 'Reset Defaults';

    cssActions.appendChild(copyBtn);
    cssActions.appendChild(resetBtn);
    cssPanel.appendChild(cssActions);
    previewCol.appendChild(cssPanel);

    // Global Demo Keyframes Injection
    if (!document.querySelector('#df-bezier-keyframes-v2')) {
      const style = document.createElement('style');
      style.id = 'df-bezier-keyframes-v2';
      style.textContent = `
        @keyframes df-bezier-track-move {
          0% { transform: translateX(0); }
          100% { transform: translateX(calc(260px - 34px)); }
        }
        @media (max-width: 600px) {
          @keyframes df-bezier-track-move {
            0% { transform: translateX(0); }
            100% { transform: translateX(calc(100% - 32px)); }
          }
        }
      `;
      document.head.appendChild(style);
    }

    // Controls Column: Presets + Points + Duration
    const createSyncedControl = ({
      id,
      label,
      min,
      max,
      step = 0.01,
      value,
      unit = '',
      onChange,
    }) => {
      const wrap = document.createElement('div');
      wrap.className = 'visual-control-group';
      wrap.style.marginBottom = '10px';

      const header = document.createElement('div');
      header.style.cssText =
        'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;';
      const lbl = document.createElement('label');
      lbl.htmlFor = `bezier-${id}-num`;
      lbl.textContent = label;
      lbl.style.cssText = 'font-size:12px;font-weight:600;';

      const numWrap = document.createElement('div');
      numWrap.style.cssText = 'display:flex;align-items:center;gap:4px;';
      const numInput = document.createElement('input');
      numInput.type = 'number';
      numInput.id = `bezier-${id}-num`;
      numInput.min = String(min);
      numInput.max = String(max);
      numInput.step = String(step);
      numInput.value = String(value);
      numInput.style.cssText =
        'width:68px;padding:3px 6px;font-size:12px;border-radius:4px;border:1px solid var(--line);background:var(--panel-alt);color:var(--text);';
      numWrap.appendChild(numInput);
      if (unit) {
        const u = document.createElement('span');
        u.textContent = unit;
        u.style.cssText = 'font-size:11px;color:var(--muted);';
        numWrap.appendChild(u);
      }
      header.appendChild(lbl);
      header.appendChild(numWrap);
      wrap.appendChild(header);

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.id = `bezier-${id}-slider`;
      slider.min = String(min);
      slider.max = String(max);
      slider.step = String(step);
      slider.value = String(value);
      slider.style.width = '100%';
      wrap.appendChild(slider);

      const apply = (raw) => {
        let v = parseFloat(raw);
        if (Number.isNaN(v)) return;
        if (id.includes('x')) {
          v = Math.max(0, Math.min(1, v));
        } else if (id.includes('y')) {
          v = Math.max(-1.0, Math.min(2.0, v));
        }
        v = Math.round(v * 1000) / 1000;
        slider.value = String(v);
        numInput.value = String(v);
        onChange(v);
      };
      slider.oninput = () => apply(slider.value);
      numInput.oninput = () => apply(numInput.value);

      return {
        wrap,
        setValue: (val) => {
          const v = Math.round(val * 1000) / 1000;
          slider.value = String(v);
          numInput.value = String(v);
        },
      };
    };

    // Preset Dropdown
    const presetWrap = document.createElement('div');
    presetWrap.className = 'visual-control select-control';
    presetWrap.style.marginBottom = '14px';
    const presetLbl = document.createElement('label');
    presetLbl.htmlFor = 'select-bezier-preset';
    presetLbl.textContent = 'Easing Preset';
    presetLbl.style.cssText =
      'display:block;font-size:12px;font-weight:600;margin-bottom:4px;';
    const presetSelect = document.createElement('select');
    presetSelect.id = 'select-bezier-preset';
    presetSelect.className = 'visual-select';
    presetSelect.style.width = '100%';

    PRESETS.forEach((pr) => {
      const opt = document.createElement('option');
      opt.value = pr.name;
      opt.textContent = pr.name;
      if (pr.name === selectedPreset) opt.selected = true;
      presetSelect.appendChild(opt);
    });

    presetWrap.appendChild(presetLbl);
    presetWrap.appendChild(presetSelect);
    controlsCol.appendChild(presetWrap);

    // Sync state to UI and output
    const updateUIFromState = (source = 'state') => {
      const bezStr = formatCubicBezier(p.p1x, p.p1y, p.p2x, p.p2y);
      const outCss = formatOutput(bezStr);
      cssOutPre.textContent = outCss;
      syncOutput(outCss, p);

      // SVG coordinates
      const pt1 = mathToSvg(p.p1x, p.p1y);
      const pt2 = mathToSvg(p.p2x, p.p2y);

      p1Line.setAttribute('x1', String(PAD_X));
      p1Line.setAttribute('y1', '180');
      p1Line.setAttribute('x2', String(pt1.sx));
      p1Line.setAttribute('y2', String(pt1.sy));
      p1Point.setAttribute('cx', String(pt1.sx));
      p1Point.setAttribute('cy', String(pt1.sy));

      p2Line.setAttribute('x1', String(PAD_X + PLOT_W));
      p2Line.setAttribute('y1', '80');
      p2Line.setAttribute('x2', String(pt2.sx));
      p2Line.setAttribute('y2', String(pt2.sy));
      p2Point.setAttribute('cx', String(pt2.sx));
      p2Point.setAttribute('cy', String(pt2.sy));

      curvePath.setAttribute(
        'd',
        `M ${PAD_X} 180 C ${pt1.sx} ${pt1.sy}, ${pt2.sx} ${pt2.sy}, ${PAD_X + PLOT_W} 80`,
      );

      // Sliders & Number inputs
      if (source !== 'controls') {
        ctrlP1x.setValue(p.p1x);
        ctrlP1y.setValue(p.p1y);
        ctrlP2x.setValue(p.p2x);
        ctrlP2y.setValue(p.p2y);
      }

      // Presets
      if (source !== 'preset') {
        selectedPreset = findMatchingPreset(p);
        presetSelect.value = selectedPreset;
      }

      // Animation updating
      restartAnimation();
    };

    const restartAnimation = () => {
      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      if (prefersReducedMotion) {
        box1.style.animation = 'none';
        box2.style.animation = 'none';
        return;
      }

      const bezStr = formatCubicBezier(p.p1x, p.p1y, p.p2x, p.p2y);
      const iter = isLooping ? 'infinite alternate' : 'forwards';

      box1.style.animation = 'none';
      box2.style.animation = 'none';
      // Reflow
      void box1.offsetWidth;

      box1.style.animation = `df-bezier-track-move ${p.duration}s ${bezStr} ${iter}`;
      box2.style.animation = `df-bezier-track-move ${p.duration}s linear ${iter}`;

      box1.style.animationPlayState = isPlaying ? 'running' : 'paused';
      box2.style.animationPlayState = isPlaying ? 'running' : 'paused';
    };

    // Point Controls
    const ctrlP1x = createSyncedControl({
      id: 'p1x',
      label: 'Control Point 1 (X1)',
      min: 0,
      max: 1,
      step: 0.01,
      value: p.p1x,
      onChange: (v) => {
        p.p1x = v;
        updateUIFromState('controls');
      },
    });
    controlsCol.appendChild(ctrlP1x.wrap);

    const ctrlP1y = createSyncedControl({
      id: 'p1y',
      label: 'Control Point 1 (Y1)',
      min: -0.5,
      max: 1.5,
      step: 0.01,
      value: p.p1y,
      onChange: (v) => {
        p.p1y = v;
        updateUIFromState('controls');
      },
    });
    controlsCol.appendChild(ctrlP1y.wrap);

    const ctrlP2x = createSyncedControl({
      id: 'p2x',
      label: 'Control Point 2 (X2)',
      min: 0,
      max: 1,
      step: 0.01,
      value: p.p2x,
      onChange: (v) => {
        p.p2x = v;
        updateUIFromState('controls');
      },
    });
    controlsCol.appendChild(ctrlP2x.wrap);

    const ctrlP2y = createSyncedControl({
      id: 'p2y',
      label: 'Control Point 2 (Y2)',
      min: -0.5,
      max: 1.5,
      step: 0.01,
      value: p.p2y,
      onChange: (v) => {
        p.p2y = v;
        updateUIFromState('controls');
      },
    });
    controlsCol.appendChild(ctrlP2y.wrap);

    const ctrlDuration = createSyncedControl({
      id: 'duration',
      label: 'Animation Duration',
      min: 0.1,
      max: 5.0,
      step: 0.1,
      value: p.duration,
      unit: 's',
      onChange: (v) => {
        p.duration = v;
        updateUIFromState('duration');
      },
    });
    controlsCol.appendChild(ctrlDuration.wrap);

    // Preset Change Event
    presetSelect.onchange = () => {
      const match = PRESETS.find(
        (pr) =>
          pr.name.toLowerCase().replace(/-/g, ' ') ===
          presetSelect.value.toLowerCase().replace(/-/g, ' '),
      );
      if (match && match.name !== 'Custom') {
        p.p1x = match.p1x;
        p.p1y = match.p1y;
        p.p2x = match.p2x;
        p.p2y = match.p2y;
        selectedPreset = match.name;
        updateUIFromState('preset');
      }
    };

    // SVG Dragging Handlers
    const startDrag = (pointName, e) => {
      activePoint = pointName;
      if (e.target.setPointerCapture && e.pointerId !== undefined) {
        e.target.setPointerCapture(e.pointerId);
      }
    };

    const handlePointerMove = (e) => {
      if (!activePoint) return;
      const rect = svg.getBoundingClientRect();
      const sx = (e.clientX - rect.left) * (260 / rect.width);
      const sy = (e.clientY - rect.top) * (260 / rect.height);
      const { mx, my } = svgToMath(sx, sy);

      if (activePoint === 'p1') {
        p.p1x = mx;
        p.p1y = my;
      } else if (activePoint === 'p2') {
        p.p2x = mx;
        p.p2y = my;
      }
      updateUIFromState('graph');
    };

    const endDrag = (e) => {
      if (activePoint && e.target.releasePointerCapture && e.pointerId) {
        try {
          e.target.releasePointerCapture(e.pointerId);
        } catch {}
      }
      activePoint = null;
    };

    p1Point.addEventListener('pointerdown', (e) => startDrag('p1', e));
    p1Point.addEventListener('pointerup', endDrag);
    p1Point.addEventListener('pointercancel', endDrag);

    p2Point.addEventListener('pointerdown', (e) => startDrag('p2', e));
    p2Point.addEventListener('pointerup', endDrag);
    p2Point.addEventListener('pointercancel', endDrag);

    svg.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', endDrag);

    // Animation Controls
    playBtn.onclick = () => {
      isPlaying = true;
      box1.style.animationPlayState = 'running';
      box2.style.animationPlayState = 'running';
    };

    pauseBtn.onclick = () => {
      isPlaying = false;
      box1.style.animationPlayState = 'paused';
      box2.style.animationPlayState = 'paused';
    };

    replayBtn.onclick = () => {
      isPlaying = true;
      restartAnimation();
    };

    loopCb.onchange = () => {
      isLooping = loopCb.checked;
      restartAnimation();
    };

    formatSelect.onchange = () => {
      outputFormat = formatSelect.value;
      updateUIFromState('format');
    };

    resetBtn.onclick = () => {
      p = { ...DEFAULT_CONFIG };
      selectedPreset = 'Ease';
      outputFormat = 'transition-timing-function';
      formatSelect.value = outputFormat;
      isPlaying = true;
      isLooping = true;
      loopCb.checked = true;
      ctrlDuration.setValue(p.duration);
      updateUIFromState('reset');
    };

    updateUIFromState('init');
  }

  // 6.5. CSS Grid Generator
  else if (tool.id === 'css-grid') {
    let mode = 'custom'; // 'autofill' or 'custom'
    let cols = 3;
    let rows = 2;
    let colGap = 16;
    let rowGap = 16;
    let colTrackType = '1fr';
    let rowTrackType = '1fr';
    let customColTrack = '';
    let customRowTrack = '';
    let justifyContent = 'stretch';
    let alignItems = 'stretch';
    let justifyItems = 'stretch';
    let alignContent = 'stretch';
    let autoFlow = 'row';
    let outputFormat = 'Complete CSS with Item Placement';
    let activeItemIdx = 0;

    // Explicitly managed custom items
    let customItems = [
      {
        id: 1,
        text: 'Item 1',
        colStart: 1,
        colSpan: 1,
        rowStart: 1,
        rowSpan: 1,
        alignSelf: 'auto',
        justifySelf: 'auto',
      },
      {
        id: 2,
        text: 'Item 2',
        colStart: 2,
        colSpan: 1,
        rowStart: 1,
        rowSpan: 1,
        alignSelf: 'auto',
        justifySelf: 'auto',
      },
      {
        id: 3,
        text: 'Item 3',
        colStart: 3,
        colSpan: 1,
        rowStart: 1,
        rowSpan: 1,
        alignSelf: 'auto',
        justifySelf: 'auto',
      },
      {
        id: 4,
        text: 'Item 4',
        colStart: 1,
        colSpan: 1,
        rowStart: 2,
        rowSpan: 1,
        alignSelf: 'auto',
        justifySelf: 'auto',
      },
      {
        id: 5,
        text: 'Item 5',
        colStart: 2,
        colSpan: 1,
        rowStart: 2,
        rowSpan: 1,
        alignSelf: 'auto',
        justifySelf: 'auto',
      },
      {
        id: 6,
        text: 'Item 6',
        colStart: 3,
        colSpan: 1,
        rowStart: 2,
        rowSpan: 1,
        alignSelf: 'auto',
        justifySelf: 'auto',
      },
    ];

    const getColumnsCss = () => {
      if (colTrackType === 'custom' && customColTrack.trim()) {
        return customColTrack.trim();
      }
      return `repeat(${cols}, ${colTrackType})`;
    };

    const getRowsCss = () => {
      if (rowTrackType === 'custom' && customRowTrack.trim()) {
        return customRowTrack.trim();
      }
      return `repeat(${rows}, ${rowTrackType})`;
    };

    const getGapCss = () => {
      return rowGap === colGap ? `${rowGap}px` : `${rowGap}px ${colGap}px`;
    };

    const getEffectiveItems = () => {
      if (mode === 'autofill') {
        const total = cols * rows;
        return Array.from({ length: total }, (_, i) => ({
          id: i + 1,
          text: `Item ${i + 1}`,
          colStart: undefined,
          colSpan: undefined,
          rowStart: undefined,
          rowSpan: undefined,
          alignSelf: 'auto',
          justifySelf: 'auto',
        }));
      }
      return customItems;
    };

    // Right Column: Preview Stage + Dedicated Output Panel
    const previewContainer = document.createElement('div');
    previewContainer.className = 'grid-preview-box';
    previewContainer.id = 'grid-preview-container';
    previewContainer.style.cssText =
      'min-height:260px;padding:16px;background:var(--panel-alt);border:2px dashed var(--line);border-radius:10px;margin-bottom:14px;overflow:auto;box-sizing:border-box;display:grid;width:100%;';
    previewCol.appendChild(previewContainer);

    // Meta Badge for Item & Cell Count
    const gridMeta = document.createElement('div');
    gridMeta.id = 'grid-meta-bar';
    gridMeta.style.cssText =
      'display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--muted);margin-bottom:14px;padding:0 2px;';
    previewCol.appendChild(gridMeta);

    const cssPanel = document.createElement('div');
    cssPanel.className = 'br-css-panel';

    const cssHeader = document.createElement('div');
    cssHeader.className = 'br-css-header';
    const cssTitle = document.createElement('span');
    cssTitle.textContent = 'Generated CSS & Blueprint';
    cssTitle.style.cssText = 'font-weight:700;font-size:14px;';
    cssHeader.appendChild(cssTitle);
    cssPanel.appendChild(cssHeader);

    const formatWrap = document.createElement('div');
    formatWrap.className = 'visual-control select-control';
    formatWrap.style.marginBottom = '12px';

    const formatLbl = document.createElement('label');
    formatLbl.htmlFor = 'grid-output-format';
    formatLbl.textContent = 'Output Format';
    formatLbl.style.cssText =
      'display:block;font-size:12px;font-weight:600;margin-bottom:4px;';

    const formatSelect = document.createElement('select');
    formatSelect.className = 'visual-select';
    formatSelect.id = 'grid-output-format';
    formatSelect.style.width = '100%';
    [
      'Complete CSS with Item Placement',
      'Container CSS Only',
      'HTML and CSS Blueprint',
    ].forEach((fmt) => {
      const o = document.createElement('option');
      o.value = fmt;
      o.textContent = fmt;
      if (fmt === outputFormat) o.selected = true;
      formatSelect.appendChild(o);
    });

    formatWrap.appendChild(formatLbl);
    formatWrap.appendChild(formatSelect);
    cssPanel.appendChild(formatWrap);

    const cssOutPre = document.createElement('pre');
    cssOutPre.className = 'br-css-output';
    cssOutPre.style.cssText =
      'white-space:pre-wrap;word-break:break-all;overflow-x:auto;max-width:100%;box-sizing:border-box;max-height:340px;';
    cssPanel.appendChild(cssOutPre);

    const cssActions = document.createElement('div');
    cssActions.style.cssText =
      'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;';

    const copyCssBtn = document.createElement('button');
    copyCssBtn.type = 'button';
    copyCssBtn.className = 'btn btn-primary btn-sm';
    copyCssBtn.id = 'grid-copy-css';
    copyCssBtn.textContent = 'Copy CSS';
    copyCssBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(cssOutPre.textContent);
        const orig = copyCssBtn.textContent;
        copyCssBtn.textContent = 'Copied!';
        setTimeout(() => {
          copyCssBtn.textContent = orig;
        }, 1400);
      } catch {}
    };

    const copyHtmlBtn = document.createElement('button');
    copyHtmlBtn.type = 'button';
    copyHtmlBtn.className = 'btn btn-sm';
    copyHtmlBtn.id = 'grid-copy-html';
    copyHtmlBtn.textContent = 'Copy HTML';
    copyHtmlBtn.onclick = async () => {
      try {
        const effItems = getEffectiveItems();
        const htmlItems = effItems
          .map(
            (it, idx) =>
              `  <div class="grid-item grid-item-${idx + 1}">${it.text || `Item ${idx + 1}`}</div>`,
          )
          .join('\n');
        const markup = `<div class="grid-container">\n${htmlItems}\n</div>`;
        await navigator.clipboard.writeText(markup);
        const orig = copyHtmlBtn.textContent;
        copyHtmlBtn.textContent = 'Copied HTML!';
        setTimeout(() => {
          copyHtmlBtn.textContent = orig;
        }, 1400);
      } catch {}
    };

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-sm';
    resetBtn.id = 'grid-reset-defaults';
    resetBtn.textContent = 'Reset Defaults';

    cssActions.appendChild(copyCssBtn);
    cssActions.appendChild(copyHtmlBtn);
    cssActions.appendChild(resetBtn);
    cssPanel.appendChild(cssActions);
    previewCol.appendChild(cssPanel);

    // Synchronized range + number input builder
    const createSyncedNum = ({
      id,
      label,
      min,
      max,
      step = 1,
      value,
      unit = '',
      onChange,
    }) => {
      const wrap = document.createElement('div');
      wrap.className = 'visual-control slider-control';
      wrap.style.marginBottom = '14px';

      const labelEl = document.createElement('label');
      labelEl.htmlFor = `grid-${id}-slider`;
      labelEl.innerHTML = `<span>${label}</span>${unit ? `<span class="control-unit">${unit}</span>` : ''}`;

      const inputRow = document.createElement('div');
      inputRow.className = 'slider-input-row';

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.id = `grid-${id}-slider`;
      slider.min = String(min);
      slider.max = String(max);
      slider.step = String(step);
      slider.value = String(value);
      slider.setAttribute('aria-label', `${label} slider`);

      const numInput = document.createElement('input');
      numInput.type = 'number';
      numInput.id = `grid-${id}-num`;
      numInput.min = String(min);
      numInput.max = String(max);
      numInput.step = String(step);
      numInput.value = String(value);
      numInput.setAttribute('aria-label', `${label} numeric input`);

      const apply = (raw) => {
        let v = Number(raw);
        if (Number.isNaN(v)) return;
        v = Math.min(max, Math.max(min, v));
        slider.value = String(v);
        numInput.value = String(v);
        onChange(v);
      };
      slider.oninput = () => apply(slider.value);
      numInput.oninput = () => apply(numInput.value);

      inputRow.appendChild(slider);
      inputRow.appendChild(numInput);
      wrap.appendChild(labelEl);
      wrap.appendChild(inputRow);

      return {
        wrap,
        setValue: (val) => {
          slider.value = String(val);
          numInput.value = String(val);
        },
      };
    };

    // Render preview cells & items
    const renderPreview = () => {
      previewContainer.innerHTML = '';
      previewContainer.style.gridTemplateColumns = getColumnsCss();
      previewContainer.style.gridTemplateRows = getRowsCss();
      previewContainer.style.rowGap = `${rowGap}px`;
      previewContainer.style.columnGap = `${colGap}px`;
      previewContainer.style.gap = getGapCss();
      previewContainer.style.justifyContent = justifyContent;
      previewContainer.style.alignItems = alignItems;
      previewContainer.style.justifyItems = justifyItems;
      previewContainer.style.alignContent = alignContent;
      previewContainer.style.gridAutoFlow = autoFlow;

      const effItems = getEffectiveItems();
      const totalCells = cols * rows;

      gridMeta.innerHTML = `
        <span>Grid: <strong>${cols} cols × ${rows} rows</strong> (${totalCells} cells)</span>
        <span>Placed Items: <strong>${effItems.length}</strong> (Mode: <em>${mode === 'autofill' ? 'Auto-fill' : 'Custom Placement'}</em>)</span>
      `;

      // In custom mode, render subtle non-participating empty track guides for cells
      if (mode === 'custom') {
        for (let r = 1; r <= rows; r++) {
          for (let c = 1; c <= cols; c++) {
            const cellGuide = document.createElement('div');
            cellGuide.className = 'grid-cell-guide';
            cellGuide.setAttribute('aria-hidden', 'true');
            cellGuide.style.cssText = `grid-column:${c};grid-row:${r};border:1px dashed rgba(255,255,255,0.12);border-radius:6px;pointer-events:none;min-height:48px;box-sizing:border-box;`;
            previewContainer.appendChild(cellGuide);
          }
        }
      }

      effItems.forEach((it, idx) => {
        const div = document.createElement('div');
        div.className = 'grid-preview-item';
        div.dataset.itemIndex = String(idx);
        const isSelected = mode === 'custom' && idx === activeItemIdx;
        const isSpanning =
          (it.colSpan && it.colSpan > 1) || (it.rowSpan && it.rowSpan > 1);

        div.style.cssText = `background:linear-gradient(135deg,#a31c1b,#d12f2f);color:#fff;padding:12px 14px;border-radius:6px;font-weight:700;font-size:13px;display:flex;flex-direction:column;align-items:center;justify-content:center;border:2px solid ${isSelected ? '#ffffff' : isSpanning ? '#fbbf24' : '#fca5a5'};cursor:pointer;box-sizing:border-box;min-height:48px;user-select:none;transition:border-color 0.15s ease;z-index:1;`;

        if (mode === 'custom') {
          const effectiveColStart = Math.min(it.colStart || 1, cols);
          const effectiveColSpan = Math.min(
            it.colSpan || 1,
            Math.max(1, cols - effectiveColStart + 1),
          );
          const effectiveRowStart = Math.min(it.rowStart || 1, rows);
          const effectiveRowSpan = Math.min(
            it.rowSpan || 1,
            Math.max(1, rows - effectiveRowStart + 1),
          );

          if (it.colSpan !== undefined && it.colSpan > 1) {
            div.style.gridColumn = `${effectiveColStart} / span ${effectiveColSpan}`;
          } else if (it.colStart !== undefined) {
            div.style.gridColumn = String(effectiveColStart);
          }

          if (it.rowSpan !== undefined && it.rowSpan > 1) {
            div.style.gridRow = `${effectiveRowStart} / span ${effectiveRowSpan}`;
          } else if (it.rowStart !== undefined) {
            div.style.gridRow = String(effectiveRowStart);
          }

          if (it.alignSelf && it.alignSelf !== 'auto') {
            div.style.alignSelf = it.alignSelf;
          }
          if (it.justifySelf && it.justifySelf !== 'auto') {
            div.style.justifySelf = it.justifySelf;
          }
        }

        const labelSpan = document.createElement('span');
        labelSpan.textContent = it.text || `Item ${idx + 1}`;
        div.appendChild(labelSpan);

        if (isSpanning && mode === 'custom') {
          const badge = document.createElement('span');
          badge.style.cssText =
            'font-size:10px;opacity:0.9;font-weight:normal;margin-top:2px;';
          badge.textContent = `[${it.colSpan || 1}c × ${it.rowSpan || 1}r]`;
          div.appendChild(badge);
        }

        div.onclick = () => {
          if (mode === 'custom') {
            activeItemIdx = idx;
            renderItemControls();
          }
          renderPreview();
        };

        previewContainer.appendChild(div);
      });
    };

    // Update Output CSS and HTML
    const updateGrid = () => {
      renderPreview();

      const effItems = getEffectiveItems();
      const currentConfig = {
        columns: getColumnsCss(),
        rows: getRowsCss(),
        gap: getGapCss(),
        justifyContent,
        alignItems,
        justifyItems,
        alignContent,
        autoFlow,
        items: effItems,
      };

      const { css, html } = buildGridCss(currentConfig);
      let out = css;
      if (outputFormat === 'Container CSS Only') {
        out = css.split('\n\n')[0];
      } else if (outputFormat === 'HTML and CSS Blueprint') {
        out = `<!-- HTML -->\n${html}\n\n/* CSS */\n${css}`;
      }

      cssOutPre.textContent = out;
      syncOutput(out, currentConfig);
    };

    // Left Column: Grid Mode Toggle (Auto-fill vs Custom Placement)
    const modeWrap = document.createElement('div');
    modeWrap.style.cssText =
      'margin-bottom:14px;padding:12px;background:var(--panel-alt);border:1px solid var(--line);border-radius:8px;';
    const modeHeader = document.createElement('div');
    modeHeader.style.cssText =
      'font-weight:700;font-size:12px;margin-bottom:8px;color:var(--text);display:flex;justify-content:space-between;align-items:center;';
    modeHeader.innerHTML =
      '<span>Grid Population Mode</span><span style="font-size:11px;font-weight:normal;color:var(--muted);">Switch between auto-fill and manual placement</span>';
    modeWrap.appendChild(modeHeader);

    const modeBtnGroup = document.createElement('div');
    modeBtnGroup.style.cssText = 'display:flex;gap:8px;';

    const customModeBtn = document.createElement('button');
    customModeBtn.type = 'button';
    customModeBtn.id = 'grid-mode-custom';
    customModeBtn.className = 'btn btn-sm btn-primary';
    customModeBtn.textContent = 'Custom Placement';

    const autofillModeBtn = document.createElement('button');
    autofillModeBtn.type = 'button';
    autofillModeBtn.id = 'grid-mode-autofill';
    autofillModeBtn.className = 'btn btn-sm';
    autofillModeBtn.textContent = 'Auto-fill Grid';

    const updateModeButtons = () => {
      if (mode === 'autofill') {
        autofillModeBtn.className = 'btn btn-sm btn-primary';
        customModeBtn.className = 'btn btn-sm';
        itemSection.style.display = 'none';
      } else {
        customModeBtn.className = 'btn btn-sm btn-primary';
        autofillModeBtn.className = 'btn btn-sm';
        itemSection.style.display = 'block';
      }
    };

    customModeBtn.onclick = () => {
      mode = 'custom';
      updateModeButtons();
      renderItemControls();
      updateGrid();
    };

    autofillModeBtn.onclick = () => {
      mode = 'autofill';
      updateModeButtons();
      updateGrid();
    };

    modeBtnGroup.appendChild(customModeBtn);
    modeBtnGroup.appendChild(autofillModeBtn);
    modeWrap.appendChild(modeBtnGroup);
    controlsCol.appendChild(modeWrap);

    // Left Column: Container Controls Section
    const containerWrap = document.createElement('div');
    containerWrap.className = 'grid-container-controls';
    containerWrap.style.cssText =
      'margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid var(--line);';

    const containerTitle = document.createElement('div');
    containerTitle.style.cssText =
      'font-weight:700;font-size:13px;margin-bottom:12px;';
    containerTitle.textContent = 'Grid Container Properties';
    containerWrap.appendChild(containerTitle);

    // Columns Slider
    const ctrlCols = createSyncedNum({
      id: 'cols',
      label: 'Column Count',
      min: 1,
      max: 12,
      value: cols,
      onChange: (v) => {
        cols = v;
        updateGrid();
      },
    });
    containerWrap.appendChild(ctrlCols.wrap);

    // Column Track Sizing Type
    containerWrap.appendChild(
      createSelectControl({
        id: 'grid-col-track-type',
        label: 'Column Track Sizing',
        options: [
          { value: '1fr', label: 'Fractional (1fr each)' },
          { value: 'auto', label: 'Auto (auto)' },
          { value: '100px', label: 'Pixels (100px each)' },
          { value: '120px', label: 'Pixels (120px each)' },
          { value: '150px', label: 'Pixels (150px each)' },
          { value: '25%', label: 'Percentage (25% each)' },
          { value: 'minmax(100px, 1fr)', label: 'minmax(100px, 1fr)' },
          { value: 'custom', label: 'Custom Definition…' },
        ],
        value: colTrackType,
        onChange: (v) => {
          colTrackType = v;
          customColWrap.style.display = v === 'custom' ? 'block' : 'none';
          updateGrid();
        },
      }),
    );

    // Custom Column Track Input
    const customColWrap = document.createElement('div');
    customColWrap.style.cssText = 'margin:-4px 0 14px;display:none;';
    const customColInput = document.createElement('input');
    customColInput.type = 'text';
    customColInput.id = 'grid-custom-cols';
    customColInput.placeholder = 'e.g. 200px 1fr 2fr';
    customColInput.style.cssText =
      'width:100%;padding:6px 8px;font-size:12px;border-radius:4px;border:1px solid var(--line);background:var(--panel-alt);color:var(--text);font-family:monospace;box-sizing:border-box;';
    customColInput.oninput = () => {
      customColTrack = customColInput.value;
      updateGrid();
    };
    customColWrap.appendChild(customColInput);
    containerWrap.appendChild(customColWrap);

    // Rows Slider
    const ctrlRows = createSyncedNum({
      id: 'rows',
      label: 'Row Count',
      min: 1,
      max: 8,
      value: rows,
      onChange: (v) => {
        rows = v;
        updateGrid();
      },
    });
    containerWrap.appendChild(ctrlRows.wrap);

    // Row Track Sizing Type
    containerWrap.appendChild(
      createSelectControl({
        id: 'grid-row-track-type',
        label: 'Row Track Sizing',
        options: [
          { value: '1fr', label: 'Fractional (1fr each)' },
          { value: 'auto', label: 'Auto (auto)' },
          { value: '80px', label: 'Pixels (80px each)' },
          { value: '100px', label: 'Pixels (100px each)' },
          { value: 'minmax(60px, auto)', label: 'minmax(60px, auto)' },
          { value: 'custom', label: 'Custom Definition…' },
        ],
        value: rowTrackType,
        onChange: (v) => {
          rowTrackType = v;
          customRowWrap.style.display = v === 'custom' ? 'block' : 'none';
          updateGrid();
        },
      }),
    );

    // Custom Row Track Input
    const customRowWrap = document.createElement('div');
    customRowWrap.style.cssText = 'margin:-4px 0 14px;display:none;';
    const customRowInput = document.createElement('input');
    customRowInput.type = 'text';
    customRowInput.id = 'grid-custom-rows';
    customRowInput.placeholder = 'e.g. 80px auto 1fr';
    customRowInput.style.cssText =
      'width:100%;padding:6px 8px;font-size:12px;border-radius:4px;border:1px solid var(--line);background:var(--panel-alt);color:var(--text);font-family:monospace;box-sizing:border-box;';
    customRowInput.oninput = () => {
      customRowTrack = customRowInput.value;
      updateGrid();
    };
    customRowWrap.appendChild(customRowInput);
    containerWrap.appendChild(customRowWrap);

    // Independent Row Gap Slider
    const ctrlRowGap = createSyncedNum({
      id: 'row-gap',
      label: 'Row Gap',
      min: 0,
      max: 64,
      value: rowGap,
      unit: 'px',
      onChange: (v) => {
        rowGap = v;
        updateGrid();
      },
    });
    containerWrap.appendChild(ctrlRowGap.wrap);

    // Independent Column Gap Slider
    const ctrlColGap = createSyncedNum({
      id: 'col-gap',
      label: 'Column Gap',
      min: 0,
      max: 64,
      value: colGap,
      unit: 'px',
      onChange: (v) => {
        colGap = v;
        updateGrid();
      },
    });
    containerWrap.appendChild(ctrlColGap.wrap);

    // Collapsible Advanced Container Alignment
    const advContainerDetails = document.createElement('details');
    advContainerDetails.className = 'visual-control-group';
    advContainerDetails.open = true;
    advContainerDetails.style.cssText =
      'margin:10px 0 4px;padding:8px 12px;background:var(--panel-alt);border:1px solid var(--line);border-radius:6px;';
    const advContainerSummary = document.createElement('summary');
    advContainerSummary.style.cssText =
      'font-size:12px;font-weight:600;cursor:pointer;user-select:none;color:var(--text);';
    advContainerSummary.textContent = 'Advanced Alignment & Auto-Flow';
    advContainerDetails.appendChild(advContainerSummary);

    const advContainerContent = document.createElement('div');
    advContainerContent.style.marginTop = '10px';

    advContainerContent.appendChild(
      createSelectControl({
        id: 'grid-justify-items',
        label: 'justify-items',
        options: [
          { value: 'stretch', label: 'stretch' },
          { value: 'start', label: 'start' },
          { value: 'center', label: 'center' },
          { value: 'end', label: 'end' },
        ],
        value: justifyItems,
        onChange: (v) => {
          justifyItems = v;
          updateGrid();
        },
      }),
    );

    advContainerContent.appendChild(
      createSelectControl({
        id: 'grid-align-items',
        label: 'align-items',
        options: [
          { value: 'stretch', label: 'stretch' },
          { value: 'start', label: 'start' },
          { value: 'center', label: 'center' },
          { value: 'end', label: 'end' },
        ],
        value: alignItems,
        onChange: (v) => {
          alignItems = v;
          updateGrid();
        },
      }),
    );

    advContainerContent.appendChild(
      createSelectControl({
        id: 'grid-justify-content',
        label: 'justify-content',
        options: [
          { value: 'stretch', label: 'stretch' },
          { value: 'start', label: 'start' },
          { value: 'center', label: 'center' },
          { value: 'end', label: 'end' },
          { value: 'space-between', label: 'space-between' },
          { value: 'space-around', label: 'space-around' },
          { value: 'space-evenly', label: 'space-evenly' },
        ],
        value: justifyContent,
        onChange: (v) => {
          justifyContent = v;
          updateGrid();
        },
      }),
    );

    advContainerContent.appendChild(
      createSelectControl({
        id: 'grid-align-content',
        label: 'align-content',
        options: [
          { value: 'stretch', label: 'stretch' },
          { value: 'start', label: 'start' },
          { value: 'center', label: 'center' },
          { value: 'end', label: 'end' },
          { value: 'space-between', label: 'space-between' },
          { value: 'space-around', label: 'space-around' },
          { value: 'space-evenly', label: 'space-evenly' },
        ],
        value: alignContent,
        onChange: (v) => {
          alignContent = v;
          updateGrid();
        },
      }),
    );

    advContainerContent.appendChild(
      createSelectControl({
        id: 'grid-auto-flow',
        label: 'grid-auto-flow',
        options: [
          { value: 'row', label: 'row' },
          { value: 'column', label: 'column' },
          { value: 'row dense', label: 'row dense' },
          { value: 'column dense', label: 'column dense' },
        ],
        value: autoFlow,
        onChange: (v) => {
          autoFlow = v;
          updateGrid();
        },
      }),
    );

    advContainerDetails.appendChild(advContainerContent);
    containerWrap.appendChild(advContainerDetails);
    controlsCol.appendChild(containerWrap);

    // Left Column: Item Controls Section (Custom Placement Mode)
    const itemSection = document.createElement('div');
    itemSection.className = 'grid-item-controls-section';
    const itemHeader = document.createElement('div');
    itemHeader.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;gap:6px;flex-wrap:wrap;';
    const itemTitle = document.createElement('span');
    itemTitle.style.cssText = 'font-weight:700;font-size:13px;';
    itemTitle.textContent = 'Custom Item Placement';

    const itemBtns = document.createElement('div');
    itemBtns.style.cssText = 'display:flex;gap:6px;';
    const addItemBtn = document.createElement('button');
    addItemBtn.type = 'button';
    addItemBtn.className = 'btn btn-sm btn-primary';
    addItemBtn.id = 'grid-add-item';
    addItemBtn.textContent = '+ Add Item';

    const removeItemBtn = document.createElement('button');
    removeItemBtn.type = 'button';
    removeItemBtn.className = 'btn btn-sm';
    removeItemBtn.id = 'grid-remove-item';
    removeItemBtn.textContent = '− Remove';

    itemBtns.appendChild(addItemBtn);
    itemBtns.appendChild(removeItemBtn);
    itemHeader.appendChild(itemTitle);
    itemHeader.appendChild(itemBtns);
    itemSection.appendChild(itemHeader);

    const itemTabs = document.createElement('div');
    itemTabs.id = 'grid-item-tabs';
    itemTabs.style.cssText =
      'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;';
    itemSection.appendChild(itemTabs);

    const activeItemWrap = document.createElement('div');
    activeItemWrap.id = 'grid-active-item-controls';
    itemSection.appendChild(activeItemWrap);
    controlsCol.appendChild(itemSection);

    const renderItemControls = () => {
      itemTabs.innerHTML = '';
      customItems.forEach((_, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `btn btn-sm${i === activeItemIdx ? ' btn-primary' : ''}`;
        btn.textContent = `Item ${i + 1}`;
        btn.dataset.gridTab = String(i);
        btn.onclick = () => {
          activeItemIdx = i;
          renderItemControls();
          renderPreview();
        };
        itemTabs.appendChild(btn);
      });

      activeItemWrap.innerHTML = '';
      if (!customItems[activeItemIdx]) return;
      const it = customItems[activeItemIdx];

      // Item Name
      const nameWrap = document.createElement('div');
      nameWrap.className = 'visual-control';
      nameWrap.style.marginBottom = '12px';
      const nameLbl = document.createElement('label');
      nameLbl.htmlFor = 'grid-item-text';
      nameLbl.textContent = `Item ${activeItemIdx + 1} Label`;
      nameLbl.style.cssText =
        'display:block;font-size:12px;font-weight:600;margin-bottom:4px;';
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.id = 'grid-item-text';
      nameInput.value = it.text || `Item ${activeItemIdx + 1}`;
      nameInput.style.cssText =
        'width:100%;padding:6px 8px;font-size:12px;border-radius:4px;border:1px solid var(--line);background:var(--panel-alt);color:var(--text);box-sizing:border-box;';
      nameInput.oninput = () => {
        it.text = nameInput.value;
        updateGrid();
      };
      nameWrap.appendChild(nameLbl);
      nameWrap.appendChild(nameInput);
      activeItemWrap.appendChild(nameWrap);

      // Column Start Slider
      activeItemWrap.appendChild(
        createSyncedNum({
          id: 'item-col-start',
          label: `Item ${activeItemIdx + 1} Column Start`,
          min: 1,
          max: 12,
          value: it.colStart || 1,
          onChange: (v) => {
            it.colStart = v;
            updateGrid();
          },
        }).wrap,
      );

      // Column Span Slider
      activeItemWrap.appendChild(
        createSyncedNum({
          id: 'item-col-span',
          label: `Item ${activeItemIdx + 1} Column Span`,
          min: 1,
          max: 12,
          value: it.colSpan || 1,
          onChange: (v) => {
            it.colSpan = v;
            updateGrid();
          },
        }).wrap,
      );

      // Row Start Slider
      activeItemWrap.appendChild(
        createSyncedNum({
          id: 'item-row-start',
          label: `Item ${activeItemIdx + 1} Row Start`,
          min: 1,
          max: 8,
          value: it.rowStart || 1,
          onChange: (v) => {
            it.rowStart = v;
            updateGrid();
          },
        }).wrap,
      );

      // Row Span Slider
      activeItemWrap.appendChild(
        createSyncedNum({
          id: 'item-row-span',
          label: `Item ${activeItemIdx + 1} Row Span`,
          min: 1,
          max: 8,
          value: it.rowSpan || 1,
          onChange: (v) => {
            it.rowSpan = v;
            updateGrid();
          },
        }).wrap,
      );

      // Collapsible Item Alignment
      const itemAlignDetails = document.createElement('details');
      itemAlignDetails.className = 'visual-control-group';
      itemAlignDetails.open = true;
      itemAlignDetails.style.cssText =
        'margin:10px 0 4px;padding:8px 12px;background:var(--panel-alt);border:1px solid var(--line);border-radius:6px;';
      const itemAlignSummary = document.createElement('summary');
      itemAlignSummary.style.cssText =
        'font-size:12px;font-weight:600;cursor:pointer;user-select:none;color:var(--text);';
      itemAlignSummary.textContent = `Item ${activeItemIdx + 1} Self Alignment`;
      itemAlignDetails.appendChild(itemAlignSummary);

      const itemAlignContent = document.createElement('div');
      itemAlignContent.style.marginTop = '10px';

      itemAlignContent.appendChild(
        createSelectControl({
          id: 'grid-item-align-self',
          label: `Item ${activeItemIdx + 1} align-self`,
          options: [
            { value: 'auto', label: 'auto' },
            { value: 'start', label: 'start' },
            { value: 'center', label: 'center' },
            { value: 'end', label: 'end' },
            { value: 'stretch', label: 'stretch' },
          ],
          value: it.alignSelf || 'auto',
          onChange: (v) => {
            it.alignSelf = v;
            updateGrid();
          },
        }),
      );

      itemAlignContent.appendChild(
        createSelectControl({
          id: 'grid-item-justify-self',
          label: `Item ${activeItemIdx + 1} justify-self`,
          options: [
            { value: 'auto', label: 'auto' },
            { value: 'start', label: 'start' },
            { value: 'center', label: 'center' },
            { value: 'end', label: 'end' },
            { value: 'stretch', label: 'stretch' },
          ],
          value: it.justifySelf || 'auto',
          onChange: (v) => {
            it.justifySelf = v;
            updateGrid();
          },
        }),
      );

      itemAlignDetails.appendChild(itemAlignContent);
      activeItemWrap.appendChild(itemAlignDetails);
    };

    addItemBtn.onclick = () => {
      const nextId = customItems.length + 1;
      const nextCol = (customItems.length % cols) + 1;
      const nextRow = Math.floor(customItems.length / cols) + 1;
      customItems.push({
        id: nextId,
        text: `Item ${nextId}`,
        colStart: nextCol,
        colSpan: 1,
        rowStart: nextRow,
        rowSpan: 1,
        alignSelf: 'auto',
        justifySelf: 'auto',
      });
      activeItemIdx = customItems.length - 1;
      renderItemControls();
      updateGrid();
    };

    removeItemBtn.onclick = () => {
      if (customItems.length <= 1) return;
      customItems.splice(activeItemIdx, 1);
      if (activeItemIdx >= customItems.length) {
        activeItemIdx = customItems.length - 1;
      }
      renderItemControls();
      updateGrid();
    };

    formatSelect.onchange = () => {
      outputFormat = formatSelect.value;
      updateGrid();
    };

    resetBtn.onclick = () => {
      mode = 'custom';
      cols = 3;
      rows = 2;
      colGap = 16;
      rowGap = 16;
      colTrackType = '1fr';
      rowTrackType = '1fr';
      customColTrack = '';
      customRowTrack = '';
      justifyContent = 'stretch';
      alignItems = 'stretch';
      justifyItems = 'stretch';
      alignContent = 'stretch';
      autoFlow = 'row';
      outputFormat = 'Complete CSS with Item Placement';
      activeItemIdx = 0;

      customItems = [
        {
          id: 1,
          text: 'Item 1',
          colStart: 1,
          colSpan: 1,
          rowStart: 1,
          rowSpan: 1,
          alignSelf: 'auto',
          justifySelf: 'auto',
        },
        {
          id: 2,
          text: 'Item 2',
          colStart: 2,
          colSpan: 1,
          rowStart: 1,
          rowSpan: 1,
          alignSelf: 'auto',
          justifySelf: 'auto',
        },
        {
          id: 3,
          text: 'Item 3',
          colStart: 3,
          colSpan: 1,
          rowStart: 1,
          rowSpan: 1,
          alignSelf: 'auto',
          justifySelf: 'auto',
        },
        {
          id: 4,
          text: 'Item 4',
          colStart: 1,
          colSpan: 1,
          rowStart: 2,
          rowSpan: 1,
          alignSelf: 'auto',
          justifySelf: 'auto',
        },
        {
          id: 5,
          text: 'Item 5',
          colStart: 2,
          colSpan: 1,
          rowStart: 2,
          rowSpan: 1,
          alignSelf: 'auto',
          justifySelf: 'auto',
        },
        {
          id: 6,
          text: 'Item 6',
          colStart: 3,
          colSpan: 1,
          rowStart: 2,
          rowSpan: 1,
          alignSelf: 'auto',
          justifySelf: 'auto',
        },
      ];

      ctrlCols.setValue(cols);
      ctrlRows.setValue(rows);
      ctrlColGap.setValue(colGap);
      ctrlRowGap.setValue(rowGap);
      formatSelect.value = outputFormat;
      customColInput.value = '';
      customRowInput.value = '';
      customColWrap.style.display = 'none';
      customRowWrap.style.display = 'none';

      updateModeButtons();
      renderItemControls();
      updateGrid();
    };

    updateModeButtons();
    renderItemControls();
    updateGrid();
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

  // ── 9. QR Code Generator ─────────────────────────────────────────
  else if (tool.id === 'qr-generator') {
    wrapper.classList.add('qr-workspace');
    const defaults = {
      mode: 'url',
      size: 512,
      ec: 'M',
      dark: '#000000',
      light: '#ffffff',
      margin: 4,
    };
    const state = {
      ...defaults,
      viewSource: false,
      isStale: false,
      lastPngUrl: '',
      lastPngBytes: null,
      lastSvg: '',
    };
    let revision = 0;

    const addSectionHeading = (num, title) => {
      const h = document.createElement('div');
      h.className = 'qr-section-heading';
      h.textContent = `${num}. ${title}`;
      controlsCol.appendChild(h);
    };

    addSectionHeading(1, 'Choose content type');

    const formWrap = document.createElement('div');
    formWrap.className = 'qr-fields-wrap';

    const modeSelect = createSelectControl({
      id: 'qr-mode',
      label: 'Data Type',
      options: [
        { value: 'url', label: 'Website URL' },
        { value: 'text', label: 'Plain Text' },
        { value: 'wifi', label: 'Wi-Fi Credentials' },
        { value: 'email', label: 'Email' },
        { value: 'phone', label: 'Phone Number' },
        { value: 'sms', label: 'SMS' },
        { value: 'vcard', label: 'Contact Card (vCard)' },
      ],
      value: state.mode,
      onChange: (val) => {
        state.mode = val;
        renderFields();
        markStale();
      },
    });
    controlsCol.appendChild(modeSelect);

    addSectionHeading(2, 'Enter content');
    controlsCol.appendChild(formWrap);

    const defaultFields = () => ({
      url: { text: tool.example },
      text: { text: 'Hello from DevForge!' },
      wifi: { ssid: '', password: '', encryption: 'WPA', hidden: false },
      email: { email: '', subject: '', body: '' },
      phone: { phone: '' },
      sms: { phone: '', message: '' },
      vcard: {
        firstName: '',
        lastName: '',
        phone: '',
        email: '',
        org: '',
        url: '',
      },
    });
    let fieldValues = defaultFields();

    const makeInput = (
      label,
      key,
      placeholder = '',
      type = 'text',
      helper = '',
    ) => {
      const wrap = document.createElement('div');
      wrap.className = 'qr-field';
      const id = `qr-field-${state.mode}-${key}`;
      const lbl = document.createElement('label');
      lbl.htmlFor = id;
      lbl.textContent = label;
      const inp =
        type === 'textarea'
          ? document.createElement('textarea')
          : document.createElement('input');
      inp.id = id;
      if (type !== 'textarea') inp.type = type;
      if (label.endsWith(' *')) inp.required = true;
      inp.placeholder = placeholder;
      inp.value = fieldValues[state.mode][key] || '';
      inp.oninput = () => {
        fieldValues[state.mode][key] = inp.value;
        markStale();
      };
      wrap.append(lbl, inp);
      if (helper) {
        const help = document.createElement('small');
        help.className = 'qr-helper';
        help.id = id + '-help';
        help.textContent = helper;
        inp.setAttribute('aria-describedby', help.id);
        wrap.appendChild(help);
      }
      return wrap;
    };

    const renderFields = () => {
      formWrap.innerHTML = '';
      if (state.mode === 'url') {
        formWrap.appendChild(
          makeInput(
            'Website URL *',
            'text',
            'https://example.com',
            'url',
            'Enter the website you want people to open when they scan your QR code.',
          ),
        );
      } else if (state.mode === 'text') {
        formWrap.appendChild(
          makeInput(
            'Plain Text *',
            'text',
            'Enter text to encode...',
            'textarea',
          ),
        );
      } else if (state.mode === 'wifi') {
        formWrap.appendChild(
          makeInput('Network Name (SSID) *', 'ssid', 'MyWiFiNetwork'),
        );
        const passwordField = makeInput(
          'Password',
          'password',
          'Wi-Fi password',
          'password',
        );
        const passwordInput = passwordField.querySelector('input');
        passwordInput.disabled = fieldValues.wifi.encryption === 'nopass';
        formWrap.appendChild(passwordField);
        formWrap.appendChild(
          createSelectControl({
            id: 'qr-wifi-sec',
            label: 'Security',
            options: [
              { value: 'WPA', label: 'WPA / WPA2 / WPA3' },
              { value: 'WEP', label: 'WEP' },
              { value: 'nopass', label: 'No Password (Open)' },
            ],
            value: fieldValues.wifi.encryption,
            onChange: (v) => {
              fieldValues.wifi.encryption = v;
              passwordInput.disabled = v === 'nopass';
              markStale();
            },
          }),
        );
        const hiddenNetwork = document.createElement('label');
        hiddenNetwork.className = 'opt-checkbox';
        const hiddenCheckbox = document.createElement('input');
        hiddenCheckbox.type = 'checkbox';
        hiddenCheckbox.checked = fieldValues.wifi.hidden;
        hiddenCheckbox.onchange = () => {
          fieldValues.wifi.hidden = hiddenCheckbox.checked;
          markStale();
        };
        hiddenNetwork.append(hiddenCheckbox, ' Hidden network');
        formWrap.appendChild(hiddenNetwork);
      } else if (state.mode === 'email') {
        formWrap.appendChild(
          makeInput('Email Address *', 'email', 'name@example.com', 'email'),
        );
        formWrap.appendChild(
          makeInput('Subject (optional)', 'subject', 'Hello'),
        );
        formWrap.appendChild(
          makeInput('Body (optional)', 'body', 'Message...', 'textarea'),
        );
      } else if (state.mode === 'phone') {
        formWrap.appendChild(
          makeInput('Phone Number *', 'phone', '+15551234567', 'tel'),
        );
      } else if (state.mode === 'sms') {
        formWrap.appendChild(
          makeInput('Phone Number *', 'phone', '+15551234567', 'tel'),
        );
        formWrap.appendChild(
          makeInput('Message (optional)', 'message', 'SMS text...', 'textarea'),
        );
      } else if (state.mode === 'vcard') {
        formWrap.appendChild(makeInput('First Name', 'firstName', 'Ada'));
        formWrap.appendChild(makeInput('Last Name', 'lastName', 'Lovelace'));
        formWrap.appendChild(
          makeInput('Phone', 'phone', '+15551234567', 'tel'),
        );
        formWrap.appendChild(
          makeInput('Email', 'email', 'ada@example.com', 'email'),
        );
        formWrap.appendChild(
          makeInput('Organization', 'org', 'Analytical Engine'),
        );
        formWrap.appendChild(
          makeInput('Website', 'url', 'https://example.com', 'url'),
        );
      }
    };
    renderFields();

    addSectionHeading(3, 'Customize QR code');

    const sizeCtrl = createSelectControl({
      id: 'qr-size',
      label: 'Image Size',
      options: [
        { value: '128', label: '128 × 128 px' },
        { value: '256', label: '256 × 256 px' },
        { value: '512', label: '512 × 512 px' },
        { value: '1024', label: '1024 × 1024 px' },
      ],
      value: String(state.size),
      onChange: (v) => {
        state.size = Number(v);
        markStale();
      },
    });
    const ecCtrl = createSelectControl({
      id: 'qr-ec',
      label: 'Error Correction',
      options: [
        { value: 'L', label: 'L — Low (7%)' },
        { value: 'M', label: 'M — Standard (15%)' },
        { value: 'Q', label: 'Q — High (25%)' },
        { value: 'H', label: 'H — Ultra (30%)' },
      ],
      value: state.ec,
      onChange: (v) => {
        state.ec = v;
        markStale();
      },
    });
    const darkCtrl = createColorControl({
      id: 'qr-dark',
      label: 'Foreground',
      value: state.dark,
      onChange: (v) => {
        state.dark = v;
        markStale();
      },
    });
    const lightCtrl = createColorControl({
      id: 'qr-light',
      label: 'Background',
      value: state.light,
      onChange: (v) => {
        state.light = v;
        markStale();
      },
    });
    const marginCtrl = createSliderControl({
      id: 'qr-margin',
      label: 'Quiet Zone (modules)',
      min: 0,
      max: 8,
      step: 1,
      value: state.margin,
      onChange: (v) => {
        state.margin = Number(v);
        markStale();
      },
    });

    controlsCol.append(sizeCtrl, ecCtrl, darkCtrl, lightCtrl, marginCtrl);

    addSectionHeading(4, 'Generate and download');

    const btnRow = document.createElement('div');
    btnRow.className = 'qr-btn-row';
    const genBtn = document.createElement('button');
    genBtn.type = 'button';
    genBtn.className = 'primary';
    genBtn.textContent = 'Generate QR Code';
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn-secondary';
    resetBtn.textContent = 'Reset Defaults';
    const exampleBtn = document.createElement('button');
    exampleBtn.type = 'button';
    exampleBtn.className = 'btn-secondary';
    exampleBtn.textContent = 'Example';
    const importBtn = document.createElement('button');
    importBtn.type = 'button';
    importBtn.className = 'btn-secondary';
    importBtn.textContent = 'Import Text File';
    const importInput = document.createElement('input');
    importInput.type = 'file';
    importInput.hidden = true;
    importInput.accept = 'text/*,.txt,.md,.csv,.json,.xml,.yaml,.yml';
    importInput.setAttribute('aria-label', 'Import text file');
    btnRow.append(genBtn, resetBtn, exampleBtn, importBtn, importInput);
    controlsCol.appendChild(btnRow);

    // Right column: Visual QR Preview + Actions + Optional SVG Source
    previewCol.innerHTML = `
      <div class="qr-preview-panel">
        <div class="qr-preview-stage">
          <img class="qr-preview-img" alt="Generated QR Code" hidden />
          <div class="qr-empty-state">
            <strong>Your QR code will appear here</strong>
            <span>Enter your content and click Generate QR Code to get started.</span>
          </div>
        </div>
        <pre id="qr-svg-source" class="qr-svg-source" hidden><code></code></pre>
        <div class="qr-warning" hidden></div>
        <div class="qr-status" role="status" aria-live="polite">Ready</div>
        <div class="qr-actions">
          <button type="button" class="primary qr-dl-png" disabled>Download PNG</button>
          <button type="button" class="btn-secondary qr-dl-svg" disabled>Download SVG</button>
          <button type="button" class="btn-secondary qr-copy-img" disabled>Copy Image</button>
          <button type="button" class="btn-secondary qr-copy-svg" disabled>Copy SVG</button>
          <button type="button" class="btn-secondary qr-toggle-src" aria-controls="qr-svg-source" aria-expanded="false" disabled>View SVG Source</button>
          <button type="button" class="btn-secondary qr-clear" disabled>Clear</button>
        </div>
      </div>
    `;

    const imgEl = previewCol.querySelector('.qr-preview-img');
    const emptyEl = previewCol.querySelector('.qr-empty-state');
    const stageEl = previewCol.querySelector('.qr-preview-stage');
    const srcEl = previewCol.querySelector('.qr-svg-source');
    const srcCodeEl = previewCol.querySelector('.qr-svg-source code');
    const warnEl = previewCol.querySelector('.qr-warning');
    const statusEl = previewCol.querySelector('.qr-status');
    const toggleSrcBtn = previewCol.querySelector('.qr-toggle-src');
    const clearBtn = previewCol.querySelector('.qr-clear');
    const actionBtns = Array.from(
      previewCol.querySelectorAll('.qr-actions button:not(.qr-clear)'),
    );

    const setStatus = (message, kind = '') => {
      statusEl.className = kind ? 'qr-status is-' + kind : 'qr-status';
      statusEl.textContent = message;
    };

    const setActionsEnabled = (enabled) => {
      for (const b of actionBtns) b.disabled = !enabled;
      clearBtn.disabled = !state.lastPngUrl;
    };

    const showSource = (show) => {
      state.viewSource = show;
      stageEl.hidden = show;
      srcEl.hidden = !show;
      toggleSrcBtn.setAttribute('aria-expanded', String(show));
      toggleSrcBtn.textContent = show ? 'Visual Preview' : 'View SVG Source';
    };

    const markStale = () => {
      revision++;
      state.isStale = true;
      setActionsEnabled(false);
      if (state.lastPngUrl) {
        setStatus(
          'Content or settings changed — click Generate QR Code to update.',
        );
      }
    };

    const isValidHex = (value) =>
      /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim());
    const colorFields = [darkCtrl, lightCtrl].map((control) =>
      control.querySelector('input[type="text"]'),
    );
    const marginField = marginCtrl.querySelector('input[type="number"]');
    for (const field of colorFields) {
      field.addEventListener('input', () => {
        if (!isValidHex(field.value)) markStale();
      });
    }
    marginField.addEventListener('input', () => {
      if (marginField.value === '') markStale();
    });

    const generateQr = async () => {
      const request = ++revision;
      state.isStale = true;
      setActionsEnabled(false);
      try {
        if (state.mode === 'url') {
          const rawUrl = (fieldValues.url.text || '').trim();
          if (!rawUrl) throw new Error('Website URL is required.');
          let parsed;
          try {
            parsed = new URL(rawUrl);
          } catch {
            throw new Error(
              'Please enter a valid URL starting with https:// or http://.',
            );
          }
          if (
            !/^https?:\/\//i.test(rawUrl) ||
            !['http:', 'https:'].includes(parsed.protocol)
          ) {
            throw new Error('Website URL must start with https:// or http://.');
          }
        }

        const payload = buildQrPayload(state.mode, fieldValues[state.mode]);
        if (formWrap.querySelector('[type="email"]:invalid')) {
          throw new Error('Please enter a valid email address.');
        }
        if (!marginField.validity.valid || marginField.value === '') {
          throw new Error('Quiet zone must be a whole number from 0 to 8.');
        }
        if (colorFields.some((field) => !isValidHex(field.value))) {
          throw new Error('Enter a hex color such as #123 or #112233.');
        }
        const { warnings } = checkQrScannability(
          state.dark,
          state.light,
          state.margin,
        );
        const opts = {
          errorCorrectionLevel: state.ec,
          width: state.size,
          margin: state.margin,
          darkColor: state.dark,
          lightColor: state.light,
        };

        const [pngUrl, svgStr] = await Promise.all([
          qrGeneratorTool.run(payload, 'Generate QR Code', {
            ...opts,
            outputFormat: 'Data URL (PNG)',
          }),
          qrGeneratorTool.run(payload, 'Generate QR Code', {
            ...opts,
            outputFormat: 'SVG String',
          }),
        ]);

        if (request !== revision || !container.isConnected) return;
        const pngBytes = Uint8Array.from(
          atob(pngUrl.slice(pngUrl.indexOf(',') + 1)),
          (character) => character.charCodeAt(0),
        );
        // The PNG header stores image width after its signature and IHDR prefix.
        // The encoder falls back to its default scale if the modules do not fit.
        const imageWidth = new DataView(pngBytes.buffer).getUint32(16);
        if (imageWidth > opts.width) {
          throw new Error('Choose a larger image size for this QR code.');
        }
        state.lastPngBytes = pngBytes;
        state.lastPngUrl = pngUrl;
        state.lastSvg = svgStr;
        state.isStale = false;
        imgEl.src = pngUrl;
        imgEl.hidden = false;
        emptyEl.hidden = true;
        srcCodeEl.textContent = svgStr;
        warnEl.textContent = warnings.join(' ');
        warnEl.hidden = warnings.length === 0;
        setActionsEnabled(true);
        setStatus(
          `Generated ${opts.width}×${opts.width}px QR (${opts.errorCorrectionLevel} error correction)`,
          'success',
        );
      } catch (err) {
        if (request === revision && container.isConnected) {
          setStatus(err.message || 'Failed to generate QR code.', 'error');
        }
      }
    };

    genBtn.onclick = generateQr;

    const setMode = (mode) => {
      state.mode = mode;
      modeSelect.querySelector('select').value = mode;
      renderFields();
    };

    resetBtn.onclick = () => {
      Object.assign(state, defaults);
      fieldValues = defaultFields();
      setMode(defaults.mode);
      sizeCtrl.querySelector('select').value = String(defaults.size);
      ecCtrl.querySelector('select').value = defaults.ec;
      for (const [control, value] of [
        [darkCtrl, defaults.dark],
        [lightCtrl, defaults.light],
        [marginCtrl, defaults.margin],
      ]) {
        for (const input of control.querySelectorAll('input'))
          input.value = value;
      }
      showSource(false);
      generateQr();
    };

    exampleBtn.onclick = () => {
      fieldValues.url.text = tool.example;
      setMode('url');
      markStale();
    };

    importBtn.onclick = () => importInput.click();
    importInput.onchange = async () => {
      const file = importInput.files[0];
      if (!file) return;
      importInput.value = '';
      if (file.size > 5 * 1024 * 1024) {
        setStatus('Maximum file size is 5 MB.', 'error');
        return;
      }
      markStale();
      const request = revision;
      try {
        const text = await file.text();
        if (request !== revision || !container.isConnected) return;
        fieldValues.text.text = text;
        setMode('text');
        setStatus('Text imported. Generate the QR code to encode it.');
      } catch {
        if (request === revision && container.isConnected) {
          setStatus('Unable to read the selected text file.', 'error');
        }
      }
    };

    previewCol.querySelector('.qr-dl-png').onclick = () => {
      if (!state.lastPngBytes || state.isStale) return;
      downloadFile('devforge-qr.png', state.lastPngBytes, 'image/png');
    };

    previewCol.querySelector('.qr-dl-svg').onclick = () => {
      if (!state.lastSvg || state.isStale) return;
      downloadFile(
        'devforge-qr.svg',
        state.lastSvg,
        'image/svg+xml;charset=utf-8',
      );
    };

    previewCol.querySelector('.qr-copy-img').onclick = async () => {
      if (!state.lastPngBytes || state.isStale) return;
      const request = revision;
      try {
        if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
          throw new Error('Image clipboard not supported in this browser.');
        }
        const blob = new Blob([state.lastPngBytes], { type: 'image/png' });
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob }),
        ]);
        if (request === revision)
          setStatus('QR image copied to clipboard.', 'success');
      } catch {
        if (request === revision) {
          setStatus('Unable to copy image. Use Download PNG.', 'error');
        }
      }
    };

    previewCol.querySelector('.qr-copy-svg').onclick = async () => {
      if (!state.lastSvg || state.isStale) return;
      const request = revision;
      const copied = await copyToClipboard(state.lastSvg);
      if (request === revision) {
        setStatus(
          copied
            ? 'SVG source copied to clipboard.'
            : 'Unable to copy SVG source.',
          copied ? 'success' : 'error',
        );
      }
    };

    toggleSrcBtn.onclick = () => showSource(!state.viewSource);

    clearBtn.onclick = () => {
      revision++;
      state.lastPngUrl = '';
      state.lastPngBytes = null;
      state.lastSvg = '';
      state.isStale = false;
      showSource(false);
      imgEl.removeAttribute('src');
      imgEl.hidden = true;
      emptyEl.hidden = false;
      srcCodeEl.textContent = '';
      warnEl.hidden = true;
      setActionsEnabled(false);
      setStatus('Cleared.');
    };

    generateQr();
  }

  // ── 10. Password Generator ───────────────────────────────────────
  else if (tool.id === 'password') {
    wrapper.classList.add('password-workspace');
    const state = {
      length: 16,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: false,
      revealed: true,
      currentPassword: '',
      isStale: false,
    };
    let revision = 0;

    const lenWrap = document.createElement('div');
    lenWrap.className = 'visual-control slider-control';
    lenWrap.innerHTML = `
      <label for="pw-len-range"><span>Password Length</span><span class="control-unit">8–128</span></label>
      <div class="slider-input-row">
        <input type="range" id="pw-len-range" min="8" max="128" step="1" value="16" aria-label="Password length slider" />
        <input type="number" id="pw-len-num" min="8" max="128" step="1" value="16" aria-label="Password length" />
      </div>
    `;
    controlsCol.appendChild(lenWrap);

    const rangeEl = lenWrap.querySelector('#pw-len-range');
    const numEl = lenWrap.querySelector('#pw-len-num');

    const checksWrap = document.createElement('div');
    checksWrap.className = 'pw-checks';
    const makeCheck = (id, label, key) => {
      const lbl = document.createElement('label');
      lbl.className = 'pw-check-item';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = id;
      cb.checked = state[key];
      cb.onchange = () => {
        state[key] = cb.checked;
        markPwStale();
      };
      lbl.append(cb, document.createTextNode(label));
      return lbl;
    };
    checksWrap.append(
      makeCheck('pw-upper', 'Uppercase (A–Z)', 'uppercase'),
      makeCheck('pw-lower', 'Lowercase (a–z)', 'lowercase'),
      makeCheck('pw-nums', 'Numbers (0–9)', 'numbers'),
      makeCheck('pw-syms', 'Symbols (!@#$...)', 'symbols'),
      makeCheck(
        'pw-ambig',
        'Exclude ambiguous (O, 0, I, l, 1)',
        'excludeAmbiguous',
      ),
    );
    controlsCol.appendChild(checksWrap);

    const advanced = document.createElement('details');
    advanced.className = 'pw-advanced';
    advanced.innerHTML = `
      <summary>Advanced options</summary>
      <div class="qr-field">
        <label for="pw-count">Password count (1–100)</label>
        <input id="pw-count" type="number" min="1" max="100" step="1" value="1" />
      </div>
      <div class="qr-field">
        <label for="pw-excluded">Additional characters to exclude</label>
        <input id="pw-excluded" type="text" spellcheck="false" placeholder="Example: {}[]" />
      </div>
    `;
    controlsCol.appendChild(advanced);
    const countInput = advanced.querySelector('#pw-count');
    const excludedInput = advanced.querySelector('#pw-excluded');

    const btnRow = document.createElement('div');
    btnRow.className = 'qr-btn-row';
    const genBtn = document.createElement('button');
    genBtn.type = 'button';
    genBtn.className = 'primary';
    genBtn.textContent = 'Generate Password';
    const regenBtn = document.createElement('button');
    regenBtn.type = 'button';
    regenBtn.className = 'btn-secondary';
    regenBtn.textContent = 'Regenerate';
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn-secondary';
    resetBtn.textContent = 'Reset Defaults';
    btnRow.append(genBtn, regenBtn, resetBtn);
    controlsCol.appendChild(btnRow);

    previewCol.innerHTML = `
      <div class="pw-preview-panel">
        <div class="pw-output-box">
          <input type="text" class="pw-output-input" readonly spellcheck="false" aria-label="Generated password" placeholder="Click Generate Password" />
          <textarea class="pw-output-input pw-output-multiple" readonly spellcheck="false" aria-label="Generated passwords" rows="5" hidden></textarea>
          <button type="button" class="btn-secondary pw-toggle-vis">Hide</button>
        </div>
        <div class="pw-strength-badge" hidden></div>
        <div class="qr-status" role="status" aria-live="polite">Ready</div>
        <div class="qr-actions">
          <button type="button" class="primary pw-copy-btn" disabled>Copy Password</button>
          <button type="button" class="btn-secondary pw-clear-btn" disabled>Clear</button>
        </div>
      </div>
    `;

    const outInp = previewCol.querySelector('.pw-output-input');
    const bulkOutput = previewCol.querySelector('.pw-output-multiple');
    const toggleVisBtn = previewCol.querySelector('.pw-toggle-vis');
    const strengthEl = previewCol.querySelector('.pw-strength-badge');
    const statusEl = previewCol.querySelector('[role="status"]');
    const copyBtn = previewCol.querySelector('.pw-copy-btn');
    const clearBtn = previewCol.querySelector('.pw-clear-btn');

    const renderPassword = () => {
      const multiple = state.currentPassword.includes('\n');
      outInp.hidden = multiple;
      outInp.value = multiple ? '' : state.currentPassword;
      outInp.type = state.revealed ? 'text' : 'password';
      bulkOutput.hidden = !multiple;
      bulkOutput.value = multiple
        ? state.revealed
          ? state.currentPassword
          : state.currentPassword.replace(/[^\n]/g, '•')
        : '';
      toggleVisBtn.disabled = !state.currentPassword;
      toggleVisBtn.textContent = state.revealed ? 'Hide' : 'Show';
      copyBtn.textContent = multiple ? 'Copy Passwords' : 'Copy Password';
      copyBtn.disabled = !state.currentPassword || state.isStale;
      clearBtn.disabled = !state.currentPassword;
    };

    const markPwStale = () => {
      revision++;
      if (!state.currentPassword) return;
      state.isStale = true;
      copyBtn.disabled = true;
      statusEl.className = 'qr-status';
      statusEl.textContent =
        'Settings changed — click Generate Password to update.';
    };

    rangeEl.oninput = () => {
      state.length = Number(rangeEl.value);
      numEl.value = rangeEl.value;
      markPwStale();
    };
    numEl.oninput = () => {
      state.length = Number(numEl.value);
      if (numEl.value && numEl.validity.valid) {
        rangeEl.value = String(state.length);
      }
      markPwStale();
    };
    countInput.oninput = markPwStale;
    excludedInput.oninput = markPwStale;

    const estimateStrength = (entropy) => {
      if (entropy < 45) return { label: 'Weak', cls: 'is-weak' };
      if (entropy < 65) return { label: 'Moderate', cls: 'is-moderate' };
      if (entropy < 90) return { label: 'Strong', cls: 'is-strong' };
      return { label: 'Very Strong', cls: 'is-very-strong' };
    };

    const runGenerate = () => {
      revision++;
      updateMachineState(document, 'processing', 'generation');
      try {
        const count = Number(countInput.value);
        const options = {
          length: state.length,
          uppercase: state.uppercase,
          lowercase: state.lowercase,
          numbers: state.numbers,
          symbols: state.symbols,
          excludeAmbiguous: state.excludeAmbiguous,
          customExclude: excludedInput.value,
          count,
        };
        state.currentPassword = passwordGeneratorTool.run(
          '',
          'Generate Passwords',
          options,
        );
        state.isStale = false;
        renderPassword();

        const st = estimateStrength(
          estimatePasswordEntropy(state.length, options),
        );
        strengthEl.hidden = false;
        strengthEl.className = `pw-strength-badge ${st.cls}`;
        strengthEl.textContent = `Estimated strength: ${st.label}`;

        statusEl.className = 'qr-status is-success';
        statusEl.textContent =
          count === 1
            ? `Generated ${state.length}-character password`
            : `Generated ${count} passwords with ${state.length} characters each`;
        updateMachineState(document, 'completed', 'generation');
      } catch (err) {
        state.currentPassword = '';
        renderPassword();
        strengthEl.hidden = true;
        statusEl.className = 'qr-status is-error';
        statusEl.textContent = err.message || 'Failed to generate password.';
        updateMachineState(document, 'error', 'generation');
      }
    };

    genBtn.onclick = runGenerate;
    regenBtn.onclick = runGenerate;

    resetBtn.onclick = () => {
      state.length = 16;
      state.uppercase = true;
      state.lowercase = true;
      state.numbers = true;
      state.symbols = true;
      state.excludeAmbiguous = false;
      rangeEl.value = '16';
      numEl.value = '16';
      checksWrap.querySelector('#pw-upper').checked = true;
      checksWrap.querySelector('#pw-lower').checked = true;
      checksWrap.querySelector('#pw-nums').checked = true;
      checksWrap.querySelector('#pw-syms').checked = true;
      checksWrap.querySelector('#pw-ambig').checked = false;
      countInput.value = '1';
      excludedInput.value = '';
      runGenerate();
    };

    toggleVisBtn.onclick = () => {
      state.revealed = !state.revealed;
      renderPassword();
    };

    clearBtn.onclick = () => {
      revision++;
      state.currentPassword = '';
      renderPassword();
      strengthEl.hidden = true;
      statusEl.className = 'qr-status';
      statusEl.textContent = 'Cleared.';
    };

    copyBtn.onclick = async () => {
      if (!state.currentPassword || state.isStale) return;
      const request = revision;
      const copied = await copyToClipboard(state.currentPassword);
      if (request !== revision || !container.isConnected) return;
      statusEl.className = copied
        ? 'qr-status is-success'
        : 'qr-status is-error';
      statusEl.textContent = copied
        ? 'Password copied to clipboard.'
        : 'Unable to copy password to clipboard.';
    };

    runGenerate();
  }

  // ── 11. Remaining Five Generators (Token, NanoID, Secure Random, Lorem Ipsum, UUID) ──
  else if (
    ['token', 'nanoid', 'secure-random', 'lorem-ipsum', 'uuid'].includes(
      tool.id,
    )
  ) {
    const dlTxt = (text, filename, mime = 'text/plain;charset=utf-8') => {
      const blob = new Blob([text], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const makeField = (id, label, type, value, attrs = {}) => {
      const wrap = document.createElement('div');
      wrap.className = 'qr-field';
      const lbl = document.createElement('label');
      lbl.htmlFor = id;
      lbl.textContent = label;
      const inp = document.createElement(
        type === 'select' ? 'select' : 'input',
      );
      inp.id = id;
      if (type === 'select') {
        for (const opt of attrs.options || []) {
          const o = document.createElement('option');
          o.value = opt.value;
          o.textContent = opt.label;
          if (opt.value === String(value)) o.selected = true;
          inp.appendChild(o);
        }
      } else {
        inp.type = type;
        inp.value = String(value);
        for (const [k, v] of Object.entries(attrs))
          inp.setAttribute(k, String(v));
      }
      wrap.append(lbl, inp);
      return { wrap, inp };
    };

    previewCol.innerHTML = `
      <div class="pw-preview-panel">
        <div class="gen-list-output" aria-live="polite">
          <div class="qr-empty-state"><strong>Ready to generate</strong><span>Configure options and click Generate.</span></div>
        </div>
        <div class="qr-status" role="status" aria-live="polite">Ready</div>
        <div class="qr-actions">
          <button type="button" class="primary gen-copy-all" disabled>Copy All</button>
          <button type="button" class="btn-secondary gen-dl-btn" hidden disabled>Download TXT</button>
          <button type="button" class="btn-secondary gen-toggle-vis" hidden disabled>Hide</button>
          <button type="button" class="btn-secondary gen-clear-btn" disabled>Clear</button>
        </div>
      </div>
    `;

    const listEl = previewCol.querySelector('.gen-list-output');
    const statusEl = previewCol.querySelector('.qr-status');
    const copyAllBtn = previewCol.querySelector('.gen-copy-all');
    const dlBtn = previewCol.querySelector('.gen-dl-btn');
    const visBtn = previewCol.querySelector('.gen-toggle-vis');
    const clearBtn = previewCol.querySelector('.gen-clear-btn');

    let currentItems = [];
    let currentText = '';
    let masked = false;
    let resultRevision = 0;

    const copyResult = async (value, message) => {
      const request = resultRevision;
      const copied = await copyToClipboard(value);
      if (request !== resultRevision || !container.isConnected) return;
      statusEl.className = copied
        ? 'qr-status is-success'
        : 'qr-status is-error';
      statusEl.textContent = copied ? message : 'Unable to copy to clipboard.';
    };

    const renderOutput = (items, rawText, maskable = false) => {
      resultRevision++;
      currentItems = items;
      currentText = rawText;
      listEl.innerHTML = '';
      if (!items.length) {
        listEl.innerHTML =
          '<div class="qr-empty-state"><strong>Ready to generate</strong><span>Configure options and click Generate.</span></div>';
        copyAllBtn.disabled = true;
        dlBtn.disabled = true;
        visBtn.disabled = true;
        clearBtn.disabled = true;
        return;
      }
      if (tool.id === 'lorem-ipsum') {
        const pre = document.createElement('pre');
        pre.className = 'gen-text-preview';
        pre.textContent = rawText;
        listEl.appendChild(pre);
      } else {
        const ul = document.createElement('div');
        ul.className = 'gen-items-list';
        for (const item of items) {
          const row = document.createElement('div');
          row.className = 'gen-item-row';
          const code = document.createElement('code');
          code.className = 'gen-item-code';
          code.textContent =
            maskable && masked ? '•'.repeat(Math.min(item.length, 32)) : item;
          const cp = document.createElement('button');
          cp.type = 'button';
          cp.className = 'btn-secondary gen-item-copy';
          cp.textContent = 'Copy';
          if (tool.id === 'token') {
            cp.setAttribute(
              'aria-label',
              'Copy token ' + (ul.children.length + 1),
            );
          }
          cp.onclick = () => copyResult(item, 'Copied item to clipboard.');
          row.append(code, cp);
          ul.appendChild(row);
        }
        listEl.appendChild(ul);
      }
      copyAllBtn.disabled = false;
      dlBtn.disabled = false;
      visBtn.disabled = false;
      clearBtn.disabled = false;
    };

    const btnRow = document.createElement('div');
    btnRow.className = 'qr-btn-row';
    const genBtn = document.createElement('button');
    genBtn.type = 'button';
    genBtn.className = 'primary';
    const regenBtn = document.createElement('button');
    regenBtn.type = 'button';
    regenBtn.className = 'btn-secondary';
    regenBtn.textContent = 'Regenerate';
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn-secondary';
    resetBtn.textContent = 'Reset Defaults';
    btnRow.append(genBtn, regenBtn, resetBtn);

    let runFn = () => {};
    let resetFn = () => {};
    let exportResult = () => dlTxt(currentText, 'devforge-' + tool.id + '.txt');

    const markListStale = () => {
      if (!currentText) return;
      renderOutput([], '');
      statusEl.className = 'qr-status';
      statusEl.textContent = 'Settings changed. Generate to update.';
    };

    if (tool.id === 'token') {
      wrapper.classList.add('token-workspace');
      listEl.removeAttribute('aria-live');
      genBtn.textContent = 'Generate Tokens';
      visBtn.hidden = false;
      const bytesF = makeField(
        'tok-bytes',
        'Random Bytes per Token',
        'select',
        '32',
        {
          options: [
            { value: '16', label: '16 bytes (128 bits)' },
            { value: '24', label: '24 bytes (192 bits)' },
            { value: '32', label: '32 bytes (256 bits)' },
            { value: '64', label: '64 bytes (512 bits)' },
            { value: 'custom', label: 'Custom byte length' },
          ],
        },
      );
      const customBytes = makeField(
        'tok-custom-bytes',
        'Custom byte length (4–1024)',
        'number',
        32,
        {
          min: 4,
          max: 1024,
          step: 1,
        },
      );
      customBytes.wrap.hidden = true;
      const encF = makeField('tok-enc', 'Encoding', 'select', 'Base64URL', {
        options: [
          { value: 'Hexadecimal', label: 'Hexadecimal' },
          { value: 'Base64', label: 'Base64' },
          { value: 'Base64URL', label: 'Base64URL' },
        ],
      });
      const qtyF = makeField('tok-qty', 'Quantity (1–100)', 'number', 5, {
        min: 1,
        max: 100,
      });
      controlsCol.append(
        bytesF.wrap,
        customBytes.wrap,
        encF.wrap,
        qtyF.wrap,
        btnRow,
      );

      bytesF.inp.onchange = () => {
        customBytes.wrap.hidden = bytesF.inp.value !== 'custom';
        markListStale();
      };
      customBytes.inp.oninput = markListStale;
      encF.inp.onchange = markListStale;
      qtyF.inp.oninput = markListStale;

      runFn = () => {
        updateMachineState(document, 'processing', 'generation');
        try {
          const bytes = Number(
            bytesF.inp.value === 'custom'
              ? customBytes.inp.value
              : bytesF.inp.value,
          );
          const qty = Number(qtyF.inp.value);
          if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
            throw new Error('Quantity must be between 1 and 100.');
          }
          const out = randomTokenTool.run('', 'Generate Tokens', {
            byteLength: bytes,
            format: encF.inp.value,
            count: qty,
          });
          const items = out.split('\n').filter(Boolean);
          renderOutput(items, out, true);
          statusEl.className = 'qr-status is-success';
          statusEl.textContent = `✔ Generated ${items.length} token(s) (${bytes * 8} bits, ${items[0]?.length || 0} chars each)`;
          updateMachineState(document, 'completed', 'generation');
        } catch (err) {
          statusEl.className = 'qr-status is-error';
          statusEl.textContent = err.message;
          updateMachineState(document, 'error', 'generation');
        }
      };
      resetFn = () => {
        bytesF.inp.value = '32';
        customBytes.inp.value = '32';
        customBytes.wrap.hidden = true;
        encF.inp.value = 'Base64URL';
        qtyF.inp.value = '5';
        renderOutput([], '');
        statusEl.className = 'qr-status';
        statusEl.textContent = 'Ready';
      };
    } else if (tool.id === 'nanoid') {
      wrapper.classList.add('nanoid-workspace');
      genBtn.textContent = 'Generate NanoIDs';
      dlBtn.hidden = false;
      const lenF = makeField('nid-len', 'ID Length (4–256)', 'number', 21, {
        min: 4,
        max: 256,
      });
      const qtyF = makeField('nid-qty', 'Quantity (1–100)', 'number', 5, {
        min: 1,
        max: 100,
      });
      const alphaF = makeField(
        'nid-alpha',
        'Alphabet (default is URL-safe)',
        'text',
        DEFAULT_NANOID_ALPHABET,
        { spellcheck: 'false' },
      );
      controlsCol.append(lenF.wrap, qtyF.wrap, alphaF.wrap, btnRow);
      for (const field of [lenF, qtyF, alphaF])
        field.inp.oninput = markListStale;

      runFn = () => {
        updateMachineState(document, 'processing', 'generation');
        try {
          const out = nanoIdTool.run('', 'Generate Nano IDs', {
            size: Number(lenF.inp.value),
            count: Number(qtyF.inp.value),
            alphabet: alphaF.inp.value,
          });
          const items = out.split('\n').filter(Boolean);
          renderOutput(items, out);
          statusEl.className = 'qr-status is-success';
          statusEl.textContent = `✔ Generated ${items.length} NanoID(s)`;
          updateMachineState(document, 'completed', 'generation');
        } catch (err) {
          statusEl.className = 'qr-status is-error';
          statusEl.textContent = err.message;
          updateMachineState(document, 'error', 'generation');
        }
      };
      resetFn = () => {
        lenF.inp.value = '21';
        qtyF.inp.value = '5';
        alphaF.inp.value = DEFAULT_NANOID_ALPHABET;
        renderOutput([], '');
        statusEl.className = 'qr-status';
        statusEl.textContent = 'Ready';
      };
    } else if (tool.id === 'secure-random') {
      wrapper.classList.add('number-workspace');
      genBtn.textContent = 'Generate Numbers';
      dlBtn.hidden = false;
      const minF = makeField('sr-min', 'Minimum Integer', 'text', 1, {
        spellcheck: 'false',
      });
      const maxF = makeField('sr-max', 'Maximum Integer', 'text', 100, {
        spellcheck: 'false',
      });
      const qtyF = makeField('sr-qty', 'Quantity (1–1000)', 'number', 5, {
        min: 1,
        max: 1000,
        step: 1,
      });
      const uniqueLabel = document.createElement('label');
      uniqueLabel.className = 'pw-check-item';
      const unique = document.createElement('input');
      unique.type = 'checkbox';
      uniqueLabel.append(unique, 'Unique results');
      controlsCol.append(minF.wrap, maxF.wrap, qtyF.wrap, uniqueLabel, btnRow);
      for (const field of [minF, maxF, qtyF]) field.inp.oninput = markListStale;
      unique.onchange = markListStale;

      runFn = () => {
        updateMachineState(document, 'processing', 'generation');
        try {
          const out = secureRandomTool.run('', 'Generate Numbers', {
            min: minF.inp.value,
            max: maxF.inp.value,
            count: Number(qtyF.inp.value),
            unique: unique.checked,
          });
          const items = out.split('\n').filter(Boolean);
          renderOutput(items, out);
          statusEl.className = 'qr-status is-success';
          statusEl.textContent = `✔ Generated ${items.length} random integer(s)`;
          updateMachineState(document, 'completed', 'generation');
        } catch (err) {
          statusEl.className = 'qr-status is-error';
          statusEl.textContent = err.message;
          updateMachineState(document, 'error', 'generation');
        }
      };
      resetFn = () => {
        minF.inp.value = '1';
        maxF.inp.value = '100';
        qtyF.inp.value = '5';
        unique.checked = false;
        renderOutput([], '');
        statusEl.className = 'qr-status';
        statusEl.textContent = 'Ready';
      };
    } else if (tool.id === 'lorem-ipsum') {
      wrapper.classList.add('lorem-workspace');
      genBtn.textContent = 'Generate Text';
      dlBtn.hidden = false;
      dlBtn.textContent = 'Download';
      const typeF = makeField(
        'li-type',
        'Generation Type',
        'select',
        'Paragraphs',
        {
          options: [
            { value: 'Paragraphs', label: 'Paragraphs' },
            { value: 'Sentences', label: 'Sentences' },
            { value: 'Words', label: 'Words' },
          ],
        },
      );
      const qtyF = makeField('li-qty', 'Quantity (1–500)', 'number', 3, {
        min: 1,
        max: 500,
        step: 1,
      });
      const fmtF = makeField(
        'li-fmt',
        'Output Format',
        'select',
        'Plain Text',
        {
          options: [
            { value: 'Plain Text', label: 'Plain Text' },
            { value: 'Markdown', label: 'Markdown' },
            { value: 'HTML', label: 'HTML' },
          ],
        },
      );
      controlsCol.append(typeF.wrap, qtyF.wrap, fmtF.wrap, btnRow);
      typeF.inp.onchange = markListStale;
      qtyF.inp.oninput = markListStale;
      fmtF.inp.onchange = markListStale;
      exportResult = () => {
        if (fmtF.inp.value === 'HTML') {
          dlTxt(
            currentText,
            'devforge-lorem-ipsum.html',
            'text/html;charset=utf-8',
          );
        } else if (fmtF.inp.value === 'Markdown') {
          dlTxt(
            currentText,
            'devforge-lorem-ipsum.md',
            'text/markdown;charset=utf-8',
          );
        } else {
          dlTxt(currentText, 'devforge-lorem-ipsum.txt');
        }
      };

      runFn = () => {
        updateMachineState(document, 'processing', 'generation');
        try {
          const out = loremIpsumTool.run('', 'Generate Text', {
            unit: typeF.inp.value,
            count: Number(qtyF.inp.value),
            format: fmtF.inp.value,
          });
          renderOutput([out], out);
          const text = out.replace(/<\/?p>/g, '');
          const words = text.trim().split(/\s+/).length;
          statusEl.className = 'qr-status is-success';
          statusEl.textContent = `✔ Generated ${words} words (${text.length} chars)`;
          updateMachineState(document, 'completed', 'generation');
        } catch (err) {
          statusEl.className = 'qr-status is-error';
          statusEl.textContent = err.message;
          updateMachineState(document, 'error', 'generation');
        }
      };
      resetFn = () => {
        typeF.inp.value = 'Paragraphs';
        qtyF.inp.value = '3';
        fmtF.inp.value = 'Plain Text';
        renderOutput([], '');
        statusEl.className = 'qr-status';
        statusEl.textContent = 'Ready';
      };
    } else if (tool.id === 'uuid') {
      wrapper.classList.add('uuid-workspace');
      genBtn.textContent = 'Generate UUIDs';
      dlBtn.hidden = false;
      const qtyF = makeField('uuid-qty', 'Quantity (1–1000)', 'number', 5, {
        min: 1,
        max: 1000,
        step: 1,
      });
      controlsCol.append(qtyF.wrap, btnRow);
      qtyF.inp.oninput = markListStale;

      runFn = () => {
        updateMachineState(document, 'processing', 'generation');
        try {
          const out = uuidTool.run(qtyF.inp.value || '0');
          const items = out.split('\n').filter(Boolean);
          renderOutput(items, out);
          statusEl.className = 'qr-status is-success';
          statusEl.textContent = `✔ Generated ${items.length} UUID v4 value(s)`;
          updateMachineState(document, 'completed', 'generation');
        } catch (err) {
          statusEl.className = 'qr-status is-error';
          statusEl.textContent = err.message;
          updateMachineState(document, 'error', 'generation');
        }
      };
      resetFn = () => {
        qtyF.inp.value = '5';
        renderOutput([], '');
        statusEl.className = 'qr-status';
        statusEl.textContent = 'Ready';
      };
    }

    genBtn.onclick = runFn;
    regenBtn.onclick = runFn;
    resetBtn.onclick = resetFn;

    copyAllBtn.onclick = () => {
      if (!currentText) return;
      return copyResult(currentText, 'Copied all to clipboard.');
    };

    dlBtn.onclick = () => {
      if (!currentText) return;
      exportResult();
    };

    visBtn.onclick = () => {
      masked = !masked;
      visBtn.textContent = masked ? 'Show' : 'Hide';
      renderOutput(currentItems, currentText, true);
    };

    clearBtn.onclick = () => {
      renderOutput([], '');
      statusEl.className = 'qr-status';
      statusEl.textContent = 'Cleared.';
    };
  }

  // ── 12. CSS Transform, Filter, Unit Converter, Animation ──
  else if (
    [
      'css-transform',
      'css-filter',
      'css-unit-converter',
      'css-animation',
    ].includes(tool.id)
  ) {
    previewCol.innerHTML = `
      <div class="pw-preview-panel">
        <div class="css-live-stage" style="min-height:180px;display:flex;align-items:center;justify-content:center;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--bg-elev);padding:16px;"></div>
        <pre class="qr-svg-source" style="max-height:140px;"><code></code></pre>
        <div class="qr-status" role="status" aria-live="polite">Ready</div>
        <div class="qr-actions">
          <button type="button" class="primary css-copy-btn">Copy CSS</button>
          <button type="button" class="btn-secondary css-reset-btn">Reset Defaults</button>
        </div>
      </div>
    `;
    const stageEl = previewCol.querySelector('.css-live-stage');
    const codeEl = previewCol.querySelector('.qr-svg-source code');
    const statusEl = previewCol.querySelector('.qr-status');
    const copyBtn = previewCol.querySelector('.css-copy-btn');
    const resetBtn = previewCol.querySelector('.css-reset-btn');
    let currentCss = '';

    const setCss = (res) => {
      const css = typeof res === 'string' ? res : res?.css || '';
      currentCss = css;
      codeEl.textContent = css;
      if (outputEl) outputEl.value = css;
    };

    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(currentCss);
        statusEl.className = 'qr-status is-success';
        statusEl.textContent = '✔ Copied CSS to clipboard.';
      } catch {
        statusEl.className = 'qr-status is-error';
        statusEl.textContent = 'Unable to copy CSS.';
      }
    };

    if (tool.id === 'css-transform') {
      wrapper.classList.add('transform-workspace');
      const cfg = { ...DEFAULT_TRANSFORM_CONFIG };
      let outputStyle = 'Full CSS class with origin';
      statusEl.setAttribute('role', 'status');
      stageEl.innerHTML =
        '<div class="tr-reference"><div class="tr-preview-box">BOX</div></div>';
      const target = stageEl.querySelector('.tr-preview-box');
      const update = () => {
        const { transform, origin, fullCss } = buildTransformCss(cfg);
        setCss(
          outputStyle === 'transform property only'
            ? 'transform: ' + transform + ';'
            : fullCss,
        );
        target.style.transform = transform;
        target.style.transformOrigin = origin;
        statusEl.className = 'qr-status';
        statusEl.textContent = 'CSS ready.';
      };
      controlsCol.append(
        createSliderControl({
          id: 'tr-rot',
          label: 'Rotate',
          min: -180,
          max: 180,
          step: 5,
          value: parseFloat(cfg.rotate) || 0,
          unit: 'deg',
          onChange: (v) => {
            cfg.rotate = `${v}deg`;
            update();
          },
        }),
        createSliderControl({
          id: 'tr-scale',
          label: 'Scale',
          min: 0.5,
          max: 2,
          step: 0.1,
          value: cfg.scale || 1,
          onChange: (v) => {
            cfg.scale = v;
            cfg.scaleX = v;
            cfg.scaleY = v;
            for (const axis of ['x', 'y']) {
              for (const prefix of ['slider-', 'num-']) {
                controlsCol.querySelector(
                  '#' + prefix + 'tr-scale-' + axis,
                ).value = String(v);
              }
            }
            update();
          },
        }),
        createSliderControl({
          id: 'tr-tx',
          label: 'Translate X',
          min: -100,
          max: 100,
          step: 4,
          value: parseFloat(cfg.translateX) || 0,
          unit: 'px',
          onChange: (v) => {
            cfg.translateX = `${v}px`;
            update();
          },
        }),
        createSliderControl({
          id: 'tr-ty',
          label: 'Translate Y',
          min: -100,
          max: 100,
          step: 4,
          value: parseFloat(cfg.translateY) || 0,
          unit: 'px',
          onChange: (v) => {
            cfg.translateY = `${v}px`;
            update();
          },
        }),
        createSliderControl({
          id: 'tr-skewx',
          label: 'Skew X',
          min: -45,
          max: 45,
          step: 1,
          value: parseFloat(cfg.skewX) || 0,
          unit: 'deg',
          onChange: (v) => {
            cfg.skewX = `${v}deg`;
            update();
          },
        }),
        createSliderControl({
          id: 'tr-rotx',
          label: 'Rotate X (3D)',
          min: -180,
          max: 180,
          step: 5,
          value: parseFloat(cfg.rotateX) || 0,
          unit: 'deg',
          onChange: (v) => {
            cfg.rotateX = `${v}deg`;
            update();
          },
        }),
        createSelectControl({
          id: 'tr-origin',
          label: 'Transform Origin',
          options: [
            { value: '50% 50%', label: 'Center (50% 50%)' },
            { value: '0% 0%', label: 'Top Left (0% 0%)' },
            { value: '100% 0%', label: 'Top Right (100% 0%)' },
            { value: '0% 100%', label: 'Bottom Left (0% 100%)' },
            { value: '100% 100%', label: 'Bottom Right (100% 100%)' },
          ],
          value: cfg.transformOrigin,
          onChange: (v) => {
            cfg.transformOrigin = v;
            update();
          },
        }),
      );
      const advanced = document.createElement('details');
      advanced.className = 'pw-advanced';
      const summary = document.createElement('summary');
      summary.textContent = 'Advanced transforms';
      advanced.append(summary);
      const advancedFields = [
        ['tr-perspective', 'Perspective', 'perspective', 0, 3000, 10, 'px'],
        ['tr-tz', 'Translate Z', 'translateZ', -100, 100, 4, 'px'],
        ['tr-roty', 'Rotate Y (3D)', 'rotateY', -180, 180, 5, 'deg'],
        ['tr-skewy', 'Skew Y', 'skewY', -45, 45, 1, 'deg'],
        ['tr-scale-x', 'Scale X', 'scaleX', 0.5, 2, 0.1, ''],
        ['tr-scale-y', 'Scale Y', 'scaleY', 0.5, 2, 0.1, ''],
      ];
      for (const [id, label, key, min, max, step, unit] of advancedFields) {
        advanced.append(
          createSliderControl({
            id,
            label,
            min,
            max,
            step,
            unit,
            value: parseFloat(cfg[key]),
            onChange: (value) => {
              if (key === 'scaleX' || key === 'scaleY') cfg.scale = 1;
              cfg[key] =
                key === 'perspective' && value === 0
                  ? 'none'
                  : unit
                    ? value + unit
                    : value;
              update();
            },
          }),
        );
      }
      const format = createSelectControl({
        id: 'tr-output',
        label: 'Output Format',
        options: ['Full CSS class with origin', 'transform property only'].map(
          (value) => ({ value, label: value }),
        ),
        value: outputStyle,
        onChange: (value) => {
          outputStyle = value;
          update();
        },
      });
      controlsCol.append(advanced, format);
      resetBtn.onclick = () => {
        Object.assign(cfg, DEFAULT_TRANSFORM_CONFIG);
        outputStyle = 'Full CSS class with origin';
        format.querySelector('select').value = outputStyle;
        for (const [k, v] of [
          ['tr-rot', 0],
          ['tr-scale', 1],
          ['tr-tx', 0],
          ['tr-ty', 0],
          ['tr-skewx', 0],
          ['tr-rotx', 0],
          ...advancedFields.map(([id, , key]) => [id, parseFloat(cfg[key])]),
        ]) {
          const s = controlsCol.querySelector(`#slider-${k}`);
          const n = controlsCol.querySelector(`#num-${k}`);
          if (s) s.value = String(v);
          if (n) n.value = String(v);
        }
        const orig = controlsCol.querySelector('#select-tr-origin');
        if (orig) orig.value = '50% 50%';
        update();
      };
      update();
    } else if (tool.id === 'css-filter') {
      wrapper.classList.add('filter-workspace');
      const cfg = structuredClone(DEFAULT_FILTER_CONFIG);
      let format = 'Full CSS class';
      let imageRequest = 0;
      statusEl.setAttribute('role', 'status');
      stageEl.innerHTML =
        '<div class="filter-sample">DEVFORGE</div><img class="filter-image" alt="Local filter preview" hidden>';
      const sample = stageEl.querySelector('.filter-sample');
      const image = stageEl.querySelector('img');
      const update = () => {
        const value = buildFilterCss(cfg);
        sample.style.filter = image.style.filter = value;
        setCss(
          cssFilterTool.run(JSON.stringify(cfg), 'Generate CSS', {
            outputRule: format,
          }),
        );
        statusEl.className = 'qr-status';
        statusEl.textContent = 'CSS ready.';
      };

      const advanced = document.createElement('details');
      advanced.className = 'pw-advanced';
      const summary = document.createElement('summary');
      summary.textContent = 'Advanced filters';
      advanced.append(summary);
      const fields = [];
      const addSlider = (
        parent,
        id,
        label,
        min,
        max,
        value,
        unit,
        onChange,
      ) => {
        const field = createSliderControl({
          id,
          label,
          min,
          max,
          value,
          unit,
          onChange,
        });
        fields.push([field, value]);
        parent.append(field);
      };
      for (const [id, key, label, min, max, unit, parent] of [
        ['fl-blur', 'blur', 'Blur', 0, 20, 'px', controlsCol],
        ['fl-bright', 'brightness', 'Brightness', 0, 200, '%', controlsCol],
        ['fl-contrast', 'contrast', 'Contrast', 0, 200, '%', controlsCol],
        ['fl-grayscale', 'grayscale', 'Grayscale', 0, 100, '%', controlsCol],
        ['fl-hue', 'hueRotate', 'Hue Rotate', -360, 360, 'deg', advanced],
        ['fl-invert', 'invert', 'Invert', 0, 100, '%', advanced],
        ['fl-opacity', 'opacity', 'Opacity', 0, 100, '%', advanced],
        ['fl-saturate', 'saturate', 'Saturate', 0, 200, '%', advanced],
        ['fl-sepia', 'sepia', 'Sepia', 0, 100, '%', advanced],
      ]) {
        addSlider(parent, id, label, min, max, cfg[key], unit, (value) => {
          cfg[key] = value;
          update();
        });
      }

      const shadow = { x: 4, y: 4, blur: 8, color: '#171717' };
      const shadowLabel = document.createElement('label');
      shadowLabel.className = 'pw-check-item';
      const enableShadow = document.createElement('input');
      enableShadow.type = 'checkbox';
      const updateShadow = () => {
        cfg.dropShadow = enableShadow.checked
          ? { ...shadow }
          : { ...DEFAULT_FILTER_CONFIG.dropShadow };
        update();
      };
      enableShadow.onchange = updateShadow;
      shadowLabel.append(enableShadow, 'Drop shadow');
      advanced.append(shadowLabel);
      for (const [key, label, min, max] of [
        ['x', 'Shadow X', -40, 40],
        ['y', 'Shadow Y', -40, 40],
        ['blur', 'Shadow Blur', 0, 40],
      ]) {
        addSlider(
          advanced,
          'fl-shadow-' + key,
          label,
          min,
          max,
          shadow[key],
          'px',
          (value) => {
            shadow[key] = value;
            updateShadow();
          },
        );
      }
      const color = createColorControl({
        id: 'filter-shadow-color',
        label: 'Shadow Color',
        value: shadow.color,
        onChange: (value) => {
          shadow.color = value;
          updateShadow();
        },
      });
      advanced.append(color);

      const formatControl = createSelectControl({
        id: 'filter-format',
        label: 'Output Format',
        options: ['Full CSS class', 'filter property only'].map((value) => ({
          value,
          label: value,
        })),
        value: format,
        onChange: (value) => {
          format = value;
          update();
        },
      });
      const source = document.createElement('div');
      source.className = 'qr-field';
      source.innerHTML =
        '<label for="filter-img">Local preview image</label><input type="file" id="filter-img" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp"><button type="button" class="btn-secondary">Use Sample</button>';
      const fileInput = source.querySelector('input');
      const useSample = () => {
        imageRequest++;
        image.hidden = true;
        image.removeAttribute('src');
        sample.hidden = false;
        fileInput.value = '';
      };
      source.querySelector('button').onclick = useSample;
      fileInput.onchange = () => {
        const file = fileInput.files[0];
        if (!file) return;
        const request = ++imageRequest;
        const reader = new FileReader();
        const showError = () => {
          if (request !== imageRequest || !container.isConnected) return;
          statusEl.className = 'qr-status is-error';
          statusEl.textContent = 'Choose a valid local image.';
        };
        if (!/^image\/(?:png|jpeg|webp|gif|avif|bmp)$/.test(file.type)) {
          showError();
          return;
        }
        reader.onerror = showError;
        reader.onload = async () => {
          const candidate = new Image();
          candidate.src = reader.result;
          try {
            await candidate.decode();
            if (request !== imageRequest || !container.isConnected) return;
            image.src = reader.result;
            image.hidden = false;
            sample.hidden = true;
          } catch {
            showError();
          }
        };
        reader.readAsDataURL(file);
      };
      controlsCol.append(advanced, formatControl, source);
      resetBtn.onclick = () => {
        Object.assign(cfg, structuredClone(DEFAULT_FILTER_CONFIG));
        Object.assign(shadow, { x: 4, y: 4, blur: 8, color: '#171717' });
        enableShadow.checked = false;
        format = 'Full CSS class';
        formatControl.querySelector('select').value = format;
        for (const [field, value] of fields) {
          for (const input of field.querySelectorAll('input'))
            input.value = String(value);
        }
        for (const input of color.querySelectorAll('input'))
          input.value = shadow.color;
        useSample();
        update();
      };
      update();
    } else if (tool.id === 'css-unit-converter') {
      wrapper.classList.add('unit-workspace');
      statusEl.setAttribute('role', 'status');
      copyBtn.textContent = 'Copy Result';
      const defaults = {
        rootFontSize: 16,
        parentFontSize: 16,
        viewportWidth: 1920,
        viewportHeight: 1080,
      };
      const units = [
        'px',
        'rem',
        'em',
        'vw',
        'vh',
        'vmin',
        'vmax',
        'pt',
        'pc',
        'in',
        'cm',
        'mm',
      ];
      const all = 'All Units (JSON)';
      const numbers = {};
      const addNumber = (name, label, value) => {
        const field = document.createElement('label');
        field.className = 'qr-field';
        field.textContent = label;
        const input = document.createElement('input');
        input.type = 'number';
        input.step = 'any';
        input.defaultValue = String(value);
        input.oninput = update;
        numbers[name] = input;
        field.append(input);
        controlsCol.append(field);
      };
      const selectUnit = (id, label, values) =>
        createSelectControl({
          id,
          label,
          value: values[0],
          options: values.map((value) => ({ value, label: value })),
          onChange: update,
        });
      addNumber('value', 'Value', 16);
      const unit = selectUnit('unit-type', 'Unit', units);
      controlsCol.append(unit);
      addNumber('rootFontSize', 'Root Font Size (px)', defaults.rootFontSize);
      addNumber(
        'parentFontSize',
        'Parent Font Size (px)',
        defaults.parentFontSize,
      );
      addNumber('viewportWidth', 'Viewport Width (px)', defaults.viewportWidth);
      addNumber(
        'viewportHeight',
        'Viewport Height (px)',
        defaults.viewportHeight,
      );
      const format = selectUnit('unit-target', 'Target Unit', [all, ...units]);
      controlsCol.append(format);
      const unitSelect = unit.querySelector('select');
      const targetSelect = format.querySelector('select');
      const list = document.createElement('dl');
      list.className = 'unit-results';
      stageEl.append(list);

      function update() {
        const context = Object.fromEntries(
          Object.keys(defaults).map((key) => [key, numbers[key].valueAsNumber]),
        );
        const value = numbers.value.valueAsNumber;
        list.replaceChildren();
        if (
          !Number.isFinite(value) ||
          Object.values(context).some((n) => !Number.isFinite(n) || n <= 0)
        ) {
          setCss('');
          copyBtn.disabled = true;
          statusEl.className = 'qr-status is-error';
          statusEl.textContent =
            'Enter a number and positive font and viewport sizes.';
          return;
        }
        const converted = convertPxToAll(
          convertToPx(value, unitSelect.value, context),
          context,
        );
        const target = targetSelect.value;
        const visible = target === all ? units : [target];
        for (const key of visible) {
          const label = document.createElement('dt');
          const result = document.createElement('dd');
          label.textContent = key;
          result.textContent = converted[key];
          list.append(label, result);
        }
        setCss(
          target === all
            ? JSON.stringify(converted, null, 2)
            : converted[target],
        );
        copyBtn.disabled = false;
        statusEl.className = 'qr-status';
        statusEl.textContent = 'Result ready.';
      }

      resetBtn.onclick = () => {
        for (const field of Object.values(numbers))
          field.value = field.defaultValue;
        unitSelect.value = 'px';
        targetSelect.value = all;
        update();
      };
      update();
    } else if (tool.id === 'css-animation') {
      wrapper.classList.add('animation-workspace');
      statusEl.setAttribute('role', 'status');
      const full = 'Full Rule with Reduced-Motion';
      const settings = {};
      const select = (id, label, values, initial, parent = controlsCol) => {
        const control = createSelectControl({
          id,
          label,
          value: initial,
          options: values.map((value) => ({ value, label: value })),
          onChange: id === 'preset' ? applyPreset : update,
        });
        parent.append(control);
        settings[id] = control.querySelector('select');
      };
      const names = ANIMATION_PRESETS.map(({ name }) => name);
      select('preset', 'Preset', names, names[0]);

      const settingsPanel = document.createElement('details');
      settingsPanel.className = 'pw-advanced';
      settingsPanel.innerHTML =
        '<summary>Advanced animation settings</summary>';
      const number = (id, label, min, value, parent = controlsCol) => {
        const wrap = document.createElement('label');
        wrap.className = 'qr-field';
        wrap.textContent = label;
        const field = document.createElement('input');
        field.type = 'number';
        field.step = '0.1';
        if (min !== null) field.min = String(min);
        field.value = String(value);
        field.oninput = update;
        settings[id] = field;
        wrap.append(field);
        parent.append(wrap);
      };
      number('duration', 'Duration (s)', 0, 0.8);
      select(
        'iteration',
        'Iteration',
        ['infinite', '1', '2', '3', '5', '10'],
        'infinite',
      );
      number('delay', 'Delay (s)', null, 0, settingsPanel);
      select(
        'direction',
        'Direction',
        ['normal', 'reverse', 'alternate', 'alternate-reverse'],
        'normal',
        settingsPanel,
      );
      select(
        'fillMode',
        'Fill Mode',
        ['both', 'none', 'forwards', 'backwards'],
        'both',
        settingsPanel,
      );
      const addText = (id, label, tag) => {
        const wrap = document.createElement('label');
        wrap.className = 'qr-field';
        wrap.textContent = label;
        const field = document.createElement(tag);
        field.spellcheck = false;
        if (tag === 'textarea') field.rows = 5;
        field.oninput = update;
        settings[id] = field;
        wrap.append(field);
        settingsPanel.append(wrap);
      };
      addText('timing', 'Timing Function', 'input');
      addText('keyframes', 'Keyframes (JSON)', 'textarea');
      controlsCol.append(settingsPanel);
      select(
        'format',
        'Output Format',
        [full, 'Keyframes Only', 'animation property only'],
        full,
      );

      const style = document.createElement('style');
      const sample = document.createElement('div');
      sample.className = 'animated-element';
      sample.textContent = 'DEV';
      stageEl.append(style, sample);
      const playback = document.createElement('div');
      playback.className = 'qr-actions';
      for (const name of ['Play', 'Pause', 'Replay']) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn-secondary';
        button.textContent = name;
        button.onclick = () => {
          sample.style.animationPlayState =
            name === 'Pause' ? 'paused' : 'running';
          if (name === 'Replay') {
            for (const animation of sample.getAnimations())
              animation.currentTime = 0;
          }
        };
        playback.append(button);
      }
      stageEl.after(playback);

      function update() {
        let error = '';
        let keyframes;
        try {
          keyframes = JSON.parse(settings.keyframes.value);
        } catch {
          error = 'Enter keyframes as a JSON array.';
        }
        if (!error && (!Array.isArray(keyframes) || !keyframes.length)) {
          error = 'Enter at least one keyframe.';
        }
        if (
          !error &&
          keyframes.some(
            (frame) =>
              !frame ||
              !Number.isFinite(frame.step) ||
              frame.step < 0 ||
              frame.step > 100 ||
              (frame.transform !== undefined &&
                (typeof frame.transform !== 'string' ||
                  !CSS.supports('transform', frame.transform))) ||
              (frame.filter !== undefined &&
                (typeof frame.filter !== 'string' ||
                  !CSS.supports('filter', frame.filter) ||
                  /url\s*\(/i.test(frame.filter))) ||
              (frame.opacity !== undefined &&
                (!Number.isFinite(frame.opacity) ||
                  frame.opacity < 0 ||
                  frame.opacity > 1)),
          )
        ) {
          error = 'Check keyframe offsets, opacity and CSS values.';
        }
        const duration = settings.duration.valueAsNumber;
        const delay = settings.delay.valueAsNumber;
        const timing = settings.timing.value.trim();
        if (
          !error &&
          (!Number.isFinite(duration) ||
            duration < 0 ||
            !Number.isFinite(delay) ||
            !CSS.supports('animation-timing-function', timing))
        ) {
          error = 'Enter a valid duration, delay and timing function.';
        }
        copyBtn.disabled = Boolean(error);
        statusEl.className = error ? 'qr-status is-error' : 'qr-status';
        statusEl.textContent = error || 'CSS ready.';
        if (error) {
          setCss('');
          style.textContent = '';
          return;
        }
        const result = buildAnimationCss({
          name: settings.preset.value,
          duration: duration + 's',
          delay: delay + 's',
          timing,
          iteration: settings.iteration.value,
          direction: settings.direction.value,
          fillMode: settings.fillMode.value,
          keyframes,
        });
        style.textContent = result.fullCss.replaceAll(
          '.animated-element',
          '.animation-workspace .animated-element',
        );
        setCss(
          settings.format.value === 'Keyframes Only'
            ? result.keyframesCss
            : settings.format.value === 'animation property only'
              ? result.animationCss
              : result.fullCss,
        );
      }

      function applyPreset() {
        const preset = ANIMATION_PRESETS.find(
          ({ name }) => name === settings.preset.value,
        );
        settings.duration.value = parseFloat(preset.duration);
        settings.timing.value = preset.timing;
        settings.iteration.value = preset.iteration;
        settings.delay.value = '0';
        settings.direction.value = 'normal';
        settings.fillMode.value = 'both';
        settings.keyframes.value = JSON.stringify(preset.keyframes, null, 2);
        sample.style.animationPlayState = 'running';
        update();
      }
      resetBtn.onclick = () => {
        settings.preset.value = names[0];
        settings.format.value = full;
        applyPreset();
      };
      applyPreset();
    }
  }

  // Fallback for other tools (Palette, Optimizer, etc.)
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
