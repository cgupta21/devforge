/**
 * DevForge Security Workspace Components
 * Dedicated, responsive control surfaces for the twelve Security utilities.
 * Every operation executes locally through the existing Web Worker and tool
 * engines. No input, key, token or result is persisted or transmitted.
 */

import { copyToClipboard, downloadFile } from '../../core/file-utils.js';
import { updateMachineState } from '../machine.js';

const SECURITY_TOOL_IDS = [
  'hash',
  'multi-hash',
  'file-checksum',
  'hmac-generator',
  'hmac-verifier',
  'jwt-decoder',
  'jwt-verifier',
  'aes-encrypt',
  'aes-decrypt',
  'password-strength',
  'rsa-keygen',
  'rsa-signature',
];

const AES_DECRYPT_FIXTURE = JSON.stringify(
  {
    devforge: 'AES-256-GCM-ENVELOPE',
    version: 1,
    cipher: 'AES-256-GCM',
    kdf: 'PBKDF2-HMAC-SHA-256',
    salt: 'ABEiM0RVZneImaq7zN3u/w==',
    iv: 'CgsMDQ4PEBESExQV',
    ciphertext:
      'j2wum0qXcKFdCLi4cB6lC4fvQHWLBip3HCSeSTaiw/jgmuLrShUgC6uU2sDWZttDw13kx0lxgwbIa+DKUnWYgvjdxosrQUosyZM3',
    iterations: 100000,
    details: {
      kdf: {
        algorithm: 'PBKDF2-HMAC-SHA-256',
        iterations: 100000,
        salt: 'ABEiM0RVZneImaq7zN3u/w==',
      },
      cipher: {
        algorithm: 'AES-256-GCM',
        iv: 'CgsMDQ4PEBESExQV',
        tagLength: 128,
        ciphertext:
          'j2wum0qXcKFdCLi4cB6lC4fvQHWLBip3HCSeSTaiw/jgmuLrShUgC6uU2sDWZttDw13kx0lxgwbIa+DKUnWYgvjdxosrQUosyZM3',
      },
    },
  },
  null,
  2,
);

const HMAC_DEFAULT_SIGNATURE =
  '07e2dc784b5935a68f5ba010e1e88f96fde39518fc95779084790e059d1b0d5d';

const JWT_DEFAULT_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkRldkZvcmdlIFVzZXIiLCJhZG1pbiI6dHJ1ZSwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE5MTYyMzkwMjJ9.P1yV9owBr28RECYXPOFQC0PiCvAoYmBrTUKJ9He4HLA';

export function isSecurityTool(toolId) {
  return SECURITY_TOOL_IDS.includes(toolId);
}

export function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character],
  );
}

export function fieldHtml({
  id,
  label,
  type = 'text',
  placeholder = '',
  hint = '',
  rows = 4,
  inputmode = '',
  min = '',
  max = '',
  step = '',
  autocomplete = 'off',
}) {
  const attributes = [
    `id="${id}"`,
    `spellcheck="false"`,
    `autocomplete="${autocomplete}"`,
    `aria-label="${escapeHtml(label)}"`,
    placeholder ? `placeholder="${escapeHtml(placeholder)}"` : '',
    inputmode ? `inputmode="${inputmode}"` : '',
    min !== '' ? `min="${min}"` : '',
    max !== '' ? `max="${max}"` : '',
    step !== '' ? `step="${step}"` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const control =
    type === 'textarea'
      ? `<textarea ${attributes} rows="${rows}"></textarea>`
      : `<input ${attributes} type="${type}" />`;
  return `<div class="qr-field sec-field">
    <label for="${id}">${label}</label>
    ${control}
    ${hint ? `<small class="sec-hint">${hint}</small>` : ''}
  </div>`;
}

export function secretFieldHtml({
  id,
  label,
  placeholder = '',
  hint = '',
  autocomplete = 'new-password',
}) {
  return `<div class="qr-field sec-field">
    <label for="${id}">${label}</label>
    <div class="sec-secret-row">
      <input id="${id}" type="password" spellcheck="false" autocomplete="${autocomplete}" aria-label="${escapeHtml(label)}" placeholder="${escapeHtml(placeholder)}" />
      <button type="button" class="btn-secondary sec-toggle" data-target="${id}" aria-label="Show ${escapeHtml(label)}">Show</button>
    </div>
    ${hint ? `<small class="sec-hint">${hint}</small>` : ''}
  </div>`;
}

export function selectFieldHtml({ id, label, choices, selected, hint = '' }) {
  const options = choices
    .map((choice) => {
      const value = typeof choice === 'string' ? choice : choice.value;
      const text = typeof choice === 'string' ? choice : choice.label;
      return `<option value="${escapeHtml(value)}" ${value === selected ? 'selected' : ''}>${escapeHtml(text)}</option>`;
    })
    .join('');
  return `<div class="qr-field sec-field">
    <label for="${id}">${label}</label>
    <select id="${id}" aria-label="${escapeHtml(label)}">${options}</select>
    ${hint ? `<small class="sec-hint">${hint}</small>` : ''}
  </div>`;
}

export function noticeHtml(text, tone = 'info') {
  return `<div class="sec-notice ${tone === 'warn' ? 'is-warn' : ''}" role="note">${text}</div>`;
}

export function outputPanelHtml(prefix, ariaLabel, rows = 12) {
  return `<div class="sec-output-head">
      <span class="sec-output-title">OUTPUT</span>
      <span class="sec-badge" id="${prefix}-badge" hidden></span>
    </div>
    <textarea id="${prefix}-output" class="sec-output" aria-label="${escapeHtml(ariaLabel)}" readonly spellcheck="false" rows="${rows}" placeholder="Result appears here…"></textarea>
    <div class="sec-output-actions">
      <button type="button" class="btn-secondary" id="${prefix}-copy" disabled>Copy</button>
      <button type="button" class="btn-secondary" id="${prefix}-download" disabled>Download</button>
      <button type="button" class="btn-secondary" id="${prefix}-clear">Clear</button>
      <button type="button" class="btn-secondary" id="${prefix}-reset">Reset Defaults</button>
    </div>
    <p class="sec-status qr-status" id="${prefix}-status" role="status" aria-live="polite">Ready</p>`;
}

export function mountShell(
  container,
  tool,
  {
    className,
    notice,
    controlsHtml,
    previewHtml,
    kicker = 'SECURITY / LOCAL PRECISION',
    workspaceClass = 'security-workspace',
  },
) {
  container.innerHTML = '';
  container.style.display = 'block';
  const wrapper = document.createElement('div');
  wrapper.className = `visual-tool-workspace ${workspaceClass} ${className}`;
  wrapper.innerHTML = `<div class="visual-controls-col sec-controls">
      <div class="sec-heading">
        <span class="sec-kicker">${kicker}</span>
        <h2>${escapeHtml(tool.name)}</h2>
      </div>
      ${notice ? noticeHtml(notice) : ''}
      ${controlsHtml}
    </div>
    <div class="visual-preview-col sec-preview">
      ${previewHtml}
    </div>`;
  container.appendChild(wrapper);
  return wrapper;
}

export function setStatus(element, text, state = 'idle') {
  if (!element) return;
  element.textContent = text;
  element.classList.toggle('is-success', state === 'success');
  element.classList.toggle('is-error', state === 'error');
}

export function setBadge(element, text, tone = 'neutral') {
  if (!element) return;
  element.hidden = !text;
  element.textContent = text;
  element.className = `sec-badge ${
    tone === 'ok' ? 'is-ok' : tone === 'warn' ? 'is-warn' : ''
  }`;
}

export function wireSecretToggles(root) {
  root.querySelectorAll('.sec-toggle').forEach((button) => {
    button.addEventListener('click', () => {
      const input = root.querySelector(`#${button.dataset.target}`);
      if (!input) return;
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      button.textContent = reveal ? 'Hide' : 'Show';
      button.setAttribute(
        'aria-label',
        `${reveal ? 'Hide' : 'Show'} ${input.getAttribute('aria-label') || 'value'}`,
      );
    });
  });
}

const runners = new WeakMap();

function startWorker(toolId, input, action, options) {
  const worker = new Worker(new URL('../../worker.js', import.meta.url), {
    type: 'module',
  });
  let finished = false;
  let settle;
  const promise = new Promise((resolve, reject) => {
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      worker.terminate();
    };
    settle = {
      resolve: (value) => {
        finish();
        resolve(value);
      },
      reject: (error) => {
        finish();
        reject(error);
      },
    };
    const timer = setTimeout(() => {
      settle.reject(new Error('Operation exceeded the safety time limit.'));
    }, 60000);
    worker.onmessage = (event) => {
      const { result, error } = event.data || {};
      if (error) settle.reject(new Error(error));
      else settle.resolve(result);
    };
    worker.onerror = (event) => {
      settle.reject(new Error(event.message || 'Worker execution failed.'));
    };
    worker.postMessage({ id: toolId, input, action, options });
  });
  return {
    worker,
    promise,
    cancel: () => settle.reject(new Error('Operation superseded.')),
  };
}

