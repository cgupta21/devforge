/**
 * DevForge DevOps Workspace Components
 * Dedicated, responsive workspaces for the .env File Editor and the
 * Git Command Builder. All parsing, editing and command generation run
 * locally in the browser. Generated commands are inert text and are never
 * executed. No input, credential or result is persisted or transmitted.
 */

import { copyToClipboard, downloadFile } from '../../core/file-utils.js';
import { updateMachineState } from '../machine.js';
import {
  parseDotenv,
  serializeEnvEntries,
  maskEnvSecrets,
  isEnvSecretKey,
} from '../../tools/devops/env-editor.js';
import {
  GIT_WORKFLOWS,
  GIT_FIELDS,
  GIT_SHELLS,
  GIT_DEFAULT_SHELL,
} from '../../tools/devops/git-command-builder.js';
import {
  escapeHtml,
  fieldHtml,
  selectFieldHtml,
  outputPanelHtml,
  mountShell,
  bindOutputActions,
  createRunner,
  setResult,
  setBadge,
  setStatus,
  resultTextarea,
  wireInvalidation,
} from './security-workspace.js';

const DEVOPS_TOOL_IDS = ['env-editor', 'git-command-builder'];

export function isDevOpsTool(toolId) {
  return DEVOPS_TOOL_IDS.includes(toolId);
}

const ENV_OPERATIONS = [
  'Format & Detect Duplicates',
  'Generate .env.example',
  'Convert to JSON',
];

function operationBadge(operation) {
  if (operation === 'Generate .env.example') return '.env.example';
  if (operation === 'Convert to JSON') return 'JSON';
  return 'FORMATTED';
}

// ---------------------------------------------------------------------------
// 1. .env File Editor
// ---------------------------------------------------------------------------

