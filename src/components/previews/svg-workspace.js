import { createSelectControl } from '../controls/visual-controls.js';
import { copyToClipboard, downloadFile } from '../../core/file-utils.js';
import {
  optimizeSvg,
  svgOptimizerTool,
} from '../../tools/svg/svg-optimizer.js';
import {
  sanitizeSvgMarkup,
  svgPreviewTool,
} from '../../tools/svg/svg-preview.js';

function createSvgWorkspace(controls, results, id) {
  const preview = document.createElement('div');
  preview.className = 'svg-results-preview';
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
    inputArea(label, value, onChange) {
      const field = document.createElement('div');
      field.className = 'qr-field';
      field.innerHTML = `
        <label for="svg-input-code">${label}</label>
        <textarea id="svg-input-code" rows="8" spellcheck="false" style="font-family:var(--font-mono);font-size:12px;line-height:1.45;"></textarea>
      `;
      const textarea = field.querySelector('textarea');
      textarea.value = value;
      textarea.oninput = onChange;
      controls.append(field);
      return textarea;
    },
    fileUpload(onLoad) {
      const field = document.createElement('div');
      field.className = 'qr-field';
      field.innerHTML = `
        <label for="svg-file-upload">Upload SVG File</label>
        <input id="svg-file-upload" type="file" accept=".svg,image/svg+xml">
      `;
      const fileInput = field.querySelector('input');
      fileInput.onchange = async () => {
        const selected = fileInput.files[0];
        if (!selected) return;
        try {
          const content = await selected.text();
          onLoad(content);
        } catch {
          status.className = 'qr-status is-error';
          status.textContent = 'Unable to read the SVG file.';
        }
      };
      controls.append(field);
      return fileInput;
    },
  };
}

export function mountSvgOptimizer(controls, results, tool) {
  const initial = tool.example;
  const [formatOption] = tool.options;
  const workspace = createSvgWorkspace(controls, results, tool.id);

  const statsBadge = document.createElement('div');
  statsBadge.className = 'svg-optimizer-stats';
  statsBadge.style.cssText =
    'display:flex;gap:12px;margin-bottom:12px;font-size:12px;color:var(--muted);flex-wrap:wrap;';
  workspace.preview.append(statsBadge);

  const visualPreview = document.createElement('div');
  visualPreview.className = 'svg-render-container';
  visualPreview.style.cssText =
    'width:100%;min-height:220px;max-height:360px;display:flex;align-items:center;justify-content:center;background:var(--panel-alt);border:1px solid var(--line);border-radius:8px;overflow:hidden;padding:16px;box-sizing:border-box;margin-bottom:12px;';
  workspace.preview.append(visualPreview);

  const format = workspace.option(formatOption, update);
  const codeInput = workspace.inputArea('SVG Source Code', initial, update);
  const fileInput = workspace.fileUpload((content) => {
    codeInput.value = content;
    update();
  });

  function update() {
    const raw = codeInput.value;
    visualPreview.innerHTML = '';
    statsBadge.innerHTML = '';

    if (!raw.trim()) {
      workspace.show({ message: 'Enter or upload SVG code to optimize.' });
      return;
    }

    try {
      const res = optimizeSvg(raw);
      const sanitized = sanitizeSvgMarkup(res.optimized);
      visualPreview.innerHTML = sanitized;

      statsBadge.innerHTML = `
        <span>Original: <strong>${res.originalBytes} B</strong></span>
        <span>Optimized: <strong>${res.optimizedBytes} B</strong></span>
        <span>Savings: <strong style="color:var(--accent);">${res.savingsPercent}%</strong></span>
      `;

      const isStats = format.value === 'Detailed Compression Stats';
      const outputText = svgOptimizerTool.run(raw, 'Optimize SVG', {
        outputFormat: format.value,
      });

      workspace.show({
        text: outputText,
        extension: isStats ? 'json' : 'svg',
        mime: isStats ? 'application/json' : 'image/svg+xml',
        message: `Optimized SVG: ${res.savingsPercent}% reduction (${res.originalBytes} → ${res.optimizedBytes} bytes).`,
      });
    } catch (error) {
      visualPreview.innerHTML = `<span style="color:var(--bright);font-size:13px;">SVG Error: ${error.message}</span>`;
      workspace.show({ message: error.message, error: true });
    }
  }

  workspace.actions({
    reset() {
      codeInput.value = initial;
      format.value = formatOption.default;
      fileInput.value = '';
      update();
    },
    clear() {
      codeInput.value = '';
      fileInput.value = '';
      visualPreview.innerHTML = '';
      statsBadge.innerHTML = '';
      workspace.show({ message: 'Enter or upload SVG code to optimize.' });
    },
  });

  update();
}

export function mountSvgPreview(controls, results, tool) {
  const initial = tool.example;
  const [bgOption] = tool.options;
  const workspace = createSvgWorkspace(controls, results, tool.id);

  const visualPreview = document.createElement('div');
  visualPreview.className = 'svg-render-container';
  visualPreview.style.cssText =
    'width:100%;min-height:260px;max-height:400px;display:flex;align-items:center;justify-content:center;border:1px solid var(--line);border-radius:8px;overflow:hidden;padding:16px;box-sizing:border-box;margin-bottom:12px;transition:background 0.2s ease;';
  workspace.preview.append(visualPreview);

  const bgSelect = workspace.option(bgOption, updateBg);
  const codeInput = workspace.inputArea('SVG Source Code', initial, update);
  const fileInput = workspace.fileUpload((content) => {
    codeInput.value = content;
    update();
  });

  function updateBg() {
    const val = bgSelect.value;
    if (val.includes('Dark')) {
      visualPreview.style.background = '#171717';
      visualPreview.style.backgroundImage = 'none';
    } else if (val.includes('Light')) {
      visualPreview.style.background = '#F5F5F5';
      visualPreview.style.backgroundImage = 'none';
    } else {
      // Checkerboard
      visualPreview.style.backgroundColor = '#202020';
      visualPreview.style.backgroundImage =
        'linear-gradient(45deg, #2a2a2a 25%, transparent 25%), linear-gradient(-45deg, #2a2a2a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #2a2a2a 75%), linear-gradient(-45deg, transparent 75%, #2a2a2a 75%)';
      visualPreview.style.backgroundSize = '20px 20px';
      visualPreview.style.backgroundPosition =
        '0 0, 0 10px, 10px -10px, -10px 0px';
    }
  }

  function update() {
    const raw = codeInput.value;
    visualPreview.innerHTML = '';

    if (!raw.trim()) {
      workspace.show({ message: 'Enter or upload SVG code to preview.' });
      return;
    }

    try {
      const sanitized = sanitizeSvgMarkup(raw);
      visualPreview.innerHTML = sanitized;

      workspace.show({
        text: sanitized,
        extension: 'svg',
        mime: 'image/svg+xml',
        message: 'SVG preview rendered and sanitized successfully.',
      });
    } catch (error) {
      visualPreview.innerHTML = `<span style="color:var(--bright);font-size:13px;">SVG Error: ${error.message}</span>`;
      workspace.show({ message: error.message, error: true });
    }
  }

  updateBg();

  workspace.actions({
    reset() {
      codeInput.value = initial;
      bgSelect.value = bgOption.default;
      fileInput.value = '';
      updateBg();
      update();
    },
    clear() {
      codeInput.value = '';
      fileInput.value = '';
      visualPreview.innerHTML = '';
      workspace.show({ message: 'Enter or upload SVG code to preview.' });
    },
  });

  update();
}