export function createRunner({
  root,
  toolId,
  opType,
  statusEl,
  buttons,
  onResult,
  onError,
}) {
  let revision = 0;
  let active = null;
  const setBusy = (busy) => {
    for (const button of buttons) button.disabled = busy;
  };
  const cancel = () => {
    revision += 1;
    if (active) {
      active.cancel();
      active = null;
    }
    setBusy(false);
    updateMachineState(document, 'idle', opType);
  };
  runners.set(root, { cancel });
  window.addEventListener('pagehide', cancel, { once: true });
  const run = async (input, action, options = {}) => {
    const current = ++revision;
    if (active) {
      active.cancel();
      active = null;
    }
    setBusy(true);
    setStatus(statusEl, 'Processing locally…', 'processing');
    updateMachineState(document, 'processing', opType);
    const task = startWorker(toolId, input, action, options);
    active = task;
    try {
      const result = await task.promise;
      if (current !== revision || !root.isConnected) return;
      active = null;
      onResult(result);
    } catch (error) {
      if (current !== revision || !root.isConnected) return;
      active = null;
      onError(error);
    } finally {
      if (current === revision) setBusy(false);
    }
  };
  return { run, cancel };
}

export function bindOutputActions(
  root,
  prefix,
  { getValue, filename, mime, onClear, onReset },
) {
  const output = root.querySelector(`#${prefix}-output`);
  const status = root.querySelector(`#${prefix}-status`);
  const copyButton = root.querySelector(`#${prefix}-copy`);
  const downloadButton = root.querySelector(`#${prefix}-download`);
  const clearButton = root.querySelector(`#${prefix}-clear`);
  const resetButton = root.querySelector(`#${prefix}-reset`);
  const refresh = () => {
    const hasValue = Boolean(getValue());
    if (copyButton) copyButton.disabled = !hasValue;
    if (downloadButton) downloadButton.disabled = !hasValue;
  };
  if (copyButton) {
    copyButton.addEventListener('click', async () => {
      const value = getValue();
      if (!value) return;
      const copied = await copyToClipboard(value);
      setStatus(
        status,
        copied
          ? 'Copied to clipboard.'
          : 'Clipboard unavailable. Select and copy manually.',
        copied ? 'success' : 'error',
      );
    });
  }
  if (downloadButton) {
    downloadButton.addEventListener('click', () => {
      const value = getValue();
      if (!value) return;
      downloadFile(filename(), value, mime());
      setStatus(status, 'Download prepared.', 'success');
    });
  }
  if (clearButton) {
    clearButton.addEventListener('click', () => {
      onClear();
      refresh();
      setStatus(status, 'Cleared.', 'idle');
    });
  }
  if (resetButton) {
    resetButton.addEventListener('click', () => {
      onReset();
      refresh();
      setStatus(status, 'Defaults restored.', 'idle');
    });
  }
  refresh();
  return {
    output,
    status,
    copyButton,
    downloadButton,
    clearButton,
    resetButton,
    refresh,
  };
}

export function wireInvalidation(root, controls, invalidate) {
  const cancelAndInvalidate = () => {
    runners.get(root)?.cancel();
    invalidate();
  };
  for (const control of controls) {
    if (!control) continue;
    control.addEventListener('input', cancelAndInvalidate);
    control.addEventListener('change', cancelAndInvalidate);
  }
}

export function resultTextarea(root, prefix) {
  return root.querySelector(`#${prefix}-output`);
}

export function setResult(output, value) {
  output.value = value;
}

// ---------------------------------------------------------------------------
// 1. SHA-256 Hash
// ---------------------------------------------------------------------------

function mountHash(container, tool) {
  const prefix = 'hash';
  const wrapper = mountShell(container, tool, {
    className: 'hash-workspace',
    notice:
      'SHA-256 is a one-way 256-bit digest. The same input always produces the same digest, so it is suitable for integrity checks, not encryption.',
    controlsHtml: `${fieldHtml({
      id: 'hash-message',
      label: 'Message / source text',
      type: 'textarea',
      rows: 7,
      placeholder: 'Enter the text to hash…',
    })}
    <div class="sec-actions">
      <button type="button" class="primary" id="hash-run">Hash</button>
    </div>`,
    previewHtml: outputPanelHtml(prefix, 'SHA-256 digest', 8),
  });

  const message = wrapper.querySelector('#hash-message');
  const runButton = wrapper.querySelector('#hash-run');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () => 'devforge-sha256.txt',
    mime: 'text/plain',
    onClear: () => {
      message.value = '';
      output.value = '';
      setBadge(badge, '');
    },
    onReset: () => {
      message.value = tool.example || 'DevForge';
      output.value = '';
      setBadge(badge, '');
    },
  });
  const runner = createRunner({
    root: wrapper,
    toolId: 'hash',
    opType: 'hashing',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      setResult(output, result);
      setBadge(badge, 'SHA-256', 'ok');
      actions.refresh();
      setStatus(
        status,
        `SHA-256 digest generated (${result.length} hex characters).`,
        'success',
      );
      updateMachineState(document, 'completed', 'hashing');
    },
    onError: (error) => {
      output.value = '';
      setBadge(badge, 'ERROR', 'warn');
      actions.refresh();
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'hashing');
    },
  });
  message.value = tool.example || 'DevForge';
  wireInvalidation(wrapper, [message], () => {
    if (!output.value) return;
    output.value = '';
    setBadge(badge, '');
    actions.refresh();
    setStatus(status, 'Input changed — run again to update.', 'idle');
  });
  runButton.addEventListener('click', () => {
    runner.run(message.value, 'Hash');
  });
}

// ---------------------------------------------------------------------------
// 2. Multi-Hash Generator
// ---------------------------------------------------------------------------

