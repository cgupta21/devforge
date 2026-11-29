import { createSelectControl } from '../controls/visual-controls.js';
import { copyToClipboard, downloadFile } from '../../core/file-utils.js';
import {
  formatColorOutputs,
  parseColor,
} from '../../tools/color/color-converter.js';
import {
  formatPalette,
  generatePalette,
} from '../../tools/color/color-palette.js';
import {
  calculateContrast,
  contrastCheckerTool,
} from '../../tools/accessibility/contrast-checker.js';

const formats = {
  'CSS Custom Properties': ['css', 'text/css'],
  'JSON Hex Array': ['json', 'application/json'],
  'RGB List': ['txt', 'text/plain'],
};

function createColorWorkspace(controls, results, id) {
  const preview = document.createElement('div');
  preview.className = 'color-results-preview';
  results.innerHTML = `
    <pre class="qr-svg-source"><code></code></pre>
    <div class="qr-status" role="status"></div>
    <div class="qr-actions">
      <button type="button" class="primary result-copy" disabled>Copy Result</button>
      <button type="button" class="btn-secondary result-download" disabled>Download Result</button>
      <button type="button" class="btn-secondary result-clear">Clear</button>
      <button type="button" class="btn-secondary result-reset">Reset Defaults</button>
    </div>`;
  results.prepend(preview);
  const output = results.querySelector('code');
  const status = results.querySelector('[role="status"]');
  const copy = results.querySelector('.result-copy');
  const download = results.querySelector('.result-download');
  let revision = 0;
  let file;

  function show({
    text = '',
    extension,
    mime,
    message = 'Result ready.',
    error = false,
  }) {
    revision++;
    output.textContent = text;
    file = text ? { filename: 'devforge-' + id + '.' + extension, mime } : null;
    copy.disabled = download.disabled = !file;
    status.className = error ? 'qr-status is-error' : 'qr-status';
    status.textContent = message;
  }

  copy.onclick = async () => {
    const request = revision;
    const copied = await copyToClipboard(output.textContent);
    if (request !== revision || !copy.isConnected) return;
    status.className = copied ? 'qr-status is-success' : 'qr-status is-error';
    status.textContent = copied
      ? 'Copied result to clipboard.'
      : 'Unable to copy result.';
  };
  download.onclick = () => {
    if (file)
      downloadFile(
        file.filename,
        output.textContent,
        file.mime + ';charset=utf-8',
      );
  };

  return {
    preview,
    show,
    actions({ reset, clear }) {
      results.querySelector('.result-reset').onclick = reset;
      results.querySelector('.result-clear').onclick = clear;
    },
    color(id, label, value, onChange) {
      const field = document.createElement('div');
      field.className = 'qr-field';
      field.innerHTML = `
        <label for="color-value-${id}">${label}</label>
        <div class="color-workspace-input">
          <input id="color-value-${id}" type="text" spellcheck="false">
          <input id="color-${id}" type="color" aria-label="${label} color picker">
        </div>`;
      const [text, picker] = field.querySelectorAll('input');
      text.value = value;
      picker.value = value;
      text.oninput = onChange;
      picker.oninput = () => {
        text.value = picker.value;
        onChange();
      };
      controls.append(field);
      return {
        text,
        read() {
          const value = text.value.trim();
          const color = formatColorOutputs(parseColor(value));
          picker.value = color.hex;
          return { value, ...color };
        },
      };
    },
    option(option, onChange) {
      const field = createSelectControl({
        id: option.id,
        label: option.label,
        options: option.choices.map((value) => ({ value, label: value })),
        value: option.default,
        onChange,
      });
      controls.append(field);
      return field.querySelector('select');
    },
    configuration(apply) {
      const details = document.createElement('details');
      details.className = 'qr-field color-configuration';
      details.innerHTML = `
        <summary>Import settings</summary>
        <label>Settings text <textarea rows="3" spellcheck="false"></textarea></label>
        <label>Settings file <input type="file" accept=".json,.txt,application/json,text/plain"></label>
        <div class="qr-actions">
          <button type="button" class="btn-secondary">Apply Settings</button>
        </div>`;
      const text = details.querySelector('textarea');
      const file = details.querySelector('input');
      const button = details.querySelector('button');
      const applyText = () => {
        try {
          apply(text.value.trim());
        } catch (error) {
          // Imported settings are validated before changes are applied.
          status.className = 'qr-status is-error';
          status.textContent = error.message;
        }
      };
      button.onclick = applyText;
      file.onchange = async () => {
        const selected = file.files[0];
        if (!selected) return;
        try {
          const content = await selected.text();
          if (!file.isConnected || file.files[0] !== selected) return;
          text.value = content;
          applyText();
        } catch {
          status.className = 'qr-status is-error';
          status.textContent = 'Unable to read the settings file.';
        }
      };
      controls.append(details);
      return () => {
        text.value = file.value = '';
      };
    },
  };
}