function mountEnvEditor(container, tool) {
  const prefix = 'env';
  const wrapper = mountShell(container, tool, {
    className: 'env-editor-workspace',
    workspaceClass: 'devops-workspace',
    kicker: 'DEVOPS / LOCAL PRECISION',
    notice:
      'Parsing, editing and export happen locally. Sensitive values are hidden in the variable preview by default; Copy and Download contain the values you generated.',
    controlsHtml: `${fieldHtml({
      id: 'env-source',
      label: '.env source',
      type: 'textarea',
      rows: 16,
      placeholder:
        'APP_NAME=DevForge\nAPP_PORT=3000\nAPI_KEY=demo_test_value_123',
    })}
    ${selectFieldHtml({
      id: 'env-operation',
      label: 'Operation',
      choices: ENV_OPERATIONS,
      selected: ENV_OPERATIONS[0],
      hint: 'All operations use the same local parser. Invalid lines are reported, never executed or expanded.',
    })}
    <div class="sec-actions">
      <button type="button" class="primary" id="env-run">Run Operation</button>
      <label class="btn-secondary devops-file-label" for="env-file">Import .env</label>
      <input id="env-file" type="file" accept=".env,text/plain" hidden>
      <button type="button" class="btn-secondary" id="env-example">Example</button>
    </div>`,
    previewHtml: `${outputPanelHtml(prefix, '.env operation output', 12)}
    <section class="devops-var-panel" id="env-var-panel" aria-label="Structured .env variables" hidden>
      <div class="devops-panel-head">
        <span class="sec-output-title">VARIABLES</span>
        <span class="sec-badge" id="env-var-badge" hidden></span>
      </div>
      <div class="sec-inline-actions devops-panel-actions">
        <button type="button" class="btn-secondary" id="env-add-var">Add variable</button>
        <label class="opt-checkbox devops-toggle">
          <input type="checkbox" id="env-show-secrets"> Show sensitive values
        </label>
      </div>
      <p class="sec-hint">Values whose names look sensitive are masked by default. Display masking is not encryption.</p>
      <div class="devops-var-rows" id="env-var-rows"></div>
      <div class="devops-masked-wrap">
        <span class="sec-output-title">MASKED PREVIEW</span>
        <pre class="devops-masked-preview" id="env-masked-preview" aria-label="Masked environment preview"></pre>
      </div>
      <p class="sec-status qr-status" id="env-var-status" role="status" aria-live="polite"></p>
    </section>`,
  });

  const source = wrapper.querySelector('#env-source');
  const operation = wrapper.querySelector('#env-operation');
  const runButton = wrapper.querySelector('#env-run');
  const fileInput = wrapper.querySelector('#env-file');
  const exampleButton = wrapper.querySelector('#env-example');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);
  const panel = wrapper.querySelector('#env-var-panel');
  const rowsContainer = wrapper.querySelector('#env-var-rows');
  const panelBadge = wrapper.querySelector('#env-var-badge');
  const panelStatus = wrapper.querySelector('#env-var-status');
  const addButton = wrapper.querySelector('#env-add-var');
  const showSecrets = wrapper.querySelector('#env-show-secrets');
  const maskedPreview = wrapper.querySelector('#env-masked-preview');
  let entries = [];

  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () => 'devforge-env-export.env',
    mime: () => 'text/plain;charset=utf-8',
    onClear: () => {
      source.value = '';
      output.value = '';
      hidePanel();
      setBadge(badge, '');
      actions.refresh();
    },
    onReset: () => {
      source.value = tool.example || '';
      operation.value = ENV_OPERATIONS[0];
      output.value = '';
      hidePanel();
      setBadge(badge, '');
      actions.refresh();
    },
  });

  function hidePanel() {
    panel.hidden = true;
    rowsContainer.innerHTML = '';
    panelBadge.hidden = true;
    maskedPreview.textContent = '';
    entries = [];
  }

  function notifyStale(message) {
    if (output.value) {
      output.value = '';
      setBadge(badge, '');
      actions.refresh();
    }
    setStatus(status, message, 'idle');
    updateMachineState(document, 'idle', 'processing');
  }

  function commitEntries(message) {
    source.value = serializeEnvEntries(entries);
    entries = parseDotenv(source.value).entries;
    renderRows();
    notifyStale(message);
  }

  function renderRows() {
    const variables = entries.filter((entry) => entry.type === 'var');
    const duplicates = new Set(
      parseDotenv(source.value).duplicates.map((key) => key),
    );
    rowsContainer.innerHTML = '';
    if (variables.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'sec-hint devops-empty';
      empty.textContent =
        'No valid variables found. Add one below or edit the source.';
      rowsContainer.appendChild(empty);
    }

    entries.forEach((entry, index) => {
      if (entry.type === 'comment') {
        const comment = document.createElement('p');
        comment.className = 'devops-comment-row';
        comment.textContent = entry.raw.trim();
        rowsContainer.appendChild(comment);
        return;
      }
      if (entry.type === 'invalid') {
        const invalid = document.createElement('p');
        invalid.className = 'devops-invalid-row';
        invalid.textContent = `Line ${entry.line}: ${entry.reason}`;
        rowsContainer.appendChild(invalid);
        return;
      }
      if (entry.type !== 'var') return;

      const row = document.createElement('div');
      row.className = 'devops-var-row';
      row.dataset.index = String(index);

      const keyLabel = document.createElement('label');
      keyLabel.className = 'devops-var-key';
      const keyText = document.createElement('span');
      keyText.textContent = 'Name';
      const keyInput = document.createElement('input');
      keyInput.type = 'text';
      keyInput.value = entry.key;
      keyInput.spellcheck = false;
      keyInput.autocomplete = 'off';
      keyInput.setAttribute(
        'aria-label',
        `Variable name for line ${entry.line}`,
      );
      keyLabel.append(keyText, keyInput);

      const valueLabel = document.createElement('label');
      valueLabel.className = 'devops-var-value';
      const valueText = document.createElement('span');
      valueText.textContent = 'Value';
      const valueInput = document.createElement('input');
      const masked = isEnvSecretKey(entry.key) && !showSecrets.checked;
      valueInput.type = masked ? 'password' : 'text';
      valueInput.value = entry.value;
      valueInput.spellcheck = false;
      valueInput.autocomplete = 'off';
      valueInput.setAttribute(
        'aria-label',
        masked ? `Sensitive value for ${entry.key}` : `Value for ${entry.key}`,
      );
      valueLabel.append(valueText, valueInput);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn-secondary devops-remove';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove variable ${entry.key}`);

      keyInput.addEventListener('change', () => {
        const nextKey = keyInput.value.trim();
        if (!nextKey) {
          setStatus(panelStatus, 'Variable name cannot be empty.', 'error');
          keyInput.value = entry.key;
          return;
        }
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(nextKey)) {
          setStatus(
            panelStatus,
            `Invalid variable name "${nextKey}". Use letters, numbers and underscores, starting with a letter or underscore.`,
            'error',
          );
          keyInput.value = entry.key;
          return;
        }
        const duplicate = entries.some(
          (item) =>
            item !== entry && item.type === 'var' && item.key === nextKey,
        );
        entry.key = nextKey;
        commitEntries(
          duplicate
            ? `Renamed to ${nextKey}. Duplicate key names are preserved and reported.`
            : `Renamed to ${nextKey}. Run the operation again to refresh output.`,
        );
      });

      valueInput.addEventListener('change', () => {
        entry.value = valueInput.value;
        commitEntries(
          'Variable value updated. Run the operation again to refresh output.',
        );
      });

      remove.addEventListener('click', () => {
        entries.splice(index, 1);
        commitEntries(
          `Removed ${entry.key}. Run the operation again to refresh output.`,
        );
      });

      row.append(keyLabel, valueLabel, remove);
      rowsContainer.appendChild(row);
    });

    const parsed = parseDotenv(source.value);
    const duplicateKeys = [...new Set(parsed.duplicates)];
    setBadge(
      panelBadge,
      `${variables.length} variable${variables.length === 1 ? '' : 's'}${
        duplicateKeys.length > 0 ? ` · ${duplicateKeys.length} duplicate` : ''
      }`,
      duplicateKeys.length > 0 || parsed.invalid.length > 0 ? 'warn' : 'ok',
    );
    panelBadge.hidden = false;
    maskedPreview.textContent = maskEnvSecrets(entries);
  }

  function refreshPanel() {
    const parsed = parseDotenv(source.value);
    entries = parsed.entries;
    panel.hidden = false;
    renderRows();
    if (parsed.duplicates.length > 0) {
      setStatus(
        panelStatus,
        `Duplicate keys detected: ${[...new Set(parsed.duplicates)].join(', ')}. All entries are preserved; JSON conversion uses the last value.`,
        'error',
      );
    } else if (parsed.invalid.length > 0) {
      setStatus(
        panelStatus,
        `${parsed.invalid.length} invalid line${parsed.invalid.length === 1 ? '' : 's'} preserved as warnings.`,
        'error',
      );
    } else {
      setStatus(
        panelStatus,
        'Structured variables match the .env source.',
        'success',
      );
    }
  }

  addButton.addEventListener('click', () => {
    let suffix = 1;
    let key = 'NEW_VARIABLE';
    while (entries.some((entry) => entry.type === 'var' && entry.key === key)) {
      suffix += 1;
      key = `NEW_VARIABLE_${suffix}`;
    }
    entries.push({
      type: 'var',
      key,
      value: '',
      quote: '',
      rawValue: '',
      comment: '',
      line: 0,
    });
    commitEntries(`Added ${key}. Run the operation again to refresh output.`);
    const lastRow = rowsContainer.querySelector(
      `.devops-var-row[data-index="${entries.length - 1}"]`,
    );
    lastRow?.querySelector('input')?.focus();
  });

  showSecrets.addEventListener('change', () => {
    rowsContainer.querySelectorAll('.devops-var-row').forEach((row) => {
      const entry = entries[Number(row.dataset.index)];
      const input = row.querySelector('.devops-var-value input');
      if (!entry || !input) return;
      const masked = isEnvSecretKey(entry.key) && !showSecrets.checked;
      input.type = masked ? 'password' : 'text';
      input.setAttribute(
        'aria-label',
        masked ? `Sensitive value for ${entry.key}` : `Value for ${entry.key}`,
      );
    });
  });

  exampleButton.addEventListener('click', () => {
    source.value = tool.example || '';
    operation.value = ENV_OPERATIONS[0];
    output.value = '';
    setBadge(badge, '');
    hidePanel();
    actions.refresh();
    setStatus(status, 'Example loaded. Run an operation to parse it.', 'idle');
  });

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setStatus(status, 'Maximum .env file size is 5 MB.', 'error');
      fileInput.value = '';
      return;
    }
    try {
      source.value = await file.text();
      output.value = '';
      setBadge(badge, '');
      hidePanel();
      actions.refresh();
      setStatus(
        status,
        `Imported ${file.name}. Run an operation to parse it.`,
        'idle',
      );
      updateMachineState(document, 'idle', 'processing');
    } catch (error) {
      setStatus(status, `Import failed: ${error.message}`, 'error');
    } finally {
      fileInput.value = '';
    }
  });

  const runner = createRunner({
    root: wrapper,
    toolId: 'env-editor',
    opType: 'processing',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      setResult(output, result);
      const selected = operation.value;
      setBadge(badge, operationBadge(selected), 'ok');
      actions.refresh();
      refreshPanel();
      const parsed = parseDotenv(source.value);
      if (parsed.duplicates.length > 0) {
        setStatus(
          status,
          `Completed. Duplicate keys detected: ${[...new Set(parsed.duplicates)].join(', ')}.`,
          'success',
        );
      } else if (parsed.invalid.length > 0) {
        setStatus(
          status,
          `Completed with ${parsed.invalid.length} invalid line${parsed.invalid.length === 1 ? '' : 's'} preserved.`,
          'success',
        );
      } else {
        setStatus(
          status,
          'Completed. Output matches the current .env source.',
          'success',
        );
      }
      updateMachineState(document, 'completed', 'processing');
    },
    onError: (error) => {
      output.value = '';
      hidePanel();
      setBadge(badge, 'ERROR', 'warn');
      actions.refresh();
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'processing');
    },
  });

  wireInvalidation(wrapper, [source, operation], () => {
    hidePanel();
    notifyStale('Input changed. Run the operation again.');
  });

  runButton.addEventListener('click', () => {
    runner.run(source.value, 'Format & Validate', {
      actionType: operation.value,
    });
  });

  source.value = tool.example || '';
}