function mountMultiHash(container, tool) {
  const prefix = 'mh';
  const wrapper = mountShell(container, tool, {
    className: 'multi-hash-workspace',
    notice:
      'SHA-1 is included only for legacy compatibility and is not collision-resistant. Use SHA-256 or stronger for new integrity work.',
    controlsHtml: `${fieldHtml({
      id: 'mh-message',
      label: 'Message / source text',
      type: 'textarea',
      rows: 7,
      placeholder: 'Enter the text to hash…',
    })}
    ${selectFieldHtml({
      id: 'mh-format',
      label: 'Output format',
      choices: ['Hex (lowercase)', 'Hex (UPPERCASE)', 'Base64'],
      selected: 'Hex (lowercase)',
    })}
    <div class="sec-actions">
      <button type="button" class="primary" id="mh-run">Compute Hashes</button>
    </div>`,
    previewHtml: outputPanelHtml(
      prefix,
      'SHA-1, SHA-256, SHA-384 and SHA-512 digests',
      14,
    ),
  });

  const message = wrapper.querySelector('#mh-message');
  const format = wrapper.querySelector('#mh-format');
  const runButton = wrapper.querySelector('#mh-run');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () => 'devforge-multi-hash.json',
    mime: 'application/json',
    onClear: () => {
      message.value = '';
      output.value = '';
      setBadge(badge, '');
    },
    onReset: () => {
      message.value = tool.example || '';
      format.value = 'Hex (lowercase)';
      output.value = '';
      setBadge(badge, '');
    },
  });
  const runner = createRunner({
    root: wrapper,
    toolId: 'multi-hash',
    opType: 'hashing',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      setResult(output, result);
      setBadge(badge, '4 ALGORITHMS', 'ok');
      actions.refresh();
      setStatus(
        status,
        'SHA-1 (legacy), SHA-256, SHA-384 and SHA-512 digests generated.',
        'success',
      );
      updateMachineState(document, 'completed', 'hashing');
    },
    onError: (error) => {
      output.value = '';
      setBadge(badge, 'ERROR', 'warn');
      actions.refresh();
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'hashing');
    },
  });
  message.value = tool.example || '';
  wireInvalidation(wrapper, [message, format], () => {
    if (!output.value) return;
    output.value = '';
    setBadge(badge, '');
    actions.refresh();
    setStatus(status, 'Input changed — run again to update.', 'idle');
  });
  runButton.addEventListener('click', () => {
    runner.run(message.value, 'Compute Hashes', { format: format.value });
  });
}

// ---------------------------------------------------------------------------
// 3. File Checksum Calculator
// ---------------------------------------------------------------------------

function mountFileChecksum(container, tool) {
  const prefix = 'fc';
  const wrapper = mountShell(container, tool, {
    className: 'file-checksum-workspace',
    notice:
      'Checksums are computed locally from text or a selected local file. File bytes never leave the browser.',
    controlsHtml: `${fieldHtml({
      id: 'fc-content',
      label: 'Text content',
      type: 'textarea',
      rows: 7,
      placeholder: 'Paste text or choose a local file…',
    })}
    <div class="qr-field sec-field">
      <label for="fc-file">Local file (optional, 5 MB maximum)</label>
      <input id="fc-file" type="file" aria-label="Local file for checksum" />
      <small class="sec-hint" id="fc-file-name">No file selected — text content is used.</small>
    </div>
    ${selectFieldHtml({
      id: 'fc-algorithm',
      label: 'Hash algorithm',
      choices: ['SHA-256', 'SHA-384', 'SHA-512'],
      selected: 'SHA-256',
    })}
    ${fieldHtml({
      id: 'fc-expected',
      label: 'Expected checksum (optional)',
      placeholder: 'Paste an expected hex digest to verify…',
      hint: 'Comparison is case-insensitive. Leave blank to calculate only.',
    })}
    <div class="sec-actions">
      <button type="button" class="primary" id="fc-run">Calculate Checksum</button>
    </div>`,
    previewHtml: outputPanelHtml(
      prefix,
      'Checksum calculation and verification result',
      14,
    ),
  });

  const content = wrapper.querySelector('#fc-content');
  const fileInput = wrapper.querySelector('#fc-file');
  const fileName = wrapper.querySelector('#fc-file-name');
  const algorithm = wrapper.querySelector('#fc-algorithm');
  const expected = wrapper.querySelector('#fc-expected');
  const runButton = wrapper.querySelector('#fc-run');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  let fileBytes = null;

  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () => 'devforge-checksum.json',
    mime: 'application/json',
    onClear: () => {
      content.value = '';
      expected.value = '';
      fileBytes = null;
      fileInput.value = '';
      fileName.textContent = 'No file selected — text content is used.';
      output.value = '';
      setBadge(badge, '');
    },
    onReset: () => {
      content.value = 'DevForge Release Asset v4.0.0\nSigned Build Output';
      expected.value = '';
      fileBytes = null;
      fileInput.value = '';
      fileName.textContent = 'No file selected — text content is used.';
      algorithm.value = 'SHA-256';
      output.value = '';
      setBadge(badge, '');
    },
  });

  const runner = createRunner({
    root: wrapper,
    toolId: 'file-checksum',
    opType: 'hashing',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      setResult(output, result);
      let parsed = null;
      try {
        parsed = JSON.parse(result);
      } catch {
        parsed = null;
      }
      if (parsed && parsed.isMatch === true) {
        setBadge(badge, 'MATCH', 'ok');
        setStatus(status, 'Checksum matches the expected value.', 'success');
      } else if (parsed && parsed.isMatch === false) {
        setBadge(badge, 'MISMATCH', 'warn');
        setStatus(
          status,
          'Calculated checksum does NOT match the expected value.',
          'error',
        );
      } else {
        setBadge(badge, parsed?.algorithm || 'CALCULATED', 'ok');
        setStatus(status, 'Checksum calculated.', 'success');
      }
      actions.refresh();
      updateMachineState(document, 'completed', 'hashing');
    },
    onError: (error) => {
      output.value = '';
      setBadge(badge, 'ERROR', 'warn');
      actions.refresh();
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'hashing');
    },
  });

  fileInput.addEventListener('change', async () => {
    runners.get(wrapper)?.cancel();
    output.value = '';
    setBadge(badge, '');
    actions.refresh();
    const file = fileInput.files && fileInput.files[0];
    if (!file) {
      fileBytes = null;
      fileName.textContent = 'No file selected — text content is used.';
      setStatus(
        status,
        'File selection cleared. Run to hash the text.',
        'idle',
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      fileBytes = null;
      fileInput.value = '';
      fileName.textContent = 'File exceeds the 5 MB limit.';
      setStatus(status, 'Maximum file size is 5 MB.', 'error');
      return;
    }
    fileBytes = new Uint8Array(await file.arrayBuffer());
    fileName.textContent = `${file.name} — ${fileBytes.length} bytes`;
    setStatus(
      status,
      'File loaded locally. Run to calculate its checksum.',
      'idle',
    );
  });

  content.value = 'DevForge Release Asset v4.0.0\nSigned Build Output';
  wireInvalidation(wrapper, [content, algorithm, expected], () => {
    if (!output.value) return;
    output.value = '';
    setBadge(badge, '');
    actions.refresh();
    setStatus(status, 'Input changed — run again to update.', 'idle');
  });
  runButton.addEventListener('click', () => {
    const options = {
      algorithm: algorithm.value,
      expectedChecksum: expected.value,
    };
    if (fileBytes) options.rawBytes = fileBytes;
    runner.run(fileBytes ? '' : content.value, 'Calculate Checksum', options);
  });
}

// ---------------------------------------------------------------------------
// 4. HMAC Generator
// ---------------------------------------------------------------------------

