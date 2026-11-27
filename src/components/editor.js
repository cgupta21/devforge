/**
 * DevForge Reusable Input & Output Editor Component
 * Includes line numbers, line/col tracking, character & byte stats,
 * word wrap toggle, drag-and-drop file upload, copy, and fullscreen toggle.
 */

import { formatBytes } from '../core/file-utils.js';

export function createEditorPair(container, options = {}) {
  const {
    inputLabel = 'INPUT',
    outputLabel = 'OUTPUT',
    initialInput = '',
    onInputChange = () => {},
  } = options;

  container.innerHTML = `
    <div class="editors-container">
      <!-- Input Panel -->
      <section class="editor-panel" id="panel-input">
        <div class="editor-head">
          <div class="editor-head-left">
            <span class="editor-title">${inputLabel}</span>
            <span class="editor-stats" id="in-stats">0 chars · 0 B</span>
          </div>
          <div class="editor-head-actions">
            <button class="ghost action-wrap" title="Toggle word wrap">Wrap</button>
            <button class="ghost action-fullscreen" title="Toggle fullscreen">⛶</button>
            <label class="ghost file-label">Upload<input type="file" class="file-upload-input" hidden></label>
            <button class="ghost action-clear" title="Clear input">Clear</button>
          </div>
        </div>
        <div class="editor-drop-zone">
          <div class="line-numbers" id="in-lines">1</div>
          <textarea id="editor-input" spellcheck="false" placeholder="Enter or drop data here…"></textarea>
        </div>
        <div class="editor-foot">
          <span class="cursor-pos" id="in-cursor">Ln 1, Col 1</span>
        </div>
      </section>

      <!-- Output Panel -->
      <section class="editor-panel" id="panel-output">
        <div class="editor-head">
          <div class="editor-head-left">
            <span class="editor-title">${outputLabel}</span>
            <span class="editor-stats" id="out-stats">0 chars · 0 B</span>
          </div>
          <div class="editor-head-actions">
            <button class="ghost action-wrap" title="Toggle word wrap">Wrap</button>
            <button class="ghost action-fullscreen" title="Toggle fullscreen">⛶</button>
            <button class="ghost action-copy" title="Copy output">Copy</button>
            <button class="ghost action-download" title="Download output">Save</button>
          </div>
        </div>
        <div class="editor-drop-zone">
          <div class="line-numbers" id="out-lines">1</div>
          <textarea id="editor-output" readonly spellcheck="false" placeholder="Processed output will appear here…"></textarea>
        </div>
        <div class="editor-foot">
          <span class="cursor-pos" id="out-cursor">Ln 1, Col 1</span>
        </div>
      </section>
    </div>
  `;

  const inputEl = container.querySelector('#editor-input');
  const outputEl = container.querySelector('#editor-output');
  const inLines = container.querySelector('#in-lines');
  const outLines = container.querySelector('#out-lines');
  const inStats = container.querySelector('#in-stats');
  const outStats = container.querySelector('#out-stats');
  const inCursor = container.querySelector('#in-cursor');
  const outCursor = container.querySelector('#out-cursor');

  function updateLineNumbers(textarea, lineNumEl) {
    const lineCount = (textarea.value.match(/\n/g) || []).length + 1;
    let numbers = '';
    for (let i = 1; i <= lineCount; i++) {
      numbers += `${i}\n`;
    }
    lineNumEl.textContent = numbers;
  }

  function updateCursorPos(textarea, cursorEl) {
    const val = textarea.value.slice(0, textarea.selectionStart);
    const lines = val.split('\n');
    const line = lines.length;
    const col = lines[lines.length - 1].length + 1;
    cursorEl.textContent = `Ln ${line}, Col ${col}`;
  }

  function updateStats(text, statEl) {
    const bytes = new TextEncoder().encode(text).length;
    statEl.textContent = `${text.length} chars · ${formatBytes(bytes)}`;
  }

  // Sync scroll
  inputEl.addEventListener('scroll', () => {
    inLines.scrollTop = inputEl.scrollTop;
  });
  outputEl.addEventListener('scroll', () => {
    outLines.scrollTop = outputEl.scrollTop;
  });

  // Input events
  inputEl.addEventListener('input', () => {
    updateLineNumbers(inputEl, inLines);
    updateStats(inputEl.value, inStats);
    updateCursorPos(inputEl, inCursor);
    onInputChange(inputEl.value);
  });

  inputEl.addEventListener('keyup', () => updateCursorPos(inputEl, inCursor));
  inputEl.addEventListener('click', () => updateCursorPos(inputEl, inCursor));

  outputEl.addEventListener('keyup', () =>
    updateCursorPos(outputEl, outCursor),
  );
  outputEl.addEventListener('click', () =>
    updateCursorPos(outputEl, outCursor),
  );

  // Word wrap toggles
  container.querySelectorAll('.action-wrap').forEach((btn) => {
    btn.onclick = () => {
      const panel = btn.closest('.editor-panel');
      const ta = panel.querySelector('textarea');
      const isWrapped = ta.style.whiteSpace === 'pre-wrap';
      ta.style.whiteSpace = isWrapped ? 'pre' : 'pre-wrap';
      btn.classList.toggle('active', !isWrapped);
    };
  });

  // Fullscreen toggles
  container.querySelectorAll('.action-fullscreen').forEach((btn) => {
    btn.onclick = () => {
      const panel = btn.closest('.editor-panel');
      panel.classList.toggle('fullscreen');
      btn.textContent = panel.classList.contains('fullscreen') ? '✖' : '⛶';
    };
  });

  // Drag-and-drop file upload on input drop zone
  const dropZone = container.querySelector('#panel-input .editor-drop-zone');
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });
  dropZone.addEventListener('drop', async (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file) {
      inputEl.value = await file.text();
      inputEl.dispatchEvent(new Event('input'));
    }
  });

  // File upload input button
  const fileInput = container.querySelector('.file-upload-input');
  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) {
      inputEl.value = await file.text();
      inputEl.dispatchEvent(new Event('input'));
    }
  });

  if (initialInput) {
    inputEl.value = initialInput;
    updateLineNumbers(inputEl, inLines);
    updateStats(initialInput, inStats);
  }

  return {
    getInput: () => inputEl.value,
    setInput: (val) => {
      inputEl.value = val;
      updateLineNumbers(inputEl, inLines);
      updateStats(val, inStats);
      updateCursorPos(inputEl, inCursor);
    },
    getOutput: () => outputEl.value,
    setOutput: (val) => {
      outputEl.value = val;
      updateLineNumbers(outputEl, outLines);
      updateStats(val, outStats);
      updateCursorPos(outputEl, outCursor);
    },
    clear: () => {
      inputEl.value = '';
      outputEl.value = '';
      updateLineNumbers(inputEl, inLines);
      updateLineNumbers(outputEl, outLines);
      updateStats('', inStats);
      updateStats('', outStats);
    },
    inputEl,
    outputEl,
  };
}