// ---------------------------------------------------------------------------
// 2. Git Command Builder
// ---------------------------------------------------------------------------

function gitFieldHtml(workflow) {
  return workflow.fields
    .map((fieldId) => {
      const field = GIT_FIELDS[fieldId];
      return fieldHtml({
        id: `git-${fieldId}`,
        label: field.label,
        placeholder: field.placeholder,
        hint: field.hint,
      });
    })
    .join('');
}

function mountGitCommandBuilder(container, tool) {
  const prefix = 'git';
  const wrapper = mountShell(container, tool, {
    className: 'git-command-workspace',
    workspaceClass: 'devops-workspace',
    kicker: 'DEVOPS / LOCAL PRECISION',
    notice:
      'Commands are generated as inert text and never executed. Review every command against your repository state before running it.',
    controlsHtml: `${selectFieldHtml({
      id: 'git-workflow',
      label: 'Git workflow recipe',
      choices: GIT_WORKFLOWS.map((workflow) => workflow.name),
      selected: GIT_WORKFLOWS[0].name,
    })}
    ${selectFieldHtml({
      id: 'git-shell',
      label: 'Shell dialect',
      choices: GIT_SHELLS,
      selected: GIT_DEFAULT_SHELL,
      hint: 'Quoting follows the selected shell. cmd.exe is not supported.',
    })}
    <div id="git-params" class="devops-git-params"></div>
    <div id="git-safety" class="sec-notice" role="note"></div>
    <p class="sec-hint" id="git-explanation"></p>
    <div class="sec-actions">
      <button type="button" class="primary" id="git-run">Generate Commands</button>
      <button type="button" class="btn-secondary" id="git-example">Example</button>
    </div>`,
    previewHtml: `${outputPanelHtml(prefix, 'Generated Git commands', 15)}`,
  });

  const workflowSelect = wrapper.querySelector('#git-workflow');
  const shellSelect = wrapper.querySelector('#git-shell');
  const params = wrapper.querySelector('#git-params');
  const safety = wrapper.querySelector('#git-safety');
  const explanation = wrapper.querySelector('#git-explanation');
  const runButton = wrapper.querySelector('#git-run');
  const exampleButton = wrapper.querySelector('#git-example');
  const output = resultTextarea(wrapper, prefix);
  const badge = wrapper.querySelector(`#${prefix}-badge`);
  const status = wrapper.querySelector(`#${prefix}-status`);

  const currentWorkflow = () =>
    GIT_WORKFLOWS.find((workflow) => workflow.name === workflowSelect.value) ||
    GIT_WORKFLOWS[0];

  const getFieldInputs = () =>
    currentWorkflow()
      .fields.map((fieldId) => wrapper.querySelector(`#git-${fieldId}`))
      .filter(Boolean);

  const setFieldDefaults = () => {
    for (const [fieldId, field] of Object.entries(GIT_FIELDS)) {
      const input = wrapper.querySelector(`#git-${fieldId}`);
      if (input) input.value = field.default;
    }
  };

  const actions = bindOutputActions(wrapper, prefix, {
    getValue: () => output.value,
    filename: () => 'devforge-git-commands.txt',
    mime: () => 'text/plain;charset=utf-8',
    onClear: () => {
      output.value = '';
      setBadge(badge, '');
      actions.refresh();
    },
    onReset: () => {
      workflowSelect.value = GIT_WORKFLOWS[0].name;
      shellSelect.value = GIT_DEFAULT_SHELL;
      renderWorkflow();
      output.value = '';
      setBadge(badge, '');
      actions.refresh();
    },
  });

  function renderWorkflow() {
    const workflow = currentWorkflow();
    params.innerHTML = gitFieldHtml(workflow);
    setFieldDefaults();
    explanation.textContent = workflow.explanation;
    safety.className = `sec-notice${workflow.destructive ? ' is-warn' : ''}`;
    safety.textContent = workflow.destructive
      ? `${workflow.warning} Safer alternative: ${workflow.saferAlternative}`
      : `Classification: ${workflow.classification}. Nothing is executed by DevForge.`;
  }

  function invalidateOutput(message) {
    if (output.value) {
      output.value = '';
      setBadge(badge, '');
      actions.refresh();
    }
    setStatus(status, message, 'idle');
    updateMachineState(document, 'idle', 'generation');
  }

  const runner = createRunner({
    root: wrapper,
    toolId: 'git-command-builder',
    opType: 'generation',
    statusEl: status,
    buttons: [runButton],
    onResult: (result) => {
      const workflow = currentWorkflow();
      setResult(output, result);
      setBadge(
        badge,
        workflow.destructive
          ? 'POTENTIALLY DESTRUCTIVE'
          : workflow.classification,
        workflow.destructive ? 'warn' : 'ok',
      );
      actions.refresh();
      setStatus(
        status,
        workflow.destructive
          ? 'Destructive recipe generated. Review the warning; nothing was executed.'
          : 'Commands generated. Review before running; nothing was executed.',
        'success',
      );
      updateMachineState(document, 'completed', 'generation');
    },
    onError: (error) => {
      output.value = '';
      setBadge(badge, 'ERROR', 'warn');
      actions.refresh();
      setStatus(status, `Error: ${error.message}`, 'error');
      updateMachineState(document, 'error', 'generation');
    },
  });

  workflowSelect.addEventListener('change', () => {
    renderWorkflow();
    invalidateOutput('Workflow changed. Generate commands again.');
  });

  shellSelect.addEventListener('change', () => {
    invalidateOutput('Shell dialect changed. Generate commands again.');
  });

  wireInvalidation(wrapper, [params], () => {
    invalidateOutput('Arguments changed. Generate commands again.');
  });

  exampleButton.addEventListener('click', () => {
    workflowSelect.value = GIT_WORKFLOWS[0].name;
    shellSelect.value = GIT_DEFAULT_SHELL;
    renderWorkflow();
    output.value = '';
    setBadge(badge, '');
    actions.refresh();
    setStatus(
      status,
      'Example workflow loaded. Generate commands to preview it.',
      'idle',
    );
  });

  runButton.addEventListener('click', () => {
    const workflow = currentWorkflow();
    const options = {
      workflow: workflow.name,
      shell: shellSelect.value,
    };
    for (const fieldId of workflow.fields) {
      const input = wrapper.querySelector(`#git-${fieldId}`);
      if (input) options[fieldId] = input.value;
    }
    runner.run('', 'Generate Commands', options);
  });

  renderWorkflow();
}

// ---------------------------------------------------------------------------

const mounts = {
  'env-editor': mountEnvEditor,
  'git-command-builder': mountGitCommandBuilder,
};

export function mountDevOpsTool(container, tool) {
  const mount = mounts[tool.id];
  if (!mount) return false;
  mount(container, tool);
  return true;
}
