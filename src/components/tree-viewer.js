/**
 * DevForge Interactive JSON Tree Viewer Component
 * Renders an expandable, keyboard-accessible tree with search, value-type badges,
 * path copying, and safe value rendering.
 */

import { escapeHtml } from '../core/validation.js';
import { copyToClipboard } from '../core/file-utils.js';

export function renderTreeViewer(container, data) {
  container.innerHTML = `
    <div class="tree-controls">
      <div class="tree-search-bar">
        <input type="text" id="tree-search" placeholder="Search keys and values…" aria-label="Search tree nodes">
        <button id="tree-expand-all" class="ghost">Expand all</button>
        <button id="tree-collapse-all" class="ghost">Collapse all</button>
      </div>
    </div>
    <div class="tree-root" role="tree" tabindex="0"></div>
  `;

  const rootEl = container.querySelector('.tree-root');
  const searchInput = container.querySelector('#tree-search');
  const expandAllBtn = container.querySelector('#tree-expand-all');
  const collapseAllBtn = container.querySelector('#tree-collapse-all');

  function createNodeElement(key, val, path, depth = 0) {
    const nodeEl = document.createElement('div');
    nodeEl.className = 'tree-node';
    nodeEl.setAttribute('role', 'treeitem');
    nodeEl.dataset.path = path;

    const isObject = val !== null && typeof val === 'object';
    const isArray = Array.isArray(val);

    const row = document.createElement('div');
    row.className = 'tree-row';
    row.style.paddingLeft = `${depth * 18}px`;

    const toggle = document.createElement('button');
    toggle.className = 'tree-toggle ghost';
    toggle.setAttribute('aria-label', 'Toggle branch');
    if (isObject) {
      toggle.textContent = '▼';
    } else {
      toggle.style.visibility = 'hidden';
      toggle.textContent = '•';
    }
    row.appendChild(toggle);

    if (key !== null) {
      const keySpan = document.createElement('span');
      keySpan.className = 'tree-key';
      keySpan.textContent = `${key}: `;
      row.appendChild(keySpan);
    }

    const typeBadge = document.createElement('span');
    typeBadge.className = `tree-type type-${isArray ? 'array' : val === null ? 'null' : typeof val}`;
    typeBadge.textContent = isArray
      ? `Array [${val.length}]`
      : isObject
        ? `Object {${Object.keys(val).length}}`
        : typeof val;
    row.appendChild(typeBadge);

    if (!isObject) {
      const valSpan = document.createElement('span');
      valSpan.className = `tree-val val-${val === null ? 'null' : typeof val}`;
      valSpan.textContent = JSON.stringify(val);
      row.appendChild(valSpan);
    }

    const actions = document.createElement('span');
    actions.className = 'tree-actions';

    const copyValBtn = document.createElement('button');
    copyValBtn.className = 'ghost tree-action-btn';
    copyValBtn.title = 'Copy value';
    copyValBtn.textContent = 'Copy';
    copyValBtn.onclick = (e) => {
      e.stopPropagation();
      copyToClipboard(isObject ? JSON.stringify(val, null, 2) : String(val));
      copyValBtn.textContent = 'Copied!';
      setTimeout(() => (copyValBtn.textContent = 'Copy'), 1200);
    };
    actions.appendChild(copyValBtn);

    const copyPathBtn = document.createElement('button');
    copyPathBtn.className = 'ghost tree-action-btn';
    copyPathBtn.title = 'Copy property path';
    copyPathBtn.textContent = 'Path';
    copyPathBtn.onclick = (e) => {
      e.stopPropagation();
      copyToClipboard(path);
      copyPathBtn.textContent = 'Copied!';
      setTimeout(() => (copyPathBtn.textContent = 'Path'), 1200);
    };
    actions.appendChild(copyPathBtn);

    row.appendChild(actions);
    nodeEl.appendChild(row);

    if (isObject) {
      const childrenContainer = document.createElement('div');
      childrenContainer.className = 'tree-children';

      const entries = isArray
        ? val.map((item, idx) => [idx, item])
        : Object.entries(val);

      for (const [k, v] of entries) {
        const childPath = isArray ? `${path}[${k}]` : `${path}.${k}`;
        childrenContainer.appendChild(
          createNodeElement(k, v, childPath, depth + 1),
        );
      }

      nodeEl.appendChild(childrenContainer);

      toggle.onclick = (e) => {
        e.stopPropagation();
        const isOpen = childrenContainer.style.display !== 'none';
        childrenContainer.style.display = isOpen ? 'none' : 'block';
        toggle.textContent = isOpen ? '▶' : '▼';
        nodeEl.classList.toggle('collapsed', isOpen);
      };
    }

    return nodeEl;
  }

  rootEl.replaceChildren(createNodeElement(null, data, '$', 0));

  expandAllBtn.onclick = () => {
    rootEl
      .querySelectorAll('.tree-children')
      .forEach((c) => (c.style.display = 'block'));
    rootEl
      .querySelectorAll('.tree-toggle')
      .forEach((t) => (t.textContent = '▼'));
  };

  collapseAllBtn.onclick = () => {
    rootEl
      .querySelectorAll('.tree-children')
      .forEach((c) => (c.style.display = 'none'));
    rootEl
      .querySelectorAll('.tree-toggle')
      .forEach((t) => (t.textContent = '▶'));
  };

  searchInput.oninput = () => {
    const q = searchInput.value.trim().toLowerCase();
    rootEl.querySelectorAll('.tree-node').forEach((node) => {
      if (!q) {
        node.style.display = 'block';
        return;
      }
      const match = node.textContent.toLowerCase().includes(q);
      node.style.display = match ? 'block' : 'none';
      if (match) {
        // Expand parents
        let parent = node.parentElement;
        while (parent && parent !== rootEl) {
          if (parent.classList.contains('tree-children')) {
            parent.style.display = 'block';
          }
          parent = parent.parentElement;
        }
      }
    });
  };
}