export function mountColorPalette(controls, results, tool) {
  const initial = '#174A35';
  const [harmonyOption, formatOption] = tool.options;
  const workspace = createColorWorkspace(controls, results, tool.id);
  const base = workspace.color('palette-base', 'Base color', initial, update);
  const harmony = workspace.option(harmonyOption, update);
  const format = workspace.option(formatOption, update);
  const list = document.createElement('ul');
  list.className = 'palette-swatches';
  list.setAttribute('aria-label', 'Generated palette');
  workspace.preview.append(list);

  function update() {
    list.replaceChildren();
    try {
      const { value } = base.read();
      const colors = generatePalette(value, harmony.value);
      for (const color of colors) {
        const item = document.createElement('li');
        const swatch = document.createElement('span');
        swatch.className = 'palette-swatch';
        swatch.style.backgroundColor = color.hex;
        const label = document.createElement('code');
        label.textContent = color.hex;
        item.append(swatch, label);
        list.append(item);
      }
      const [extension, mime] = formats[format.value];
      workspace.show({
        text: formatPalette(colors, value, harmony.value, format.value),
        extension,
        mime,
        message: 'Generated ' + colors.length + ' colors.',
      });
    } catch (error) {
      workspace.show({ message: error.message, error: true });
    }
  }

  const clearConfiguration = workspace.configuration((text) => {
    if (!text) throw new Error('Enter a base color or JSON settings.');
    const config = text.startsWith('{')
      ? JSON.parse(text)
      : { baseColor: text };
    const color = config.baseColor ?? initial;
    const mode = config.harmony ?? harmony.value;
    parseColor(color);
    if (!harmonyOption.choices.includes(mode))
      throw new Error('Choose a supported color harmony.');
    base.text.value = color;
    harmony.value = mode;
    update();
  });
  workspace.actions({
    reset() {
      base.text.value = initial;
      harmony.value = harmonyOption.default;
      format.value = formatOption.default;
      clearConfiguration();
      update();
    },
    clear() {
      base.text.value = '';
      list.replaceChildren();
      clearConfiguration();
      workspace.show({ message: 'Enter a base color to generate a palette.' });
    },
  });
  update();
}

export function mountContrastChecker(controls, results, tool) {
  const defaults = JSON.parse(tool.example);
  const [formatOption] = tool.options;
  const workspace = createColorWorkspace(controls, results, tool.id);
  const foreground = workspace.color(
    'fg',
    'Foreground Color',
    defaults.foreground,
    update,
  );
  const background = workspace.color(
    'bg',
    'Background Color',
    defaults.background,
    update,
  );
  const format = workspace.option(formatOption, update);
  workspace.preview.innerHTML = `
    <div class="contrast-colors">
      <div class="contrast-large-sample">Large text sample (18 pt)</div>
      <p>Normal text sample. Colors shown here use the same compositing as the contrast calculation.</p>
    </div>
    <p class="ratio-badge"></p>
    <dl class="contrast-grades"></dl>`;
  const sample = workspace.preview.querySelector('.contrast-colors');
  const badge = workspace.preview.querySelector('.ratio-badge');
  const grades = workspace.preview.querySelector('.contrast-grades');

  function update() {
    try {
      const fg = foreground.read();
      const bg = background.read();
      const result = calculateContrast(fg.value, bg.value);
      sample.style.color = result.colors.foreground;
      sample.style.backgroundColor = result.colors.background;
      badge.textContent =
        'Contrast Ratio: ' +
        result.ratioString +
        ' · ' +
        (result.wcagAA.normalText ? 'AA Pass' : 'AA Fail');
      grades.replaceChildren();
      for (const [name, passes] of [
        ['AA normal text', result.wcagAA.normalText],
        ['AA large text', result.wcagAA.largeText],
        ['AA UI components', result.wcagAA.uiComponents],
        ['AAA normal text', result.wcagAAA.normalText],
        ['AAA large text', result.wcagAAA.largeText],
      ]) {
        const label = document.createElement('dt');
        const grade = document.createElement('dd');
        label.textContent = name;
        grade.textContent = passes ? 'Pass' : 'Fail';
        grades.append(label, grade);
      }
      const markdown = format.value === 'Markdown Badge Report';
      workspace.show({
        text: contrastCheckerTool.run(
          JSON.stringify({ foreground: fg.value, background: bg.value }),
          'Check Contrast',
          { outputFormat: format.value },
        ),
        extension: markdown ? 'md' : 'json',
        mime: markdown ? 'text/markdown' : 'application/json',
        message:
          'Contrast ratio ' +
          result.ratioString +
          '. ' +
          (result.wcagAA.normalText
            ? 'AA normal text passes.'
            : 'AA normal text fails.'),
      });
      workspace.preview.hidden = false;
    } catch (error) {
      workspace.preview.hidden = true;
      workspace.show({ message: error.message, error: true });
    }
  }

  const clearConfiguration = workspace.configuration((text) => {
    if (!text) throw new Error('Enter two colors or a JSON configuration.');
    let fields;
    if (text.startsWith('{')) {
      const config = JSON.parse(text);
      fields = [
        config.foreground ?? defaults.foreground,
        config.background ?? defaults.background,
      ];
    } else {
      // A comma inside rgb() or hsl() is part of the color.
      fields = text
        .split(/[,;\n](?![^()]*\))/)
        .map((value) => value.trim())
        .filter(Boolean);
      if (fields.length !== 2)
        throw new Error('Enter two colors or a JSON configuration.');
    }
    fields.forEach(parseColor);
    [foreground.text.value, background.text.value] = fields;
    update();
  });
  workspace.actions({
    reset() {
      foreground.text.value = defaults.foreground;
      background.text.value = defaults.background;
      format.value = formatOption.default;
      clearConfiguration();
      update();
    },
    clear() {
      foreground.text.value = background.text.value = '';
      clearConfiguration();
      workspace.preview.hidden = true;
      workspace.show({ message: 'Enter two colors to check their contrast.' });
    },
  });
  update();
}
