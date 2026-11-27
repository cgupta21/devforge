/**
 * DevForge Command Palette Modal
 * Fast, keyboard-first tool discovery supporting Ctrl+K / Cmd+K.
 * Zero heavy tool imports - searches purely through lightweight metadata.
 */

import { icons } from './icons.js';

export function createCommandPalette(allTools, onSelectTool) {
  let isOpen = false;
  let selectedIndex = 0;
  let filteredTools = [];
  let previousActiveElement = null;

  // Create modal container
  const overlay = document.createElement('div');
  overlay.className = 'palette-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <div class="palette-dialog" role="dialog" aria-modal="true" aria-label="DevForge Command Palette">
      <div class="palette-search-bar">
        <span class="palette-icon">${icons.search}</span>
        <input 
          type="text" 
          id="palette-input" 
          placeholder="Search 100 tools by name, description, category, or keyword..." 
          autocomplete="off" 
          spellcheck="false"
          aria-autocomplete="list"
          aria-controls="palette-results"
        />
        <kbd class="palette-esc-badge">ESC</kbd>
      </div>
      <div class="palette-list" id="palette-results" role="listbox"></div>
      <div class="palette-footer">
        <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
        <span><kbd>↵</kbd> Select</span>
        <span><kbd>ESC</kbd> Close</span>
        <span class="palette-count-badge">100 TOOLS</span>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const input = overlay.querySelector('#palette-input');
  const resultsContainer = overlay.querySelector('#palette-results');
  const countBadge = overlay.querySelector('.palette-count-badge');

  function renderResults() {
    resultsContainer.innerHTML = '';

    if (filteredTools.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'palette-empty';
      empty.textContent = 'No matching developer tools found.';
      resultsContainer.appendChild(empty);
      countBadge.textContent = '0 MATCHES';
      return;
    }

    countBadge.textContent = `${filteredTools.length} AVAILABLE`;

    filteredTools.forEach((tool, idx) => {
      const item = document.createElement('div');
      item.className = `palette-item ${idx === selectedIndex ? 'selected' : ''}`;
      item.setAttribute('role', 'option');
      item.setAttribute(
        'aria-selected',
        idx === selectedIndex ? 'true' : 'false',
      );
      item.id = `palette-item-${tool.id}`;

      item.innerHTML = `
        <span class="palette-tool-symbol">${tool.symbol || '⚙'}</span>
        <div class="palette-tool-meta">
          <div class="palette-tool-title">
            <span class="palette-tool-name">${escapeHtml(tool.name)}</span>
            <span class="palette-tool-cat">${escapeHtml(tool.category)}</span>
          </div>
          <p class="palette-tool-desc">${escapeHtml(tool.desc)}</p>
        </div>
        <span class="palette-tool-jump">Jump ↗</span>
      `;

      item.addEventListener('click', () => {
        close();
        onSelectTool(tool);
      });

      item.addEventListener('mouseenter', () => {
        selectedIndex = idx;
        updateSelection();
      });

      resultsContainer.appendChild(item);
    });

    scrollSelectedIntoView();
  }

  function updateSelection() {
    const items = resultsContainer.querySelectorAll('.palette-item');
    items.forEach((item, idx) => {
      const isSelected = idx === selectedIndex;
      item.classList.toggle('selected', isSelected);
      item.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    });
    scrollSelectedIntoView();
  }

  function scrollSelectedIntoView() {
    const selectedItem = resultsContainer.querySelector(
      '.palette-item.selected',
    );
    if (selectedItem) {
      selectedItem.scrollIntoView({ block: 'nearest' });
    }
  }

  function filter(query) {
    const q = query.trim().toLowerCase();
    if (!q) {
      filteredTools = allTools.slice(0, 30);
    } else {
      filteredTools = allTools.filter((t) => {
        const text = `${t.name} ${t.desc} ${t.category} ${t.id}`.toLowerCase();
        return text.includes(q);
      });
    }
    selectedIndex = 0;
    renderResults();
  }

  function open() {
    previousActiveElement = document.activeElement;
    isOpen = true;
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    input.value = '';
    filter('');
    setTimeout(() => input.focus(), 30);
  }

  function close() {
    isOpen = false;
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    if (
      previousActiveElement &&
      typeof previousActiveElement.focus === 'function'
    ) {
      previousActiveElement.focus();
    }
  }

  // Keyboard events
  input.addEventListener('input', (e) => {
    filter(e.target.value);
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredTools.length > 0) {
        selectedIndex = (selectedIndex + 1) % filteredTools.length;
        updateSelection();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredTools.length > 0) {
        selectedIndex =
          (selectedIndex - 1 + filteredTools.length) % filteredTools.length;
        updateSelection();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredTools[selectedIndex]) {
        const selected = filteredTools[selectedIndex];
        close();
        onSelectTool(selected);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      close();
    }
  });

  // Global Ctrl+K / Cmd+K binding
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (isOpen) {
        close();
      } else {
        open();
      }
    } else if (e.key === 'Escape' && isOpen) {
      close();
    }
  });

  return { open, close };
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