function mountHmacGenerator(container, tool) {
  const prefix = 'hg';
  const wrapper = mountShell(container, tool, {
    className: 'hmac-workspace',
    notice:
      'HMAC proves message authenticity with a shared secret. The secret is used only in memory and is never stored or transmitted.',
    controlsHtml: `${fieldHtml({
      id: 'hg-message',
      label: 'Message',
      type: 'textarea',
      rows: 6,
      placeholder: 'Enter the message to authenticate…',
    })}
    ${secretFieldHtml({
      id: 'hg-key',
      label: 'Secret key',
      placeholder: 'Enter the shared secret…',
      hint: 'UTF-8 text, hexadecimal bytes or Base64 bytes.',
    })}
    ${selectFieldHtml({
      id: 'hg-key-format',
      label: 'Key format',
      choices: ['UTF-8', 'Hex', 'Base64'],
      selected: 'UTF-8',
    })}
    ${selectFieldHtml({
      id: 'hg-algorithm',
      label: 'HMAC algorithm',
      choices: ['SHA-256', 'SHA-384', 'SHA-512'],
      selected: 'SHA-256',
    })}
    ${selectFieldHtml({
      id: 'hg-output-format',
      label: 'Output format',
      choices: ['Hex (lowercase)', 'Hex (UPPERCASE)', 'Base64'],
      selected: 'Hex (lowercase)',
    })}
    <div class="sec-actions">
      <button type="button" class="primary" id="hg-run">Generate HMAC</button>
    </div>`,
    previewHtml: outputPanelHtml(prefix, 'HMAC signature', 8),
  });

  const message = wrapper.querySelector('#hg-message');
  const key = wrapper.querySelector('#hg-key');
  const keyFormat = wrapper.querySelector('#hg-key-format');
  const algorithm = wrapper.querySelector('#hg-algorithm');
  const outputFormat = wrapper.querySelector('#hg-output-format');
  const runButton = wrapper.querySelector('#hg-run');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () => 'devforge-hmac.txt',
    mime: 'text/plain',
    onClear: () => {
      message.value = '';
      key.value = '';
      output.value = '';
      setBadge(badge, '');
    },
    onReset: () => {
      message.value = 'DevForge Authenticated Payload';
      key.value = 'devforge_shared_secret_key_2026';
      keyFormat.value = 'UTF-8';
      algorithm.value = 'SHA-256';
      outputFormat.value = 'Hex (lowercase)';
      output.value = '';
      setBadge(badge, '');
    },
  });
  const runner = createRunner({
    root: wrapper,
    toolId: 'hmac-generator',
    opType: 'hashing',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      setResult(output, result);
      setBadge(badge, `HMAC-${algorithm.value}`, 'ok');
      actions.refresh();
      setStatus(
        status,
        `HMAC-${algorithm.value} signature generated (${result.length} characters).`,
        'success',
      );
      updateMachineState(document, 'completed', 'hashing');
    },
    onError: (error) => {
      output.value = '';
      setBadge(badge, 'ERROR', 'warn');
      actions.refresh();
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'hashing');
    },
  });
  message.value = 'DevForge Authenticated Payload';
  key.value = 'devforge_shared_secret_key_2026';
  wireInvalidation(
    wrapper,
    [message, key, keyFormat, algorithm, outputFormat],
    () => {
      if (!output.value) return;
      output.value = '';
      setBadge(badge, '');
      actions.refresh();
      setStatus(status, 'Input changed — run again to update.', 'idle');
    },
  );
  wireSecretToggles(wrapper);
  runButton.addEventListener('click', () => {
    runner.run(message.value, 'Generate HMAC', {
      secretKey: key.value,
      keyFormat: keyFormat.value.toLowerCase(),
      algorithm: algorithm.value,
      outputFormat: outputFormat.value,
    });
  });
}

// ---------------------------------------------------------------------------
// 5. HMAC Verifier
// ---------------------------------------------------------------------------

function mountHmacVerifier(container, tool) {
  const prefix = 'hv';
  const wrapper = mountShell(container, tool, {
    className: 'hmac-verifier-workspace',
    notice:
      'Verification uses Web Crypto comparison and returns explicit authentic or invalid status. A valid result confirms the message, key, and signature agree.',
    controlsHtml: `${fieldHtml({
      id: 'hv-message',
      label: 'Message',
      type: 'textarea',
      rows: 6,
      placeholder: 'Enter the authenticated message…',
    })}
    ${secretFieldHtml({
      id: 'hv-key',
      label: 'Secret key',
      placeholder: 'Enter the shared secret…',
    })}
    ${fieldHtml({
      id: 'hv-signature',
      label: 'Signature',
      type: 'textarea',
      rows: 4,
      placeholder: 'Paste the HMAC signature…',
    })}
    ${selectFieldHtml({
      id: 'hv-signature-format',
      label: 'Signature format',
      choices: ['hex', 'base64'],
      selected: 'hex',
    })}
    ${selectFieldHtml({
      id: 'hv-key-format',
      label: 'Key format',
      choices: ['UTF-8', 'Hex', 'Base64'],
      selected: 'UTF-8',
    })}
    ${selectFieldHtml({
      id: 'hv-algorithm',
      label: 'HMAC algorithm',
      choices: ['SHA-256', 'SHA-384', 'SHA-512'],
      selected: 'SHA-256',
    })}
    <div class="sec-actions">
      <button type="button" class="primary" id="hv-run">Verify HMAC</button>
    </div>`,
    previewHtml: outputPanelHtml(prefix, 'HMAC verification result', 10),
  });

  const message = wrapper.querySelector('#hv-message');
  const key = wrapper.querySelector('#hv-key');
  const signature = wrapper.querySelector('#hv-signature');
  const signatureFormat = wrapper.querySelector('#hv-signature-format');
  const keyFormat = wrapper.querySelector('#hv-key-format');
  const algorithm = wrapper.querySelector('#hv-algorithm');
  const runButton = wrapper.querySelector('#hv-run');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () => 'devforge-hmac-verification.json',
    mime: 'application/json',
    onClear: () => {
      message.value = '';
      key.value = '';
      signature.value = '';
      output.value = '';
      setBadge(badge, '');
    },
    onReset: () => {
      message.value = 'DevForge Authenticated Payload';
      key.value = 'devforge_shared_secret_key_2026';
      signature.value = HMAC_DEFAULT_SIGNATURE;
      signatureFormat.value = 'hex';
      keyFormat.value = 'UTF-8';
      algorithm.value = 'SHA-256';
      output.value = '';
      setBadge(badge, '');
    },
  });
  const runner = createRunner({
    root: wrapper,
    toolId: 'hmac-verifier',
    opType: 'verification',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      setResult(output, result);
      let parsed = null;
      try {
        parsed = JSON.parse(result);
      } catch {
        parsed = null;
      }
      const valid = parsed?.valid === true;
      setBadge(badge, valid ? 'AUTHENTIC' : 'INVALID', valid ? 'ok' : 'warn');
      actions.refresh();
      setStatus(
        status,
        valid
          ? 'Signature is authentic for this message and key.'
          : 'Signature does NOT match this message and key.',
        valid ? 'success' : 'error',
      );
      updateMachineState(
        document,
        valid ? 'completed' : 'error',
        'verification',
      );
    },
    onError: (error) => {
      output.value = '';
      setBadge(badge, 'ERROR', 'warn');
      actions.refresh();
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'verification');
    },
  });
  message.value = 'DevForge Authenticated Payload';
  key.value = 'devforge_shared_secret_key_2026';
  signature.value = HMAC_DEFAULT_SIGNATURE;
  wireInvalidation(
    wrapper,
    [message, key, signature, signatureFormat, keyFormat, algorithm],
    () => {
      if (!output.value) return;
      output.value = '';
      setBadge(badge, '');
      actions.refresh();
      setStatus(status, 'Input changed — run again to update.', 'idle');
    },
  );
  wireSecretToggles(wrapper);
  runButton.addEventListener('click', () => {
    runner.run(message.value, 'Verify HMAC', {
      secretKey: key.value,
      signature: signature.value,
      signatureFormat: signatureFormat.value,
      keyFormat: keyFormat.value.toLowerCase(),
      algorithm: algorithm.value,
    });
  });
}

// ---------------------------------------------------------------------------
// 6. JWT Decoder
// ---------------------------------------------------------------------------

function mountJwtDecoder(container, tool) {
  const prefix = 'jd';
  const wrapper = mountShell(container, tool, {
    className: 'jwt-decoder-workspace',
    notice:
      'Decoding only inspects the token. It does not verify the signature. Treat decoded claims as untrusted until the JWT Signature Verifier confirms them.',
    controlsHtml: `${fieldHtml({
      id: 'jd-token',
      label: 'Compact JWT token',
      type: 'textarea',
      rows: 8,
      placeholder: 'header.payload.signature',
    })}
    <div class="sec-actions">
      <button type="button" class="primary" id="jd-run">Decode JWT</button>
    </div>`,
    previewHtml: outputPanelHtml(
      prefix,
      'Decoded JWT header, payload and claims',
      18,
    ),
  });

  const token = wrapper.querySelector('#jd-token');
  const runButton = wrapper.querySelector('#jd-run');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () => 'devforge-jwt-decoded.json',
    mime: 'application/json',
    onClear: () => {
      token.value = '';
      output.value = '';
      setBadge(badge, '');
    },
    onReset: () => {
      token.value = tool.example || '';
      output.value = '';
      setBadge(badge, '');
    },
  });
  const runner = createRunner({
    root: wrapper,
    toolId: 'jwt-decoder',
    opType: 'decoding',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      setResult(output, result);
      setBadge(badge, 'DECODED — NOT VERIFIED', 'warn');
      actions.refresh();
      setStatus(
        status,
        'Token decoded. Signature authenticity has NOT been verified.',
        'success',
      );
      updateMachineState(document, 'completed', 'decoding');
    },
    onError: (error) => {
      output.value = '';
      setBadge(badge, 'ERROR', 'warn');
      actions.refresh();
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'decoding');
    },
  });
  token.value = tool.example || '';
  wireInvalidation(wrapper, [token], () => {
    if (!output.value) return;
    output.value = '';
    setBadge(badge, '');
    actions.refresh();
    setStatus(status, 'Input changed — run again to update.', 'idle');
  });
  runButton.addEventListener('click', () => {
    runner.run(token.value, 'Decode JWT');
  });
}

// ---------------------------------------------------------------------------
// 7. JWT Verifier
// ---------------------------------------------------------------------------

function mountJwtVerifier(container, tool) {
  const prefix = 'jv';
  const wrapper = mountShell(container, tool, {
    className: 'jwt-verifier-workspace',
    notice:
      'Signature verification uses HS256/384/512 or RS256/384/512 (RSASSA-PKCS1-v1_5) with a local key. The unsecured "none" algorithm is rejected, and algorithm confusion is blocked.',
    controlsHtml: `${fieldHtml({
      id: 'jv-token',
      label: 'Compact JWT token',
      type: 'textarea',
      rows: 7,
      placeholder: 'header.payload.signature',
    })}
    ${secretFieldHtml({
      id: 'jv-key',
      label: 'Secret or RSA public key',
      placeholder: 'Shared secret or -----BEGIN PUBLIC KEY----- PEM…',
      hint: 'Use a UTF-8 secret, hex/base64 bytes, or a PEM public key for RS algorithms.',
    })}
    ${selectFieldHtml({
      id: 'jv-key-format',
      label: 'Key format',
      choices: ['UTF-8', 'Hex', 'Base64', 'PEM (RSA)'],
      selected: 'UTF-8',
    })}
    ${selectFieldHtml({
      id: 'jv-algorithm',
      label: 'Expected algorithm',
      choices: [
        'Auto-detect',
        'HS256',
        'HS384',
        'HS512',
        'RS256',
        'RS384',
        'RS512',
      ],
      selected: 'Auto-detect',
    })}
    ${fieldHtml({
      id: 'jv-issuer',
      label: 'Expected issuer (optional)',
      placeholder: 'Expected iss claim',
    })}
    ${fieldHtml({
      id: 'jv-audience',
      label: 'Expected audience (optional)',
      placeholder: 'Expected aud claim',
    })}
    <div class="sec-actions">
      <button type="button" class="primary" id="jv-run">Verify Token</button>
    </div>`,
    previewHtml: outputPanelHtml(prefix, 'JWT verification result', 18),
  });

  const token = wrapper.querySelector('#jv-token');
  const key = wrapper.querySelector('#jv-key');
  const keyFormat = wrapper.querySelector('#jv-key-format');
  const algorithm = wrapper.querySelector('#jv-algorithm');
  const issuer = wrapper.querySelector('#jv-issuer');
  const audience = wrapper.querySelector('#jv-audience');
  const runButton = wrapper.querySelector('#jv-run');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () => 'devforge-jwt-verification.json',
    mime: 'application/json',
    onClear: () => {
      token.value = '';
      key.value = '';
      issuer.value = '';
      audience.value = '';
      output.value = '';
      setBadge(badge, '');
    },
    onReset: () => {
      token.value = JWT_DEFAULT_TOKEN;
      key.value = 'devforge_jwt_secret';
      keyFormat.value = 'UTF-8';
      algorithm.value = 'Auto-detect';
      issuer.value = '';
      audience.value = '';
      output.value = '';
      setBadge(badge, '');
    },
  });
  const runner = createRunner({
    root: wrapper,
    toolId: 'jwt-verifier',
    opType: 'verification',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      setResult(output, result);
      let parsed = null;
      try {
        parsed = JSON.parse(result);
      } catch {
        parsed = null;
      }
      const valid = parsed?.valid === true;
      const signatureValid = parsed?.signatureValid === true;
      const verificationStatus = parsed?.status || 'UNKNOWN RESULT';
      const badgeText = valid
        ? 'VERIFIED'
        : signatureValid
          ? verificationStatus.split(' ')[0]
          : 'SIGNATURE INVALID';
      setBadge(badge, badgeText, valid ? 'ok' : 'warn');
      actions.refresh();
      setStatus(
        status,
        valid
          ? 'JWT signature and requested claims are valid.'
          : `Verification failed: ${verificationStatus}`,
        valid ? 'success' : 'error',
      );
      updateMachineState(
        document,
        valid ? 'completed' : 'error',
        'verification',
      );
    },
    onError: (error) => {
      output.value = '';
      setBadge(badge, 'ERROR', 'warn');
      actions.refresh();
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'verification');
    },
  });
  token.value = JWT_DEFAULT_TOKEN;
  key.value = 'devforge_jwt_secret';
  wireInvalidation(
    wrapper,
    [token, key, keyFormat, algorithm, issuer, audience],
    () => {
      if (!output.value) return;
      output.value = '';
      setBadge(badge, '');
      actions.refresh();
      setStatus(status, 'Input changed — run again to update.', 'idle');
    },
  );
  wireSecretToggles(wrapper);
  runButton.addEventListener('click', () => {
    const expected = algorithm.value === 'Auto-detect' ? '' : algorithm.value;
    const format = keyFormat.value.startsWith('PEM')
      ? 'pem'
      : keyFormat.value.toLowerCase();
    runner.run(token.value, 'Verify Token', {
      secretKey: key.value,
      keyFormat: format,
      algorithm: expected,
      expectedIssuer: issuer.value,
      expectedAudience: audience.value,
    });
  });
}

// ---------------------------------------------------------------------------
// 8. AES Encryption
// ---------------------------------------------------------------------------

function mountAesEncrypt(container, tool) {
  const prefix = 'ae';
  const wrapper = mountShell(container, tool, {
    className: 'aes-encrypt-workspace',
    notice:
      'AES-256-GCM provides confidentiality and integrity. Every run generates a fresh 128-bit salt and 96-bit IV with Web Crypto. The password is never stored in the envelope.',
    controlsHtml: `${fieldHtml({
      id: 'ae-plaintext',
      label: 'Plaintext',
      type: 'textarea',
      rows: 7,
      placeholder: 'Enter the text to encrypt…',
    })}
    ${secretFieldHtml({
      id: 'ae-password',
      label: 'Encryption password',
      placeholder: 'At least 8 characters…',
      hint: 'Use a strong, unique passphrase. It cannot be recovered from the envelope.',
    })}
    ${selectFieldHtml({
      id: 'ae-iterations',
      label: 'PBKDF2 iterations',
      choices: [
        '600000 (Recommended Secure Default)',
        '250000 (Intermediate)',
        '100000 (Legacy Compatibility)',
        '1000000 (High Security)',
      ],
      selected: '600000 (Recommended Secure Default)',
    })}
    <div class="sec-actions">
      <button type="button" class="primary" id="ae-run">Encrypt</button>
    </div>`,
    previewHtml: outputPanelHtml(prefix, 'Versioned AES-256-GCM envelope', 16),
  });

  const plaintext = wrapper.querySelector('#ae-plaintext');
  const password = wrapper.querySelector('#ae-password');
  const iterations = wrapper.querySelector('#ae-iterations');
  const runButton = wrapper.querySelector('#ae-run');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () => 'devforge-aes-256-gcm.json',
    mime: 'application/json',
    onClear: () => {
      plaintext.value = '';
      password.value = '';
      output.value = '';
      setBadge(badge, '');
    },
    onReset: () => {
      plaintext.value = 'DevForge Top Secret Project Architecture and Design';
      password.value = 'StrongUserPassword2026!';
      iterations.value = '600000 (Recommended Secure Default)';
      output.value = '';
      setBadge(badge, '');
    },
  });
  const runner = createRunner({
    root: wrapper,
    toolId: 'aes-encrypt',
    opType: 'encryption',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      setResult(output, result);
      let parsed = null;
      try {
        parsed = JSON.parse(result);
      } catch {
        parsed = null;
      }
      setBadge(
        badge,
        parsed?.cipher === 'AES-256-GCM'
          ? 'AUTHENTICATED ENVELOPE'
          : 'ENCRYPTED',
        'ok',
      );
      actions.refresh();
      setStatus(
        status,
        `Encrypted with AES-256-GCM using ${parsed?.iterations || iterations.value} PBKDF2 iterations.`,
        'success',
      );
      updateMachineState(document, 'completed', 'encryption');
    },
    onError: (error) => {
      output.value = '';
      setBadge(badge, 'ERROR', 'warn');
      actions.refresh();
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'encryption');
    },
  });
  plaintext.value = 'DevForge Top Secret Project Architecture and Design';
  password.value = 'StrongUserPassword2026!';
  wireInvalidation(wrapper, [plaintext, password, iterations], () => {
    if (!output.value) return;
    output.value = '';
    setBadge(badge, '');
    actions.refresh();
    setStatus(status, 'Input changed — run again to update.', 'idle');
  });
  wireSecretToggles(wrapper);
  runButton.addEventListener('click', () => {
    runner.run(plaintext.value, 'Encrypt', {
      password: password.value,
      iterations: iterations.value,
    });
  });
}

// ---------------------------------------------------------------------------
// 9. AES Decryption
// ---------------------------------------------------------------------------

function mountAesDecrypt(container, tool) {
  const prefix = 'ad';
  const wrapper = mountShell(container, tool, {
    className: 'aes-decrypt-workspace',
    notice:
      'Decryption authenticates the GCM tag before returning plaintext. A wrong password or modified ciphertext produces an authentication error, never partial plaintext.',
    controlsHtml: `${fieldHtml({
      id: 'ad-envelope',
      label: 'Encrypted envelope (JSON)',
      type: 'textarea',
      rows: 10,
      placeholder: 'Paste a DevForge AES-256-GCM envelope…',
    })}
    ${secretFieldHtml({
      id: 'ad-password',
      label: 'Decryption password',
      placeholder: 'Enter the encryption password…',
    })}
    <div class="sec-actions">
      <button type="button" class="primary" id="ad-run">Decrypt</button>
    </div>`,
    previewHtml: outputPanelHtml(prefix, 'Decrypted plaintext', 12),
  });

  const envelope = wrapper.querySelector('#ad-envelope');
  const password = wrapper.querySelector('#ad-password');
  const runButton = wrapper.querySelector('#ad-run');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () => 'devforge-decrypted.txt',
    mime: 'text/plain',
    onClear: () => {
      envelope.value = '';
      password.value = '';
      output.value = '';
      setBadge(badge, '');
    },
    onReset: () => {
      envelope.value = AES_DECRYPT_FIXTURE;
      password.value = 'StrongUserPassword2026!';
      output.value = '';
      setBadge(badge, '');
    },
  });
  const runner = createRunner({
    root: wrapper,
    toolId: 'aes-decrypt',
    opType: 'decryption',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      setResult(output, result);
      setBadge(badge, 'AUTHENTICATED', 'ok');
      actions.refresh();
      setStatus(
        status,
        'Authentication tag verified. Plaintext decrypted locally.',
        'success',
      );
      updateMachineState(document, 'completed', 'decryption');
    },
    onError: (error) => {
      output.value = '';
      setBadge(badge, 'AUTHENTICATION FAILED', 'warn');
      actions.refresh();
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'decryption');
    },
  });
  envelope.value = AES_DECRYPT_FIXTURE;
  password.value = 'StrongUserPassword2026!';
  wireInvalidation(wrapper, [envelope, password], () => {
    if (!output.value) return;
    output.value = '';
    setBadge(badge, '');
    actions.refresh();
    setStatus(status, 'Input changed — run again to update.', 'idle');
  });
  wireSecretToggles(wrapper);
  runButton.addEventListener('click', () => {
    runner.run(envelope.value, 'Decrypt', { password: password.value });
  });
}

// ---------------------------------------------------------------------------
// 10. Password Strength Analyzer
// ---------------------------------------------------------------------------

function mountPasswordStrength(container, tool) {
  const prefix = 'ps';
  const wrapper = mountShell(container, tool, {
    className: 'password-strength-workspace',
    notice:
      'This is a heuristic strength estimate, not a guarantee. Entropy assumes uniform randomness and does not model every dictionary or mask attack.',
    controlsHtml: `${secretFieldHtml({
      id: 'ps-password',
      label: 'Password to analyze',
      placeholder: 'Enter a password…',
      hint: 'The password stays in this page and is never stored or sent anywhere.',
    })}
    <div class="sec-meter" id="ps-meter" role="img" aria-label="Password strength score 0 of 4">
      <span></span><span></span><span></span><span></span>
    </div>
    <div class="sec-actions">
      <button type="button" class="primary" id="ps-run">Analyze Strength</button>
    </div>`,
    previewHtml: outputPanelHtml(prefix, 'Password strength analysis', 16),
  });

  const password = wrapper.querySelector('#ps-password');
  const meter = wrapper.querySelector('#ps-meter');
  const runButton = wrapper.querySelector('#ps-run');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () => 'devforge-password-analysis.json',
    mime: 'application/json',
    onClear: () => {
      password.value = '';
      output.value = '';
      setBadge(badge, '');
      meter.className = 'sec-meter';
      meter.setAttribute('aria-label', 'Password strength score 0 of 4');
    },
    onReset: () => {
      password.value = tool.example || '';
      output.value = '';
      setBadge(badge, '');
      meter.className = 'sec-meter';
      meter.setAttribute('aria-label', 'Password strength score 0 of 4');
    },
  });
  const runner = createRunner({
    root: wrapper,
    toolId: 'password-strength',
    opType: 'inspection',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      setResult(output, result);
      let parsed = null;
      try {
        parsed = JSON.parse(result);
      } catch {
        parsed = null;
      }
      const score = Number(parsed?.score || 0);
      meter.className = `sec-meter score-${score}`;
      meter.setAttribute(
        'aria-label',
        `Password strength score ${score} of 4: ${parsed?.label || 'Unknown'}`,
      );
      const weak = score <= 1;
      setBadge(badge, parsed?.label || 'ANALYZED', weak ? 'warn' : 'ok');
      actions.refresh();
      setStatus(
        status,
        `Strength: ${parsed?.label || 'Unknown'} (${parsed?.entropyBits || 0} estimated entropy bits).`,
        weak ? 'error' : 'success',
      );
      updateMachineState(document, 'completed', 'inspection');
    },
    onError: (error) => {
      output.value = '';
      setBadge(badge, 'ERROR', 'warn');
      meter.className = 'sec-meter';
      meter.setAttribute('aria-label', 'Password strength score 0 of 4');
      actions.refresh();
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'inspection');
    },
  });
  password.value = tool.example || '';
  wireInvalidation(wrapper, [password], () => {
    if (!output.value) return;
    output.value = '';
    setBadge(badge, '');
    meter.className = 'sec-meter';
    meter.setAttribute('aria-label', 'Password strength score 0 of 4');
    actions.refresh();
    setStatus(status, 'Input changed — run again to update.', 'idle');
  });
  wireSecretToggles(wrapper);
  runButton.addEventListener('click', () => {
    runner.run(password.value, 'Analyze Strength');
  });
}

// ---------------------------------------------------------------------------
// 11. RSA Keypair Generator
// ---------------------------------------------------------------------------

function mountRsaKeygen(container, tool) {
  const prefix = 'rk';
  const wrapper = mountShell(container, tool, {
    className: 'rsa-keygen-workspace',
    notice:
      'The private key is generated in this tab and exists only in memory. Copy or download it before leaving. Never share the private key.',
    controlsHtml: `${selectFieldHtml({
      id: 'rk-size',
      label: 'Key size (bits)',
      choices: ['2048', '3072', '4096'],
      selected: '2048',
      hint: 'Larger keys are slower to generate. 2048 bits is the practical minimum; 3072 or 4096 is stronger.',
    })}
    <div class="sec-actions">
      <button type="button" class="primary" id="rk-run">Generate RSA Keypair</button>
    </div>`,
    previewHtml: `<div class="sec-output-head">
        <span class="sec-output-title">KEYPAIR</span>
        <span class="sec-badge" id="${prefix}-badge" hidden></span>
      </div>
      <div class="qr-field sec-field">
        <label for="rk-public">Public key (SPKI PEM)</label>
        <textarea id="rk-public" class="sec-output sec-key" aria-label="RSA public key PEM" readonly spellcheck="false" rows="8" placeholder="Public key appears here…"></textarea>
        <div class="sec-inline-actions">
          <button type="button" class="btn-secondary" id="rk-copy-public" disabled>Copy Public Key</button>
        </div>
      </div>
      <div class="qr-field sec-field">
        <label for="rk-private">Private key (PKCS#8 PEM)</label>
        <textarea id="rk-private" class="sec-output sec-key" aria-label="RSA private key PEM" readonly spellcheck="false" rows="12" placeholder="Private key appears here…"></textarea>
        <div class="sec-inline-actions">
          <button type="button" class="btn-secondary" id="rk-copy-private" disabled>Copy Private Key</button>
          <button type="button" class="btn-secondary" id="rk-download" disabled>Download PEM</button>
        </div>
      </div>
      <div class="sec-output-actions">
        <button type="button" class="btn-secondary" id="rk-clear">Clear</button>
        <button type="button" class="btn-secondary" id="rk-reset">Reset Defaults</button>
      </div>
      <p class="sec-status qr-status" id="${prefix}-status" role="status" aria-live="polite">Ready</p>`,
  });

  const size = wrapper.querySelector('#rk-size');
  const runButton = wrapper.querySelector('#rk-run');
  const publicOutput = wrapper.querySelector('#rk-public');
  const privateOutput = wrapper.querySelector('#rk-private');
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  const copyPublic = wrapper.querySelector('#rk-copy-public');
  const copyPrivate = wrapper.querySelector('#rk-copy-private');
  const downloadButton = wrapper.querySelector('#rk-download');
  const clearButton = wrapper.querySelector('#rk-clear');
  const resetButton = wrapper.querySelector('#rk-reset');

  const refresh = () => {
    const hasKeys = Boolean(publicOutput.value && privateOutput.value);
    copyPublic.disabled = !publicOutput.value;
    copyPrivate.disabled = !privateOutput.value;
    downloadButton.disabled = !hasKeys;
  };
  const clearKeys = () => {
    publicOutput.value = '';
    privateOutput.value = '';
    setBadge(badge, '');
    refresh();
  };
  copyPublic.addEventListener('click', async () => {
    if (!publicOutput.value) return;
    const copied = await copyToClipboard(publicOutput.value);
    setStatus(
      status,
      copied ? 'Public key copied to clipboard.' : 'Clipboard unavailable.',
      copied ? 'success' : 'error',
    );
  });
  copyPrivate.addEventListener('click', async () => {
    if (!privateOutput.value) return;
    const copied = await copyToClipboard(privateOutput.value);
    setStatus(
      status,
      copied
        ? 'Private key copied to clipboard. Handle with care.'
        : 'Clipboard unavailable.',
      copied ? 'success' : 'error',
    );
  });
  downloadButton.addEventListener('click', () => {
    if (!publicOutput.value || !privateOutput.value) return;
    downloadFile(
      'devforge-rsa-keypair.pem',
      `${publicOutput.value}\n${privateOutput.value}\n`,
      'application/x-pem-file',
    );
    setStatus(status, 'Keypair PEM download prepared.', 'success');
  });
  clearButton.addEventListener('click', () => {
    clearKeys();
    setStatus(status, 'Cleared.', 'idle');
  });
  resetButton.addEventListener('click', () => {
    size.value = '2048';
    clearKeys();
    setStatus(status, 'Defaults restored.', 'idle');
  });

  const runner = createRunner({
    root: wrapper,
    toolId: 'rsa-keygen',
    opType: 'generation',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      const publicMatch = result.match(
        /-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----/,
      );
      const privateMatch = result.match(
        /-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/,
      );
      publicOutput.value = publicMatch ? publicMatch[0] : '';
      privateOutput.value = privateMatch ? privateMatch[0] : '';
      setBadge(badge, `RSA-PSS ${size.value}-bit`, 'ok');
      refresh();
      setStatus(
        status,
        `RSA-PSS ${size.value}-bit keypair generated locally.`,
        'success',
      );
      updateMachineState(document, 'completed', 'generation');
    },
    onError: (error) => {
      clearKeys();
      setBadge(badge, 'ERROR', 'warn');
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'generation');
    },
  });

  wireInvalidation(wrapper, [size], () => {
    if (!publicOutput.value && !privateOutput.value) return;
    clearKeys();
    setStatus(status, 'Key size changed — generate a new keypair.', 'idle');
  });
  runButton.addEventListener('click', () => {
    runner.run('', 'Generate RSA Keypair', { modulusLength: size.value });
  });
}

// ---------------------------------------------------------------------------
// 12. RSA-PSS Digital Signature
// ---------------------------------------------------------------------------

function mountRsaSignature(container, tool) {
  const prefix = 'rs';
  const wrapper = mountShell(container, tool, {
    className: 'rsa-signature-workspace',
    notice:
      'RSA-PSS signs with a private key and verifies with the matching public key. Signing proves possession of the private key; verification confirms message integrity.',
    controlsHtml: `${selectFieldHtml({
      id: 'rs-operation',
      label: 'Operation',
      choices: ['Sign Message', 'Verify Signature'],
      selected: 'Sign Message',
    })}
    ${fieldHtml({
      id: 'rs-message',
      label: 'Message',
      type: 'textarea',
      rows: 6,
      placeholder: 'Enter the message to sign or verify…',
    })}
    ${selectFieldHtml({
      id: 'rs-hash',
      label: 'Hash algorithm',
      choices: ['SHA-256', 'SHA-384', 'SHA-512'],
      selected: 'SHA-256',
    })}
    ${selectFieldHtml({
      id: 'rs-output-format',
      label: 'Signature format',
      choices: ['hex', 'base64'],
      selected: 'hex',
    })}
    <div class="sec-operation-fields" data-operation="Sign Message">
      ${fieldHtml({
        id: 'rs-private-key',
        label: 'Private key (PKCS#8 PEM)',
        type: 'textarea',
        rows: 8,
        placeholder: '-----BEGIN PRIVATE KEY-----',
      })}
    </div>
    <div class="sec-operation-fields" data-operation="Verify Signature" hidden>
      ${fieldHtml({
        id: 'rs-public-key',
        label: 'Public key (SPKI PEM)',
        type: 'textarea',
        rows: 8,
        placeholder: '-----BEGIN PUBLIC KEY-----',
      })}
      ${fieldHtml({
        id: 'rs-signature',
        label: 'Signature',
        type: 'textarea',
        rows: 5,
        placeholder: 'Paste the signature to verify…',
      })}
      ${selectFieldHtml({
        id: 'rs-input-format',
        label: 'Signature input format',
        choices: ['hex', 'base64'],
        selected: 'hex',
      })}
    </div>
    <div class="sec-actions">
      <button type="button" class="primary" id="rs-run">Sign Message</button>
    </div>`,
    previewHtml: outputPanelHtml(
      prefix,
      'RSA-PSS signature or verification result',
      14,
    ),
  });

  const operation = wrapper.querySelector('#rs-operation');
  const message = wrapper.querySelector('#rs-message');
  const hash = wrapper.querySelector('#rs-hash');
  const outputFormat = wrapper.querySelector('#rs-output-format');
  const privateKey = wrapper.querySelector('#rs-private-key');
  const publicKey = wrapper.querySelector('#rs-public-key');
  const signature = wrapper.querySelector('#rs-signature');
  const inputFormat = wrapper.querySelector('#rs-input-format');
  const runButton = wrapper.querySelector('#rs-run');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () =>
      operation.value === 'Sign Message'
        ? 'devforge-rsa-signature.txt'
        : 'devforge-rsa-verification.json',
    mime: () =>
      operation.value === 'Sign Message' ? 'text/plain' : 'application/json',
    onClear: () => {
      message.value = '';
      privateKey.value = '';
      publicKey.value = '';
      signature.value = '';
      output.value = '';
      setBadge(badge, '');
    },
    onReset: () => {
      operation.value = 'Sign Message';
      syncOperation();
      message.value = tool.example || '';
      hash.value = 'SHA-256';
      outputFormat.value = 'hex';
      inputFormat.value = 'hex';
      privateKey.value = '';
      publicKey.value = '';
      signature.value = '';
      output.value = '';
      setBadge(badge, '');
    },
  });

  function syncOperation() {
    const signing = operation.value === 'Sign Message';
    runButton.textContent = signing ? 'Sign Message' : 'Verify Signature';
    wrapper.querySelectorAll('.sec-operation-fields').forEach((section) => {
      section.hidden = section.dataset.operation !== operation.value;
    });
  }

  const runner = createRunner({
    root: wrapper,
    toolId: 'rsa-signature',
    opType: 'signing',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      setResult(output, result);
      if (operation.value === 'Sign Message') {
        setBadge(badge, `RSA-PSS ${hash.value}`, 'ok');
        setStatus(
          status,
          `Signature generated in ${outputFormat.value} format.`,
          'success',
        );
        updateMachineState(document, 'completed', 'signing');
        return;
      }
      let parsed = null;
      try {
        parsed = JSON.parse(result);
      } catch {
        parsed = null;
      }
      const valid = parsed?.valid === true;
      setBadge(badge, valid ? 'AUTHENTIC' : 'INVALID', valid ? 'ok' : 'warn');
      setStatus(
        status,
        valid
          ? 'RSA-PSS signature is authentic for this message.'
          : 'RSA-PSS signature does NOT match this message and public key.',
        valid ? 'success' : 'error',
      );
      updateMachineState(
        document,
        valid ? 'completed' : 'error',
        'verification',
      );
    },
    onError: (error) => {
      output.value = '';
      setBadge(badge, 'ERROR', 'warn');
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(
        document,
        'error',
        operation.value === 'Sign Message' ? 'signing' : 'verification',
      );
    },
  });

  operation.addEventListener('change', () => {
    syncOperation();
    if (output.value) {
      output.value = '';
      setBadge(badge, '');
      actions.refresh();
      setStatus(status, 'Operation changed — run again to update.', 'idle');
    }
  });
  message.value = tool.example || '';
  wireInvalidation(
    wrapper,
    [
      message,
      hash,
      outputFormat,
      privateKey,
      publicKey,
      signature,
      inputFormat,
    ],
    () => {
      if (!output.value) return;
      output.value = '';
      setBadge(badge, '');
      actions.refresh();
      setStatus(status, 'Input changed — run again to update.', 'idle');
    },
  );
  runButton.addEventListener('click', () => {
    if (operation.value === 'Sign Message') {
      runner.run(message.value, 'Sign Message', {
        privateKey: privateKey.value,
        hashAlgorithm: hash.value,
        outputFormat: outputFormat.value,
      });
    } else {
      runner.run(message.value, 'Verify Signature', {
        publicKey: publicKey.value,
        signature: signature.value,
        hashAlgorithm: hash.value,
        inputFormat: inputFormat.value,
      });
    }
  });
  syncOperation();
}

// ---------------------------------------------------------------------------
// Public mount dispatcher
// ---------------------------------------------------------------------------

const mounts = {
  hash: mountHash,
  'multi-hash': mountMultiHash,
  'file-checksum': mountFileChecksum,
  'hmac-generator': mountHmacGenerator,
  'hmac-verifier': mountHmacVerifier,
  'jwt-decoder': mountJwtDecoder,
  'jwt-verifier': mountJwtVerifier,
  'aes-encrypt': mountAesEncrypt,
  'aes-decrypt': mountAesDecrypt,
  'password-strength': mountPasswordStrength,
  'rsa-keygen': mountRsaKeygen,
  'rsa-signature': mountRsaSignature,
};

export function mountSecurityTool(container, tool) {
  const mount = mounts[tool.id];
  if (!mount) return false;
  mount(container, tool);
  return true;
}
