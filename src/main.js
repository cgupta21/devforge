import './style.css';
import {
  allToolsMetadata as allTools,
  getCategories,
} from './core/tool-metadata.js';
import { storageRead, storageSave } from './core/storage.js';
import { checkInputLimits, escapeHtml } from './core/validation.js';
import { renderMachineHtml, updateMachineState } from './components/machine.js';
import { renderTreeViewer } from './components/tree-viewer.js';
import { renderDataTable } from './components/data-table.js';
import { enhanceTextareaKeyboard } from './components/editor/syntax-highlighter.js';
import {
  isVisualTool,
  mountVisualTool,
} from './components/previews/visual-workspace.js';
import {
  isSecurityTool,
  mountSecurityTool,
} from './components/previews/security-workspace.js';
import {
  isDevOpsTool,
  mountDevOpsTool,
} from './components/previews/devops-workspace.js';
import {
  formatBytes,
  copyToClipboard,
  downloadFile,
} from './core/file-utils.js';
import { icons, getCategorySvg, getToolIcon } from './components/icons.js';

const JSON_TOOL_IDS = new Set([
  'json',
  'json-validator',
  'json-minifier',
  'json-tree',
  'json-diff',
  'jsonpath',
  'json-schema',
  'json-to-ts',
]);
const JSON_ACTION_MAP = {
  'Format JSON': 'Format',
  'Minify JSON': 'Minify',
  'Validate JSON': 'Validate',
  'Inspect Tree': 'Inspect',
  'Compare JSON': 'Compare',
  'Evaluate Query': 'Query',
  'Validate Schema': 'Validate',
  'Generate Types': 'Generate',
};
const isJsonTool = (id) => JSON_TOOL_IDS.has(id);

const ENCODING_TOOL_IDS = new Set([
  'base64',
  'base64url',
  'base32',
  'base58',
  'hex',
  'binary',
  'ascii',
  'unicode',
  'html-entities',
  'utf8-inspector',
  'url',
]);
const ENCODING_ACTION_MAP = {
  base64: { Encode: 'Encode', Decode: 'Decode' },
  base64url: {
    Encode: 'Encode',
    Decode: 'Decode',
    'Standard to Base64URL': 'Standard to Base64URL',
  },
  base32: { Encode: 'Encode', Decode: 'Decode' },
  base58: { Encode: 'Encode', Decode: 'Decode' },
  hex: { Encode: 'Encode', Decode: 'Decode' },
  binary: { Encode: 'Text to Binary', Decode: 'Binary to Text' },
  ascii: { Encode: 'Text to ASCII', Decode: 'ASCII to Text' },
  unicode: {
    'To Escapes': 'Text to Unicode',
    'To Text': 'Unicode to Text',
  },
  'html-entities': { Encode: 'Encode', Decode: 'Decode' },
  'utf8-inspector': { 'Inspect UTF-8': 'Inspect' },
  url: { Encode: 'Encode', Decode: 'Decode' },
};
const ENCODING_VISIBLE_ACTIONS = {
  base64url: ['Encode', 'Decode', 'Standard to Base64URL'],
};
const ENCODING_OPTIONS = {
  base64url: [
    {
      id: 'padding',
      label: 'Include Padding (=)',
      type: 'checkbox',
      default: false,
    },
  ],
  base32: [
    {
      id: 'padding',
      label: 'Include Padding (=)',
      type: 'checkbox',
      default: true,
    },
  ],
  hex: [
    {
      id: 'case',
      label: 'Case',
      type: 'select',
      choices: ['lowercase', 'UPPERCASE'],
      default: 'lowercase',
    },
    {
      id: 'separator',
      label: 'Separator',
      type: 'select',
      choices: ['None', 'Space', 'Colon', '0x prefix'],
      default: 'None',
    },
  ],
  binary: [
    {
      id: 'separator',
      label: 'Separator',
      type: 'select',
      choices: ['Space', 'None', 'Comma', 'Hyphen'],
      default: 'Space',
    },
  ],
  ascii: [
    {
      id: 'separator',
      label: 'Separator',
      type: 'select',
      choices: ['Space', 'Comma', 'Newline'],
      default: 'Space',
    },
  ],
  unicode: [
    {
      id: 'format',
      label: 'Format',
      type: 'select',
      choices: ['\\uXXXX', '\\u{XXXXX}', 'U+XXXX'],
      default: '\\uXXXX',
    },
  ],
  'html-entities': [
    {
      id: 'mode',
      label: 'Encode Mode',
      type: 'select',
      choices: ['Special Characters', 'All Characters (Numeric)'],
      default: 'Special Characters',
    },
  ],
  url: [
    {
      id: 'mode',
      label: 'Mode',
      type: 'select',
      choices: ['Component (encodeURIComponent)', 'Full URI (encodeURI)'],
      default: 'Component (encodeURIComponent)',
    },
  ],
};
const isEncodingTool = (id) => ENCODING_TOOL_IDS.has(id);
const encodingOptions = (id) => ENCODING_OPTIONS[id] || [];
const encodingAction = (id, action) =>
  ENCODING_ACTION_MAP[id]?.[action] || action;

const NETWORKING_TOOL_IDS = new Set([
  'http-request-builder',
  'curl-converter',
  'http-status-reference',
  'http-header-inspector',
  'user-agent-parser',
  'ip-cidr-calculator',
  'url-parser',
  'query-string',
]);
// Code-generation tools keep dual editors; the others get an additional
// structured panel so multi-value network results stay readable.
const NETWORKING_STRUCTURED_TOOL_IDS = new Set([
  'http-status-reference',
  'http-header-inspector',
  'user-agent-parser',
  'ip-cidr-calculator',
  'url-parser',
  'query-string',
]);
const isNetworkingTool = (id) => NETWORKING_TOOL_IDS.has(id);
const hasNetworkingSummary = (id) => NETWORKING_STRUCTURED_TOOL_IDS.has(id);

// Conversion engines define more options than the public metadata exposes.
// Mirror their real contracts here so the shared workspace can reach every
// supported delimiter, typing, indentation, XML and base option.
const CONVERSION_TOOL_IDS = new Set([
  'json-to-csv',
  'csv-to-json',
  'json-to-yaml',
  'yaml-to-json',
  'json-to-xml',
  'xml-to-json',
  'number-base',
]);
const CONVERSION_ACTION_MAP = {
  'json-to-csv': { 'Convert to CSV': 'Convert' },
  'csv-to-json': { 'Convert to JSON': 'Convert' },
  'json-to-yaml': { 'Convert to YAML': 'Convert' },
  'yaml-to-json': { 'Convert to JSON': 'Convert' },
  'json-to-xml': { 'Convert to XML': 'Convert' },
  'xml-to-json': { 'Convert to JSON': 'Convert' },
  'number-base': { 'Convert Base': 'Convert' },
};
const BASE_LABELS = {
  2: '2 (Binary)',
  8: '8 (Octal)',
  10: '10 (Decimal)',
  16: '16 (Hexadecimal)',
};
const baseChoices = () =>
  Array.from({ length: 35 }, (_, index) => index + 2).map(
    (base) => BASE_LABELS[base] || String(base),
  );

const CONVERSION_OPTIONS = {
  'json-to-csv': [
    {
      id: 'delimiter',
      label: 'Delimiter',
      type: 'select',
      choices: [',', ';', 'Tab', '|'],
      default: ',',
    },
    {
      id: 'sanitize',
      label: 'Prevent Spreadsheet Formula Injection',
      type: 'checkbox',
      default: true,
      hint: 'Prefixes formula-triggering CSV cells with a single quote for spreadsheet-safe exports. Plain numeric literals such as -1 are preserved. Raw/unsanitized CSV is not spreadsheet-safe.',
    },
    {
      id: 'flatten',
      label: 'Flatten Nested Objects',
      type: 'checkbox',
      default: true,
    },
  ],
  'csv-to-json': [
    {
      id: 'dynamicTyping',
      label: 'Auto-convert numbers & booleans',
      type: 'checkbox',
      default: false,
      hint: 'Disabled by default to preserve leading zeros (e.g. "007") and numeric precision.',
    },
    {
      id: 'header',
      label: 'First row is header',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'delimiter',
      label: 'Delimiter',
      type: 'select',
      choices: ['Auto', ',', ';', 'Tab', '|'],
      default: 'Auto',
    },
  ],
  'json-to-yaml': [
    {
      id: 'indent',
      label: 'Indent',
      type: 'select',
      choices: ['2', '4'],
      default: '2',
    },
  ],
  'yaml-to-json': [
    {
      id: 'indent',
      label: 'Indent',
      type: 'select',
      choices: ['2', '4', 'Compact'],
      default: '2',
    },
  ],
  'json-to-xml': [
    {
      id: 'rootElement',
      label: 'Root Element',
      type: 'text',
      default: 'root',
    },
    {
      id: 'declaration',
      label: 'Include XML Declaration',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'indent',
      label: 'Indent',
      type: 'select',
      choices: ['2', '4', 'Compact'],
      default: '2',
    },
  ],
  'xml-to-json': [
    {
      id: 'preserveAttributes',
      label: 'Preserve Attributes (prefix @_)',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'indent',
      label: 'Indent',
      type: 'select',
      choices: ['2', '4', 'Compact'],
      default: '2',
    },
  ],
  'number-base': [
    {
      id: 'fromBase',
      label: 'From Base',
      type: 'select',
      choices: baseChoices(),
      default: '10 (Decimal)',
    },
    {
      id: 'toBase',
      label: 'To Base',
      type: 'select',
      choices: baseChoices(),
      default: '16 (Hexadecimal)',
    },
    {
      id: 'uppercase',
      label: 'Uppercase Hex / Digits',
      type: 'checkbox',
      default: true,
    },
  ],
};
const CONVERSION_STRUCTURED_TOOL_IDS = new Set([
  'csv-to-json',
  'yaml-to-json',
  'xml-to-json',
  'number-base',
]);
const isConversionTool = (id) => CONVERSION_TOOL_IDS.has(id);
const hasConversionSummary = (id) => CONVERSION_STRUCTURED_TOOL_IDS.has(id);
const conversionOptions = (id) => CONVERSION_OPTIONS[id] || [];
const conversionAction = (id, action) =>
  CONVERSION_ACTION_MAP[id]?.[action] || action;

// The standalone CSV and YAML engines also define options that their public
// metadata omitted. Mirror those contracts here so visible controls can reach
// the real execution path without changing the engines.
const CSV_YAML_TOOL_IDS = new Set(['csv-viewer', 'yaml-formatter']);
const CSV_YAML_VISIBLE_ACTIONS = {
  'csv-viewer': ['View Table'],
  'yaml-formatter': ['Format YAML', 'Validate YAML'],
};
const CSV_YAML_ACTION_MAP = {
  'yaml-formatter': { 'Format YAML': 'Format', 'Validate YAML': 'Validate' },
};
const CSV_YAML_OPTIONS = {
  'csv-viewer': [
    {
      id: 'delimiter',
      label: 'Delimiter',
      type: 'select',
      choices: ['Auto', ',', ';', 'Tab', '|'],
      default: 'Auto',
    },
  ],
  'yaml-formatter': [
    {
      id: 'indent',
      label: 'Indent',
      type: 'select',
      choices: ['2', '4'],
      default: '2',
    },
  ],
};
const isCsvYamlTool = (id) => CSV_YAML_TOOL_IDS.has(id);
const csvYamlOptions = (id) => CSV_YAML_OPTIONS[id] || [];
const csvYamlAction = (id, action) =>
  CSV_YAML_ACTION_MAP[id]?.[action] || action;

// Date & time tools share the option renderer, state protection and structured
// result panel. The visible actions match the engine's explicit conversions.
const DATE_TIME_TOOL_IDS = new Set([
  'datetime-converter',
  'date-difference',
  'timestamp',
]);
const DATE_TIME_VISIBLE_ACTIONS = {
  timestamp: ['To ISO', 'To Unix'],
};
const DATE_TIME_STRUCTURED_TOOL_IDS = new Set([
  'datetime-converter',
  'date-difference',
]);
const isDateTimeTool = (id) => DATE_TIME_TOOL_IDS.has(id);
const dateTimeVisibleActions = (id, actions) =>
  DATE_TIME_VISIBLE_ACTIONS[id] || actions;

// Testing tools share the option renderer, stale-result protection, Reset and
// structured result panel. Each visible control reaches the tool's real engine.
const TESTING_TOOL_IDS = new Set([
  'mime-inspector',
  'cron-builder',
  'mock-data-generator',
  'qr-reader',
  'regex',
]);
const isTestingTool = (id) => TESTING_TOOL_IDS.has(id);

function structuredValueText(value) {
  if (value === null || value === undefined) return '(none)';
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
}

function renderStructuredSummary(
  container,
  resultText,
  { previewLimit = 0 } = {},
) {
  container.innerHTML = '';
  if (!resultText || !resultText.trim()) return false;

  let data;
  try {
    data = JSON.parse(resultText);
  } catch {
    return false;
  }

  const summary = document.createElement('div');
  summary.className = 'net-summary';
  const heading = document.createElement('h2');
  heading.className = 'net-summary-title';
  heading.textContent = 'Structured Result';
  summary.appendChild(heading);

  const addCopyButton = (parent, value, label) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ghost net-summary-copy';
    button.textContent = 'Copy';
    button.title = `Copy ${label}`;
    button.setAttribute('aria-label', `Copy ${label}`);
    button.onclick = async () => {
      const copied = await copyToClipboard(structuredValueText(value));
      status(
        copied
          ? `Copied ${label}.`
          : 'Copy failed. Check clipboard permissions.',
        copied ? 'completed' : 'error',
      );
    };
    parent.appendChild(button);
  };

  if (Array.isArray(data)) {
    const empty = document.createElement('p');
    empty.className = 'net-summary-empty';
    empty.textContent = data.length ? '' : 'No matching records.';
    if (!data.length) {
      summary.appendChild(empty);
      container.appendChild(summary);
      return true;
    }
    const visibleRows =
      previewLimit > 0 && data.length > previewLimit
        ? data.slice(0, previewLimit)
        : data;
    const keys = Array.from(
      new Set(
        visibleRows.flatMap((row) =>
          row && typeof row === 'object' ? Object.keys(row) : [],
        ),
      ),
    );
    const scroll = document.createElement('div');
    scroll.className = 'net-summary-scroll';
    const table = document.createElement('table');
    table.className = 'net-summary-table';
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    for (const key of keys) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = key;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    visibleRows.forEach((row, index) => {
      const tr = document.createElement('tr');
      for (const key of keys) {
        const td = document.createElement('td');
        td.textContent = structuredValueText(row?.[key]);
        tr.appendChild(td);
      }
      const actionCell = document.createElement('td');
      addCopyButton(actionCell, row, `row ${index + 1}`);
      tr.appendChild(actionCell);
      tbody.appendChild(tr);
    });
    const actionHeader = document.createElement('th');
    actionHeader.scope = 'col';
    actionHeader.textContent = 'Action';
    headRow.appendChild(actionHeader);
    table.appendChild(tbody);
    scroll.appendChild(table);
    summary.appendChild(scroll);
    if (visibleRows.length < data.length) {
      const notice = document.createElement('p');
      notice.className = 'net-summary-empty';
      notice.textContent = `Showing first ${visibleRows.length} of ${data.length} records. Full data remains in the output editor and export.`;
      summary.appendChild(notice);
    }
  } else if (data && typeof data === 'object') {
    const grid = document.createElement('div');
    grid.className = 'net-summary-grid';
    for (const [key, value] of Object.entries(data)) {
      const item = document.createElement('div');
      item.className = 'net-summary-item';
      item.setAttribute('role', 'group');
      item.setAttribute('aria-label', key);
      const label = document.createElement('span');
      label.className = 'net-summary-label';
      label.textContent = key.replace(/([A-Z])/g, ' $1');
      const text = document.createElement('span');
      text.className = 'net-summary-value';
      text.textContent = structuredValueText(value);
      item.append(label, text);
      addCopyButton(item, value, key);
      grid.appendChild(item);
    }
    summary.appendChild(grid);
  } else {
    const text = document.createElement('p');
    text.className = 'net-summary-value';
    text.textContent = structuredValueText(data);
    summary.appendChild(text);
  }

  container.appendChild(summary);
  return true;
}

document.addEventListener('visibilitychange', () => {
  document.documentElement.classList.toggle('page-hidden', document.hidden);
});
import { createCommandPalette } from './components/command-palette.js';
import {
  renderAboutPage,
  renderPrivacyPage,
  renderTermsPage,
  renderHelpPage,
  renderLicensesPage,
} from './components/pages/info-pages.js';

const $ = (s) => document.querySelector(s);

let favorites = storageRead('df-favorites', []);
let recent = storageRead('df-recent', []);
let filter = 'All tools';
let current = null;
let activeInfoPage = null;
let worker = null;
let timeout = null;
let operation = 0;

const icon = '/brand/icon.svg';

$('#app').innerHTML = `
<header>
  <button id="menu" class="ghost" aria-label="Toggle navigation">☰</button>
  <a href="#" class="brand"><img src="${icon}" alt="DevForge Anvil"><b>DEV<span>FORGE</span></b></a>
  <span class="header-tag">ENGINEER. TRANSFORM. BUILD.</span>
  <div class="header-right">
    <button id="palette-trigger" class="header-search-btn" title="Open Command Palette (Ctrl+K)">
      <span class="search-icon">${icons.search}</span>
      <span class="search-label">Quick Search…</span>
      <kbd>Ctrl K</kbd>
    </button>
    <span class="local"><i></i> LOCAL ENGINE</span>
    <button id="theme" class="ghost" aria-label="Switch theme" title="Toggle Light/Dark Theme">◐</button>
  </div>
</header>
<div class="shell">
  <aside id="sidebar">
    <div class="aside-search-wrap">
      <label class="search" for="search">
        <span class="search-icon">${icons.search}</span>
        <input id="search" placeholder="Find a tool…" aria-label="Find a tool">
        <kbd>Ctrl K</kbd>
      </label>
    </div>
    <div class="aside-nav-header">
      <small>WORKSPACE CATEGORIES</small>
      <span class="total-tools-badge">100 TOOLS</span>
    </div>
    <nav id="nav" aria-label="Tool Categories"></nav>
    <div class="aside-nav-header info-nav-header">
      <small>INFORMATION</small>
    </div>
    <nav id="info-nav" aria-label="Information Pages"></nav>
    <div class="aside-bottom">
      <div class="security-badge">
        <i></i> <span>100% Client-Side Engine</span>
      </div>
      <p class="privacy-note">Local tool processing. Tool inputs are processed locally.</p>
    </div>
  </aside>
  <main id="main" tabindex="-1"></main>
</div>
<footer>
  <div class="footer-left">
    <span>DEVFORGE / PRECISION DEVELOPER SUITE v1.0.4</span>
    <span class="footer-dot" aria-hidden="true"></span>
    <span>100 TOOLS ONLINE</span>
  </div>
  <div class="footer-nav">
    <a href="/tools/">All Tools</a>
    <a href="/about/">About</a>
    <a href="/help/">Help & FAQ</a>
    <a href="/privacy/">Privacy Policy</a>
    <a href="/terms/">Terms of Use</a>
    <a href="/licenses/">Licenses</a>
  </div>
  <div class="footer-right">
    <span>100% Client-Side Engine · No Tracking Cookies</span>
  </div>
</footer>
`;

// Initialize command palette
const palette = createCommandPalette(allTools, (tool) => {
  location.hash = `#${tool.id}`;
});

$('#palette-trigger').onclick = () => palette.open();

function nav() {
  const categories = getCategories();
  $('#nav').replaceChildren(
    ...categories.map((c) => {
      const b = document.createElement('button');
      b.className =
        'navitem ' +
        (filter === c && !current && !activeInfoPage ? 'active' : '');

      const iconSpan = document.createElement('span');
      iconSpan.className = 'navitem-icon';
      iconSpan.innerHTML = getCategorySvg(c);
      b.appendChild(iconSpan);

      const s = document.createElement('span');
      s.className = 'navitem-text';
      s.textContent = c;
      b.append(s);

      // Tool count badge
      const count =
        c === 'All tools'
          ? allTools.length
          : c === 'Favorites'
            ? favorites.length
            : c === 'Recent'
              ? recent.length
              : allTools.filter((t) => t.category === c).length;

      const badge = document.createElement('span');
      badge.className = 'navitem-count';
      badge.textContent = count;
      b.appendChild(badge);

      b.onclick = () => {
        activeInfoPage = null;
        filter = c;
        current = null;
        if (
          location.pathname.startsWith('/tools/') ||
          location.pathname.startsWith('/about') ||
          location.pathname.startsWith('/privacy') ||
          location.pathname.startsWith('/terms') ||
          location.pathname.startsWith('/help') ||
          location.pathname.startsWith('/licenses')
        ) {
          history.pushState(null, '', '/');
        }
        location.hash = '';
        home();
        $('#sidebar').classList.remove('open');
      };

      return b;
    }),
  );

  const infoNav = $('#info-nav');
  if (infoNav) {
    const infoItems = [
      {
        id: 'about',
        label: 'About DevForge',
        icon: icons.info,
        path: '/about/',
      },
      {
        id: 'privacy',
        label: 'Privacy Policy',
        icon: icons.shield,
        path: '/privacy/',
      },
      {
        id: 'terms',
        label: 'Terms of Use',
        icon: icons.fileText,
        path: '/terms/',
      },
      { id: 'help', label: 'Help & FAQ', icon: icons.help, path: '/help/' },
      {
        id: 'licenses',
        label: 'Licenses',
        icon: icons.license,
        path: '/licenses/',
      },
    ];

    infoNav.replaceChildren(
      ...infoItems.map((item) => {
        const a = document.createElement('a');
        a.className = 'navitem ' + (activeInfoPage === item.id ? 'active' : '');
        a.href = item.path;
        a.setAttribute('data-info-id', item.id);

        const iconSpan = document.createElement('span');
        iconSpan.className = 'navitem-icon';
        iconSpan.innerHTML = item.icon;
        a.appendChild(iconSpan);

        const textSpan = document.createElement('span');
        textSpan.className = 'navitem-text';
        textSpan.textContent = item.label;
        a.appendChild(textSpan);

        a.onclick = (e) => {
          e.preventDefault();
          history.pushState(null, '', item.path);
          route();
          $('#sidebar').classList.remove('open');
        };

        return a;
      }),
    );
  }
}

function stop() {
  operation++;
  if (worker) {
    worker.terminate();
  }
  worker = null;
  clearTimeout(timeout);
}

function home() {
  stop();
  current = null;
  activeInfoPage = null;
  nav();

  $('#main').innerHTML = `
<section class="hero">
  <div class="hero-content">
    <div class="eyebrow"><span class="eyebrow-led"></span> THE DEVELOPER WORKSHOP</div>
    <h1>Build better.<br><em>Forge faster.</em></h1>
    <p>Precision structured data & developer tools. Format, validate, convert, encrypt and inspect your data with local-first, browser-based processing.</p>
    <div class="hero-actions">
      <a class="primary" href="#json">Start forging <span>↗</span></a>
      <button class="ghost hero-cmd-btn" id="hero-cmd"><span class="cmd-icon">${icons.search}</span> Quick Search <kbd>Ctrl K</kbd></button>
    </div>
    <div class="hero-meta">
      <span><b>100</b> ACTIVE TOOLS</span>
      <span class="meta-separator">/</span>
      <span><b>100%</b> CLIENT-SIDE</span>
      <span class="meta-separator">/</span>
      <span>NO TRACKING COOKIES</span>
    </div>
  </div>
  ${renderMachineHtml()}
</section>

<section class="catalog">
  <div class="section-head">
    <div>
      <div class="eyebrow">01 / TOOL DIRECTORY</div>
      <h2 id="catalog-title">${filter}</h2>
    </div>
    <div class="section-controls">
      <span id="count"></span>
    </div>
  </div>
  <div class="tools-grid" id="cards"></div>
</section>
`;

  $('.machine').classList.add('demo');
  const statusEl = $('.machine-status');
  if (statusEl) statusEl.textContent = 'DEMO LOOP';

  $('#hero-cmd').onclick = () => palette.open();
  renderCards();
}

function renderCards() {
  const cardsContainer = $('#cards');
  if (!cardsContainer) return;

  const query = $('#search').value.trim().toLowerCase();

  const list = allTools.filter((t) => {
    const matchesFilter =
      filter === 'All tools' ||
      (filter === 'Favorites' && favorites.includes(t.id)) ||
      (filter === 'Recent' && recent.includes(t.id)) ||
      t.category === filter;

    const searchableText =
      `${t.name} ${t.desc} ${t.category} ${t.id}`.toLowerCase();
    const matchesQuery = searchableText.includes(query);

    return matchesFilter && matchesQuery;
  });

  if (filter === 'Recent') {
    list.sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id));
  }

  $('#count').textContent = `${list.length} AVAILABLE`;

  if (!list.length) {
    cardsContainer.innerHTML = `
      <div class="cards-empty-state">
        <span class="empty-icon">${icons.anvil}</span>
        <h3>No matching tools found</h3>
        <p>${
          filter === 'Favorites'
            ? 'You have not added any tools to your favorites yet. Click the star icon on any tool card to pin it here.'
            : filter === 'Recent'
              ? 'No recently used tools yet. Open any tool to see your recent workflow history.'
              : 'Try adjusting your search query or select another category.'
        }</p>
        ${
          filter !== 'All tools' || query
            ? '<button class="ghost clear-filter-btn">View All 100 Tools</button>'
            : ''
        }
      </div>
    `;
    const clearBtn = cardsContainer.querySelector('.clear-filter-btn');
    if (clearBtn) {
      clearBtn.onclick = () => {
        filter = 'All tools';
        $('#search').value = '';
        nav();
        $('#catalog-title').textContent = filter;
        renderCards();
      };
    }
    return;
  }

  const cards = list.map((t) => {
    const el = document.createElement('article');
    el.className = 'tool-card';
    const isFavorite = favorites.includes(t.id);

    el.innerHTML = `
<div class="card-top">
  <span class="tool-symbol" aria-hidden="true"></span>
  <button class="star" aria-label="Toggle favorite for ${t.name}" aria-pressed="${isFavorite}" title="${isFavorite ? 'Remove from favorites' : 'Add to favorites'}">
    ${isFavorite ? icons.star : icons.starOutline}
  </button>
</div>
<a href="#${t.id}" class="card-link" aria-label="Open ${t.name}">
  <h3>${t.name}</h3>
  <p>${t.desc}</p>
  <div class="card-bottom">
    <span class="card-category"><span class="cat-svg" aria-hidden="true">${getCategorySvg(t.category)}</span> ${t.category}</span>
    <span class="card-arrow" aria-hidden="true">↗</span>
  </div>
</a>
`;

    el.querySelector('.tool-symbol').innerHTML = getToolIcon(t);

    el.querySelector('.star').onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      favorites = favorites.includes(t.id)
        ? favorites.filter((x) => x !== t.id)
        : [...favorites, t.id];
      storageSave('df-favorites', favorites);
      nav();
      renderCards();
    };

    return el;
  });

  cardsContainer.replaceChildren(...cards);
}

function getOpInfo(toolId, action) {
  if (
    ['json', 'yaml-formatter'].includes(toolId) ||
    toolId.endsWith('-formatter')
  ) {
    return { type: 'formatting', inSymbol: '{raw}', outSymbol: '{clean}' };
  }
  if (toolId.endsWith('-minifier')) {
    return {
      type: 'minification',
      inSymbol: '{ wide }',
      outSymbol: '{compact}',
    };
  }
  if (toolId === 'text-diff') {
    return { type: 'comparison', inSymbol: 'A ⇄ B', outSymbol: 'DIFF Δ' };
  }
  if (toolId === 'text-stats' || toolId === 'code-stats') {
    return { type: 'inspection', inSymbol: 'TEXT ?', outSymbol: 'STATS #' };
  }
  if (toolId === 'markdown-preview' || toolId === 'html-preview') {
    return { type: 'inspection', inSymbol: 'SRC ➔', outSymbol: 'PREVIEW 👁' };
  }
  if (toolId === 'case-converter') {
    return { type: 'conversion', inSymbol: 'TEXT ➔', outSymbol: 'CASE aA' };
  }
  if (toolId === 'lorem-ipsum') {
    return { type: 'generation', inSymbol: 'COUNT ➔', outSymbol: 'LOREM ¶' };
  }
  if (
    [
      'duplicate-lines',
      'line-sorter',
      'whitespace-cleaner',
      'find-replace',
    ].includes(toolId)
  ) {
    return { type: 'processing', inSymbol: 'TEXT ➔', outSymbol: '➔ CLEAN' };
  }
  if (toolId.startsWith('css-') || toolId === 'border-radius') {
    return { type: 'generation', inSymbol: 'PARAM ➔', outSymbol: '➔ CSS' };
  }
  if (toolId.includes('hash') || toolId === 'file-checksum') {
    return { type: 'hashing', inSymbol: 'TEXT ➔', outSymbol: '➔ HASH' };
  }
  if (toolId.includes('encrypt')) {
    return { type: 'encryption', inSymbol: 'DATA ➔', outSymbol: '➔ CIPHER' };
  }
  if (toolId.includes('decrypt')) {
    return { type: 'decryption', inSymbol: 'CIPHER ➔', outSymbol: '➔ DATA' };
  }
  if (toolId.includes('keygen')) {
    return { type: 'generation', inSymbol: 'BITS ➔', outSymbol: '➔ KEYS' };
  }
  if (toolId.includes('signature')) {
    return {
      type: action.includes('Verify') ? 'verification' : 'signing',
      inSymbol: 'MSG ➔',
      outSymbol: '➔ SIG',
    };
  }
  if (toolId.includes('jwt')) {
    return {
      type: action.includes('Verify') ? 'verification' : 'decoding',
      inSymbol: 'JWT ➔',
      outSymbol: '➔ CLAIMS',
    };
  }
  if (
    toolId.includes('generator') ||
    toolId === 'uuid' ||
    toolId === 'nanoid' ||
    toolId === 'secure-random' ||
    toolId === 'token'
  ) {
    return { type: 'generation', inSymbol: 'GEN ➔', outSymbol: '➔ OUTPUT' };
  }
  if (toolId.includes('-to-') || toolId === 'number-base') {
    return { type: 'conversion', inSymbol: 'SRC ➔', outSymbol: '➔ DST' };
  }
  if (toolId.includes('validator') || toolId === 'json-schema') {
    return { type: 'validation', inSymbol: '? CHECK', outSymbol: 'STATUS' };
  }
  if (
    [
      'base64',
      'base64url',
      'base32',
      'base58',
      'hex',
      'binary',
      'html-entities',
      'url',
      'ascii',
      'unicode',
    ].includes(toolId)
  ) {
    return action.includes('Decode') || /\bto Text$/.test(action)
      ? { type: 'decoding', inSymbol: 'ENC ➔', outSymbol: '➔ RAW' }
      : { type: 'encoding', inSymbol: 'RAW ➔', outSymbol: '➔ ENC' };
  }
  if (toolId === 'svg-optimizer') {
    return {
      type: 'minification',
      inSymbol: 'SVG ➔',
      outSymbol: '➔ OPTIMIZED',
    };
  }
  if (toolId === 'contrast-checker') {
    return {
      type: 'verification',
      inSymbol: 'COLOR ➔',
      outSymbol: '➔ CONTRAST',
    };
  }
  if (toolId === 'http-request-builder') {
    return { type: 'generation', inSymbol: 'HTTP ➔', outSymbol: '➔ REQUEST' };
  }
  if (toolId === 'curl-converter') {
    return { type: 'conversion', inSymbol: 'CURL ➔', outSymbol: '➔ CODE' };
  }
  if (toolId === 'ip-cidr-calculator') {
    return { type: 'processing', inSymbol: 'IP ➔', outSymbol: '➔ SUBNET' };
  }
  if (toolId === 'cron-builder') {
    return { type: 'generation', inSymbol: 'CRON ➔', outSymbol: '➔ SCHEDULE' };
  }
  if (toolId === 'datetime-converter' || toolId === 'date-difference') {
    return { type: 'conversion', inSymbol: 'DATE ➔', outSymbol: '➔ UTC' };
  }
  if (toolId === 'qr-generator') {
    return { type: 'generation', inSymbol: 'TEXT ➔', outSymbol: '➔ QR' };
  }
  if (toolId === 'qr-reader') {
    return { type: 'decoding', inSymbol: 'QR ➔', outSymbol: '➔ TEXT' };
  }
  if (toolId === 'regex') {
    return action.includes('Assert')
      ? { type: 'verification', inSymbol: '/ PATTERN /', outSymbol: '➔ CHECK' }
      : { type: 'inspection', inSymbol: '/ PATTERN /', outSymbol: '➔ MATCHES' };
  }
  if (toolId === 'env-editor') {
    return { type: 'processing', inSymbol: 'ENV ➔', outSymbol: '➔ CONFIG' };
  }
  if (toolId === 'git-command-builder') {
    return { type: 'generation', inSymbol: 'OPTIONS ➔', outSymbol: '➔ GIT' };
  }

  return { type: 'processing', inSymbol: 'INPUT', outSymbol: 'OUTPUT' };
}

function openTool(t) {
  stop();
  current = t;
  activeInfoPage = null;
  recent = [t.id, ...recent.filter((x) => x !== t.id)].slice(0, 16);
  storageSave('df-recent', recent);
  nav();

  const isFav = favorites.includes(t.id);
  const usesSecurityWorkspace = isSecurityTool(t.id);
  const usesDevOpsWorkspace = isDevOpsTool(t.id);
  const usesDedicatedWorkspace =
    usesSecurityWorkspace ||
    usesDevOpsWorkspace ||
    [
      'qr-generator',
      'password',
      'token',
      'nanoid',
      'secure-random',
      'lorem-ipsum',
      'uuid',
      'css-gradient',
      'box-shadow',
      'border-radius',
      'color-converter',
      'color-palette',
      'contrast-checker',
    ].includes(t.id);

  const visibleActions =
    t.id === 'json'
      ? ['Format JSON', 'Minify JSON', 'Validate JSON']
      : isEncodingTool(t.id)
        ? ENCODING_VISIBLE_ACTIONS[t.id] || t.actions
        : isCsvYamlTool(t.id)
          ? CSV_YAML_VISIBLE_ACTIONS[t.id] || t.actions
          : isDateTimeTool(t.id)
            ? dateTimeVisibleActions(t.id, t.actions)
            : t.actions;
  const actionButtons = visibleActions
    .map(
      (a) =>
        `<button class="primary run" data-action="${a}"><span class="btn-spark">${icons.spark}</span> ${a}</button>`,
    )
    .join('');

  let optionsHtml = '';
  if (isJsonTool(t.id)) {
    if (t.id === 'json') {
      optionsHtml = `
        <div class="toolbar-options">
          <label class="opt-select-label">Indentation
            <select id="opt-indent">
              <option value="2" selected>2</option>
              <option value="4">4</option>
              <option value="Tab">Tab</option>
            </select>
          </label>
          <label class="opt-checkbox"><input type="checkbox" id="opt-sortKeys"> Sort Keys</label>
        </div>
      `;
    } else if (t.id === 'jsonpath') {
      const pathOption = t.options.find((opt) => opt.id === 'path');
      optionsHtml = `
        <div class="toolbar-options">
          <label class="opt-text-label">${escapeHtml(pathOption?.label || 'JSONPath Expression')}
            <input type="text" id="opt-path" class="opt-input-text" value="${escapeHtml(pathOption?.default || '$..*')}" aria-label="JSONPath expression" spellcheck="false">
          </label>
        </div>
      `;
    } else if (t.id === 'json-to-ts') {
      optionsHtml = `
        <div class="toolbar-options">
          <label class="opt-text-label">Root Interface Name
            <input type="text" id="opt-rootName" class="opt-input-text" value="RootObject" aria-label="Root interface name" spellcheck="false">
          </label>
        </div>
      `;
    }
  } else if (!usesDedicatedWorkspace) {
    const optionDefs = isEncodingTool(t.id)
      ? encodingOptions(t.id)
      : isConversionTool(t.id)
        ? conversionOptions(t.id)
        : isCsvYamlTool(t.id)
          ? csvYamlOptions(t.id)
          : t.options || [];
    if (optionDefs.length > 0) {
      optionsHtml =
        `<div class="toolbar-options${isDateTimeTool(t.id) ? ' date-time-options' : ''}">` +
        optionDefs
          .map((opt) => {
            if (opt.type === 'select') {
              const choices = opt.choices
                .map(
                  (c) =>
                    `<option value="${escapeHtml(c)}" ${c === opt.default ? 'selected' : ''}>${escapeHtml(c)}</option>`,
                )
                .join('');
              return `<label class="opt-select-label" title="${escapeHtml(opt.hint || '')}">${escapeHtml(opt.label)} <select id="opt-${opt.id}">${choices}</select></label>`;
            }
            if (opt.type === 'checkbox') {
              return `<label class="opt-checkbox" title="${escapeHtml(opt.hint || '')}"><input type="checkbox" id="opt-${opt.id}" ${opt.default ? 'checked' : ''}> ${escapeHtml(opt.label)}</label>`;
            }
            if (opt.type === 'date' || opt.type === 'time') {
              return `<label class="opt-date-label">${escapeHtml(opt.label)} <input type="${opt.type}" id="opt-${opt.id}" value="${escapeHtml(opt.default || '')}" aria-label="${escapeHtml(opt.label)}"></label>`;
            }
            if (opt.type === 'text') {
              return `<label class="opt-text-label" title="${escapeHtml(opt.hint || '')}">${escapeHtml(opt.label)} <input type="text" id="opt-${opt.id}" value="${escapeHtml(opt.default || '')}" class="opt-input-text" aria-label="${escapeHtml(opt.label)}"></label>`;
            }
            return '';
          })
          .join('') +
        `</div>`;
    }
  }

  const secondaryDocument = {
    'json-diff': {
      label: 'MODIFIED JSON',
      ariaLabel: 'Modified JSON input',
      placeholder: 'Paste the modified JSON document…',
    },
    'json-schema': {
      label: 'JSON SCHEMA',
      ariaLabel: 'JSON Schema input',
      placeholder: 'Paste the JSON Schema document…',
    },
  }[t.id];
  const secondaryHtml = secondaryDocument
    ? `<div class="json-secondary-field">
        <label for="secondary-input">${secondaryDocument.label}</label>
        <textarea id="secondary-input" aria-label="${secondaryDocument.ariaLabel}" spellcheck="false" placeholder="${secondaryDocument.placeholder}"></textarea>
      </div>`
    : '';

  let viewTabsHtml = '';
  if (t.id === 'json-tree') {
    viewTabsHtml = `
      <div class="view-tabs">
        <button class="view-tab active" data-view="tree">Interactive Tree</button>
        <button class="view-tab" data-view="raw">Raw Output</button>
      </div>
    `;
  } else if (t.id === 'csv-viewer') {
    viewTabsHtml = `
      <div class="view-tabs">
        <button class="view-tab active" data-view="table">Interactive Table</button>
        <button class="view-tab" data-view="raw">Raw Output</button>
      </div>
    `;
  } else if (t.id === 'markdown-preview') {
    viewTabsHtml = `
      <div class="view-tabs">
        <button class="view-tab active" data-view="rendered">Rendered Preview</button>
        <button class="view-tab" data-view="raw">HTML Source</button>
      </div>
    `;
  } else if (t.id === 'html-preview') {
    viewTabsHtml = `
      <div class="view-tabs">
        <button class="view-tab active" data-view="sandbox">Sandboxed Preview</button>
        <button class="view-tab" data-view="raw">HTML Source</button>
      </div>
    `;
  }

  $('#main').innerHTML = `
<nav class="breadcrumb-bar" aria-label="Breadcrumb">
  <a class="back" href="/">← Tool directory</a>
  <span class="bc-sep">/</span>
  <span class="bc-cat">${t.category}</span>
  <span class="bc-sep">/</span>
  <span class="bc-cur">${t.name}</span>
</nav>

<section class="workspace-title">
  <div>
    <div class="workspace-eyebrow">
      <span class="cat-indicator">${getCategorySvg(t.category)}</span>
      <span>${t.category.toUpperCase()} / LOCAL PRECISION UTILITY</span>
      <button class="tool-fav-btn ${isFav ? 'active' : ''}" id="tool-fav" title="${isFav ? 'Remove from favorites' : 'Add to favorites'}">
        ${isFav ? icons.star : icons.starOutline}
      </button>
    </div>
    <h1>${t.name}</h1>
    <p>${t.desc}</p>
  </div>
  ${renderMachineHtml()}
</section>

${
  usesDedicatedWorkspace
    ? ''
    : `<div class="toolbar">
  <div class="actions">${actionButtons}</div>
  ${optionsHtml}
  <div class="toolbar-secondary">
    <button id="example" class="ghost" title="Load sample input for this tool">Example</button>
    ${isDateTimeTool(t.id) && t.id !== 'date-difference' ? '<button id="now" class="ghost" title="Load current UTC time">Now</button>' : ''}
    <label class="ghost file" title="Upload local file"><span class="btn-icon">${icons.upload}</span> Import<input id="file" type="file" hidden ${t.id === 'qr-reader' ? 'accept="image/*"' : ''}></label>
    <button id="clear" class="ghost" title="Clear inputs and outputs"><span class="btn-icon">${icons.clear}</span> Clear</button>
    ${isEncodingTool(t.id) ? '<button id="swap" class="ghost" title="Swap input and output values">⇄ Swap</button>' : t.id === 'number-base' ? '<button id="swap" class="ghost" title="Swap source and destination bases">⇄ Swap Bases</button>' : ''}
    ${isJsonTool(t.id) || isEncodingTool(t.id) || isNetworkingTool(t.id) || isConversionTool(t.id) || isCsvYamlTool(t.id) || isDateTimeTool(t.id) || isTestingTool(t.id) ? '<button id="reset" class="ghost" title="Restore default options and clear results">Reset</button>' : ''}
  </div>
</div>`
}

${viewTabsHtml}
<div id="interactive-container" class="interactive-view-container" style="display:none;"></div>

${
  usesDedicatedWorkspace
    ? ''
    : `<div class="editors" id="editors-area">
  <section class="editor-panel" id="panel-input">
    <div class="editor-head">
      <div class="editor-head-left">
        <span class="editor-title">INPUT</span>
        <span class="editor-stats" id="in-count">0 chars · 0 B</span>
      </div>
      <div class="editor-head-actions">
        <button class="ghost action-wrap" title="Toggle word wrap"><span class="btn-icon">${icons.wrap}</span> Wrap</button>
        <button class="ghost action-fullscreen" title="Toggle fullscreen"><span class="btn-icon">${icons.fullscreen}</span></button>
      </div>
    </div>
    <div class="editor-drop-zone">
      <div class="line-numbers" id="in-lines">1</div>
      <textarea id="input" aria-label="Tool input" spellcheck="false" placeholder="${t.id === 'date-difference' ? 'Optional raw JSON with start/end, or two ISO dates…' : t.id === 'mime-inspector' ? 'Enter hex byte pairs, text:…, or import a binary file…' : t.id === 'cron-builder' ? 'Enter a five-field cron expression, for example 0 9 * * 1-5…' : t.id === 'mock-data-generator' ? 'Enter a JSON configuration with count, seed and schema…' : t.id === 'qr-reader' ? 'Import a QR image or paste a data:image URL…' : t.id === 'regex' ? 'Enter a JSON configuration with pattern, flags and text…' : "Enter input data here or click 'Example' above…"}"></textarea>
    </div>
    ${secondaryHtml}
    <div class="editor-foot">
      <span class="cursor-pos" id="in-cursor">Ln 1, Col 1</span>
    </div>
  </section>

  <section class="editor-panel" id="panel-output">
    <div class="editor-head">
      <div class="editor-head-left">
        <span class="editor-title">OUTPUT</span>
        <span class="editor-stats" id="out-count">0 chars · 0 B</span>
      </div>
      <div class="editor-head-actions">
        <button class="ghost action-wrap" title="Toggle word wrap"><span class="btn-icon">${icons.wrap}</span> Wrap</button>
        <button class="ghost action-fullscreen" title="Toggle fullscreen"><span class="btn-icon">${icons.fullscreen}</span></button>
        <button id="copy" class="ghost" title="Copy output to clipboard"><span class="btn-icon">${icons.copy}</span> Copy</button>
        <button id="download" class="ghost" title="Save output file"><span class="btn-icon">${icons.download}</span> Save</button>
      </div>
    </div>
    <div class="editor-drop-zone">
      <div class="line-numbers" id="out-lines">1</div>
      <textarea id="output" aria-label="Tool output" readonly spellcheck="false" placeholder="Your processed output will appear here…"></textarea>
    </div>
    <div class="editor-foot">
      <span class="cursor-pos" id="out-cursor">Ln 1, Col 1</span>
    </div>
  </section>
</div>
<p id="status" role="status">Ready. Processing takes place strictly in your browser.</p>`
}
`;

  // Favorite toggle in workspace
  $('#tool-fav').onclick = () => {
    favorites = favorites.includes(t.id)
      ? favorites.filter((x) => x !== t.id)
      : [...favorites, t.id];
    storageSave('df-favorites', favorites);
    const nowFav = favorites.includes(t.id);
    $('#tool-fav').classList.toggle('active', nowFav);
    $('#tool-fav').innerHTML = nowFav ? icons.star : icons.starOutline;
    nav();
  };

  if (usesSecurityWorkspace) {
    mountSecurityTool($('#interactive-container'), t);
    return;
  }

  if (usesDevOpsWorkspace) {
    mountDevOpsTool($('#interactive-container'), t);
    return;
  }

  if (usesDedicatedWorkspace) {
    mountVisualTool($('#interactive-container'), t);
    return;
  }

  const input = $('#input');
  enhanceTextareaKeyboard(input);
  const secondaryInput = $('#secondary-input');
  const output = $('#output');
  const inLines = $('#in-lines');
  const outLines = $('#out-lines');
  const inCount = $('#in-count');
  const outCount = $('#out-count');
  const inCursor = $('#in-cursor');
  const outCursor = $('#out-cursor');
  const interactiveContainer = $('#interactive-container');
  const editorsArea = $('#editors-area');
  let importedBytes = null;
  let importedQrPixels = null;
  const usesStaleProtection =
    isJsonTool(t.id) ||
    isEncodingTool(t.id) ||
    isNetworkingTool(t.id) ||
    isConversionTool(t.id) ||
    isCsvYamlTool(t.id) ||
    isDateTimeTool(t.id) ||
    isTestingTool(t.id);

  function clearWorkspaceResult(
    message = 'Ready.',
    state = 'idle',
    opType = 'processing',
    opDetail = null,
  ) {
    if (!usesStaleProtection) return;
    stop();
    output.value = '';
    updateLineNumbers(output, outLines);
    updateStats('', outCount);
    interactiveContainer.innerHTML = '';
    interactiveContainer.style.display = 'none';
    editorsArea.style.display = 'grid';
    status(message, state, opType, opDetail);
  }

  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error('The image could not be decoded.'));
      image.src = src;
    });
  }

  function extractImagePixels(image, label) {
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) {
      throw new Error('The image has no usable dimensions.');
    }
    if (width * height > 4_000_000) {
      throw new Error('Image exceeds the four-megapixel safety limit.');
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      throw new Error('Canvas image extraction is unavailable.');
    }
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, width, height);
    return { imageData: pixels.data, width, height, label };
  }

  async function prepareQrPixels() {
    const text = input.value.trim();
    if (importedQrPixels || !text.startsWith('data:image/')) return;
    importedQrPixels = extractImagePixels(
      await loadImageElement(text),
      'data URL',
    );
  }

  function applyJsonDocument(value) {
    if (t.id === 'date-difference' && value.trim()) {
      try {
        const parsed = JSON.parse(value);
        if (
          parsed &&
          typeof parsed === 'object' &&
          'start' in parsed &&
          'end' in parsed
        ) {
          const startEl = $('#opt-start');
          const endEl = $('#opt-end');
          if (startEl) startEl.value = String(parsed.start ?? '');
          if (endEl) endEl.value = String(parsed.end ?? '');
          clearWorkspaceResult('Input changed. Run the tool again.', 'idle');
          return;
        }
      } catch {
        // Fall through to the literal input value.
      }
    }
    const pairKeys = {
      'json-diff': ['original', 'modified'],
      'json-schema': ['data', 'schema'],
    };
    const keys = pairKeys[t.id];
    if (keys && secondaryInput && value.trim()) {
      try {
        const parsed = JSON.parse(value);
        if (
          parsed &&
          typeof parsed === 'object' &&
          keys[0] in parsed &&
          keys[1] in parsed
        ) {
          input.value = JSON.stringify(parsed[keys[0]], null, 2);
          secondaryInput.value = JSON.stringify(parsed[keys[1]], null, 2);
          input.dispatchEvent(new Event('input'));
          secondaryInput.dispatchEvent(new Event('input'));
          return;
        }
      } catch {
        // Fall through to the literal input value.
      }
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function updateLineNumbers(textarea, lineEl) {
    const lineCount = (textarea.value.match(/\n/g) || []).length + 1;
    let numbers = '';
    for (let i = 1; i <= lineCount; i++) numbers += `${i}\n`;
    lineEl.textContent = numbers;
  }

  function updateStats(text, statEl) {
    const bytes = new TextEncoder().encode(text).length;
    statEl.textContent = `${text.length} chars · ${formatBytes(bytes)}`;
  }

  function updateCursorPos(textarea, cursorEl) {
    const val = textarea.value.slice(0, textarea.selectionStart);
    const lines = val.split('\n');
    cursorEl.textContent = `Ln ${lines.length}, Col ${lines[lines.length - 1].length + 1}`;
  }

  input.addEventListener('scroll', () => {
    inLines.scrollTop = input.scrollTop;
  });
  output.addEventListener('scroll', () => {
    outLines.scrollTop = output.scrollTop;
  });

  input.oninput = () => {
    updateLineNumbers(input, inLines);
    updateStats(input.value, inCount);
    updateCursorPos(input, inCursor);
    if (t.id === 'mime-inspector') importedBytes = null;
    if (t.id === 'qr-reader') importedQrPixels = null;
    if (usesStaleProtection)
      clearWorkspaceResult('Input changed. Run the tool again.');
  };

  if (secondaryInput) {
    secondaryInput.addEventListener('input', () =>
      clearWorkspaceResult('Secondary input changed. Run the tool again.'),
    );
  }

  input.addEventListener('keyup', () => updateCursorPos(input, inCursor));
  input.addEventListener('click', () => updateCursorPos(input, inCursor));

  output.addEventListener('keyup', () => updateCursorPos(output, outCursor));
  output.addEventListener('click', () => updateCursorPos(output, outCursor));

  document.querySelectorAll('.action-wrap').forEach((btn) => {
    btn.onclick = () => {
      const panel = btn.closest('.editor-panel');
      const ta = panel.querySelector('textarea');
      const isWrapped = ta.style.whiteSpace === 'pre-wrap';
      ta.style.whiteSpace = isWrapped ? 'pre' : 'pre-wrap';
      btn.classList.toggle('active', !isWrapped);
    };
  });

  document.querySelectorAll('.action-fullscreen').forEach((btn) => {
    btn.onclick = () => {
      const panel = btn.closest('.editor-panel');
      panel.classList.toggle('fullscreen');
      btn.innerHTML = panel.classList.contains('fullscreen')
        ? `<span class="btn-icon">${icons.clear}</span>`
        : `<span class="btn-icon">${icons.fullscreen}</span>`;
    };
  });

  document.querySelectorAll('.view-tab').forEach((tab) => {
    tab.onclick = () => {
      document
        .querySelectorAll('.view-tab')
        .forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      const viewMode = tab.dataset.view;

      if (viewMode === 'raw') {
        interactiveContainer.style.display = 'none';
        editorsArea.style.display = 'grid';
      } else {
        interactiveContainer.style.display = 'block';
        if (t.id === 'csv-viewer') {
          editorsArea.style.display = 'none';
        }
      }
    };
  });

  if (usesStaleProtection) {
    document
      .querySelectorAll('.toolbar-options input, .toolbar-options select')
      .forEach((control) => {
        for (const eventName of ['input', 'change']) {
          control.addEventListener(eventName, () =>
            clearWorkspaceResult('Options changed. Run the tool again.'),
          );
        }
      });
  }

  const customVisualGenerators = [
    'flexbox-playground',
    'cubic-bezier',
    'css-grid',
    'css-transform',
    'css-filter',
    'css-unit-converter',
    'css-animation',
    'color-palette',
    'contrast-checker',
    'svg-optimizer',
    'svg-preview',
  ];
  if (isVisualTool(t.id)) {
    if (customVisualGenerators.includes(t.id) && editorsArea) {
      editorsArea.style.display = 'none';
    }
    if (customVisualGenerators.includes(t.id)) {
      const tb = $('.toolbar');
      if (tb) tb.style.display = 'none';
    }
    mountVisualTool(interactiveContainer, t, input, output, () => {
      updateLineNumbers(output, outLines);
      updateStats(output.value, outCount);
      updateLineNumbers(input, inLines);
      updateStats(input.value, inCount);
    });
  }

  $('#example').onclick = () => {
    applyJsonDocument(t.example);
  };

  $('#clear').onclick = () => {
    stop();
    importedBytes = null;
    input.value = '';
    if (t.id === 'mime-inspector') {
      const filenameEl = $('#opt-filename');
      if (filenameEl) filenameEl.value = '';
    }
    if (secondaryInput) secondaryInput.value = '';
    if (isDateTimeTool(t.id)) {
      document
        .querySelectorAll(
          '.toolbar-options input[type="date"], .toolbar-options input[type="time"]',
        )
        .forEach((control) => {
          control.value = '';
        });
    }
    output.value = '';
    interactiveContainer.innerHTML = '';
    interactiveContainer.style.display = 'none';
    editorsArea.style.display = 'grid';
    input.dispatchEvent(new Event('input'));
    updateLineNumbers(output, outLines);
    updateStats('', outCount);
    status('Ready.', 'idle');
  };

  const nowButton = $('#now');
  if (nowButton) {
    nowButton.onclick = () => {
      stop();
      const unitId =
        t.id === 'datetime-converter' ? 'timestampUnit' : 'inputUnit';
      const unit = $(`#opt-${unitId}`)?.value || 'Auto';
      const nowMs = Date.now();
      input.value =
        unit === 'Milliseconds'
          ? String(nowMs)
          : unit === 'Microseconds'
            ? String(BigInt(nowMs) * 1000n)
            : unit === 'Nanoseconds'
              ? String(BigInt(nowMs) * 1_000_000n)
              : String(Math.floor(nowMs / 1000));
      input.dispatchEvent(new Event('input'));
      updateLineNumbers(input, inLines);
      updateStats(input.value, inCount);
      updateCursorPos(input, inCursor);
      status('Current UTC time loaded. Run the tool again.', 'idle');
    };
  }

  const resetButton = $('#reset');
  if (resetButton) {
    resetButton.onclick = () => {
      stop();
      importedBytes = null;
      input.value = '';
      if (secondaryInput) secondaryInput.value = '';
      output.value = '';
      if (t.id === 'json') {
        const indentEl = $('#opt-indent');
        const sortKeysEl = $('#opt-sortKeys');
        if (indentEl) indentEl.value = '2';
        if (sortKeysEl) sortKeysEl.checked = false;
      } else if (
        isEncodingTool(t.id) ||
        isNetworkingTool(t.id) ||
        isConversionTool(t.id) ||
        isCsvYamlTool(t.id) ||
        isDateTimeTool(t.id) ||
        isTestingTool(t.id)
      ) {
        const defaults = isEncodingTool(t.id)
          ? encodingOptions(t.id)
          : isConversionTool(t.id)
            ? conversionOptions(t.id)
            : isCsvYamlTool(t.id)
              ? csvYamlOptions(t.id)
              : t.options || [];
        for (const opt of defaults) {
          const el = $(`#opt-${opt.id}`);
          if (!el) continue;
          if (opt.type === 'checkbox') el.checked = Boolean(opt.default);
          else el.value = opt.default;
        }
      }
      input.dispatchEvent(new Event('input'));
      updateLineNumbers(output, outLines);
      updateStats('', outCount);
      clearWorkspaceResult('Defaults restored.');
    };
  }

  const swapButton = $('#swap');
  if (swapButton) {
    swapButton.onclick = () => {
      stop();
      if (t.id === 'number-base') {
        const fromEl = $('#opt-fromBase');
        const toEl = $('#opt-toBase');
        if (fromEl && toEl) {
          const previousFrom = fromEl.value;
          fromEl.value = toEl.value;
          toEl.value = previousFrom;
        }
        clearWorkspaceResult('Bases swapped. Run the tool again.');
        return;
      }
      const previousInput = input.value;
      input.value = output.value;
      output.value = previousInput;
      updateLineNumbers(input, inLines);
      updateStats(input.value, inCount);
      updateCursorPos(input, inCursor);
      updateLineNumbers(output, outLines);
      updateStats(output.value, outCount);
      updateCursorPos(output, outCursor);
      status('Input and output swapped. Run the tool again.', 'idle');
    };
  }

  $('#file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      status('Maximum file size is 5 MB.', 'error');
      return;
    }

    if (t.id === 'qr-reader') {
      if (!file.type.startsWith('image/')) {
        status('Select an image file.', 'error');
        e.target.value = '';
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      try {
        const image = await loadImageElement(objectUrl);
        const pixels = extractImagePixels(image, file.name);
        input.value = `Loaded image: ${file.name} (${pixels.width}x${pixels.height})`;
        input.dispatchEvent(new Event('input'));
        importedQrPixels = pixels;
        updateLineNumbers(input, inLines);
        updateStats(input.value, inCount);
        updateCursorPos(input, inCursor);
        status(
          `Imported ${file.name} (${formatBytes(file.size)}). Run Decode QR Code to scan.`,
          'idle',
        );
      } catch (error) {
        status(`Error: ${error.message}`, 'error');
      } finally {
        URL.revokeObjectURL(objectUrl);
        e.target.value = '';
      }
      return;
    }

    if (t.id === 'mime-inspector') {
      const buffer = await file.arrayBuffer();
      const previewBytes = Array.from(new Uint8Array(buffer).slice(0, 64));
      const preview = previewBytes
        .map((byte) => byte.toString(16).padStart(2, '0').toUpperCase())
        .join(' ');
      input.value = file.size > 64 ? `${preview} …` : preview;
      input.dispatchEvent(new Event('input'));
      importedBytes = new Uint8Array(buffer);
      const filenameEl = $('#opt-filename');
      if (filenameEl) filenameEl.value = file.name;
      updateLineNumbers(input, inLines);
      updateStats(input.value, inCount);
      updateCursorPos(input, inCursor);
      status(
        `Imported ${file.name} (${formatBytes(file.size)}). Run Inspect Bytes to analyze.`,
        'idle',
      );
      e.target.value = '';
      return;
    }

    applyJsonDocument(await file.text());
  };

  $('#copy').onclick = async () => {
    const success = await copyToClipboard(output.value);
    if (success) {
      status('Copied to clipboard.', 'completed');
    } else {
      status(
        'Clipboard unavailable. Select and copy output manually.',
        'error',
      );
    }
  };

  $('#download').onclick = () => {
    let ext = 'txt';
    let mime = 'text/plain';

    if (t.id === 'mock-data-generator') {
      const format = $('#opt-format')?.value;
      if (format === 'CSV (Sanitized)') {
        ext = 'csv';
        mime = 'text/csv';
      } else if (format === 'SQL INSERT Statements') {
        ext = 'sql';
        mime = 'application/sql';
      } else {
        ext = 'json';
        mime = 'application/json';
      }
    } else if (
      t.id === 'json' ||
      (t.id.startsWith('json-') &&
        t.id !== 'json-to-ts' &&
        !isConversionTool(t.id)) ||
      t.id === 'jsonpath' ||
      t.id === 'yaml-to-json' ||
      t.id === 'csv-to-json' ||
      t.id === 'xml-to-json' ||
      t.id === 'url-parser' ||
      t.id === 'http-status-reference' ||
      t.id === 'http-header-inspector' ||
      t.id === 'user-agent-parser' ||
      t.id === 'ip-cidr-calculator' ||
      t.id === 'query-string' ||
      t.id === 'number-base' ||
      t.id === 'utf8-inspector' ||
      t.id === 'multi-hash' ||
      t.id === 'jwt-decoder' ||
      t.id === 'password-strength' ||
      t.id === 'aes-encrypt' ||
      t.id === 'datetime-converter' ||
      t.id === 'date-difference' ||
      t.id === 'mime-inspector' ||
      t.id === 'cron-builder' ||
      t.id === 'qr-reader' ||
      t.id === 'regex'
    ) {
      ext = 'json';
      mime = 'application/json';
    } else if (t.id === 'json-to-csv') {
      ext = 'csv';
      mime = 'text/csv';
    } else if (t.id === 'csv-viewer') {
      ext = 'json';
      mime = 'application/json';
    } else if (t.id === 'json-to-yaml') {
      ext = 'yaml';
      mime = 'text/yaml';
    } else if (t.id === 'yaml-formatter') {
      const isValidationMessage = output.value === 'Valid YAML document.';
      ext = isValidationMessage ? 'txt' : 'yaml';
      mime = isValidationMessage ? 'text/plain' : 'text/yaml';
    } else if (t.id === 'json-to-xml') {
      ext = 'xml';
      mime = 'application/xml';
    } else if (
      t.id === 'html-entities' ||
      t.id === 'html-formatter' ||
      t.id === 'html-minifier' ||
      t.id === 'html-preview'
    ) {
      ext = 'html';
      mime = 'text/html';
    } else if (t.id === 'css-formatter' || t.id === 'css-minifier') {
      ext = 'css';
      mime = 'text/css';
    } else if (t.id === 'js-formatter' || t.id === 'js-minifier') {
      ext = 'js';
      mime = 'application/javascript';
    } else if (t.id === 'ts-formatter' || t.id === 'json-to-ts') {
      ext = 'ts';
      mime = 'application/typescript';
    } else if (t.id === 'sql-formatter') {
      ext = 'sql';
      mime = 'application/sql';
    } else if (t.id === 'markdown-formatter' || t.id === 'markdown-preview') {
      ext = 'md';
      mime = 'text/markdown';
    } else if (t.id === 'svg-optimizer' || t.id === 'svg-preview') {
      ext = 'svg';
      mime = 'image/svg+xml';
    }

    downloadFile(
      `${t.id}-export.${ext}`,
      output.value || input.value,
      `${mime};charset=utf-8`,
    );
  };

  // Run operation
  document.querySelectorAll('button.run').forEach((btn) => {
    btn.onclick = async () => {
      stop();
      const action = btn.dataset.action;
      const engineAction = isJsonTool(t.id)
        ? JSON_ACTION_MAP[action] || action
        : isEncodingTool(t.id)
          ? encodingAction(t.id, action)
          : isConversionTool(t.id)
            ? conversionAction(t.id, action)
            : isCsvYamlTool(t.id)
              ? csvYamlAction(t.id, action)
              : action;
      const opInfo = getOpInfo(t.id, engineAction);
      status('Processing locally…', 'processing', opInfo.type, opInfo);

      if (usesStaleProtection) {
        try {
          checkInputLimits(input.value);
          if (secondaryInput) checkInputLimits(secondaryInput.value);
        } catch (error) {
          const message = `Error: ${error.message}`;
          clearWorkspaceResult(message, 'error', opInfo.type, opInfo);
          return;
        }
      }

      if (t.id === 'qr-reader') {
        try {
          await prepareQrPixels();
        } catch (error) {
          clearWorkspaceResult(
            `Error: ${error.message}`,
            'error',
            opInfo.type,
            opInfo,
          );
          return;
        }
      }

      const opts = {};
      const optionDefs = isEncodingTool(t.id)
        ? encodingOptions(t.id)
        : isConversionTool(t.id)
          ? conversionOptions(t.id)
          : isCsvYamlTool(t.id)
            ? csvYamlOptions(t.id)
            : t.options || [];
      for (const opt of optionDefs) {
        const el = $(`#opt-${opt.id}`);
        if (el) {
          opts[opt.id] = opt.type === 'checkbox' ? el.checked : el.value;
        }
      }
      if (t.id === 'mime-inspector' && importedBytes) {
        opts.rawBytes = importedBytes;
      }
      if (t.id === 'qr-reader' && importedQrPixels) {
        opts.imageData = importedQrPixels.imageData;
        opts.width = importedQrPixels.width;
        opts.height = importedQrPixels.height;
      }
      const indentEl = $('#opt-indent');
      if (indentEl && !isConversionTool(t.id) && t.id !== 'yaml-formatter') {
        opts.indent =
          t.id === 'json'
            ? indentEl.value
            : indentEl.value === 'Tab'
              ? '\t'
              : Number(indentEl.value);
      }
      const sortKeysEl = $('#opt-sortKeys');
      if (sortKeysEl) {
        opts.sortKeys = sortKeysEl.checked;
      }
      const rootNameEl = $('#opt-rootName');
      if (rootNameEl) {
        opts.rootName = rootNameEl.value;
      }

      const jsonWorkerArg =
        t.id === 'jsonpath'
          ? $('#opt-path')?.value
          : secondaryInput
            ? secondaryInput.value
            : undefined;

      worker = new Worker(new URL('./worker.js', import.meta.url), {
        type: 'module',
      });
      const currentOp = operation;

      worker.onmessage = (e) => {
        if (currentOp !== operation) return;
        clearTimeout(timeout);
        const { result, error, meta } = e.data;

        if (error) {
          if (usesStaleProtection)
            clearWorkspaceResult(
              `Error: ${error}`,
              'error',
              opInfo.type,
              opInfo,
            );
          else status(`Error: ${error}`, 'error', opInfo.type, opInfo);
        } else {
          output.value = result;
          updateLineNumbers(output, outLines);
          updateStats(result, outCount);
          let completionMessage = `Completed in ${meta?.timeMs || 0} ms.`;
          let completionState = 'completed';
          try {
            const parsedResult = JSON.parse(result);
            const assertion = parsedResult?.assertion;
            if (t.id === 'json-schema' && parsedResult?.state) {
              completionMessage = `Completed: ${parsedResult.state} in ${meta?.timeMs || 0} ms.`;
              completionState =
                parsedResult.state === 'VALID' ? 'completed' : 'error';
            } else if (assertion?.status === 'passed') {
              completionMessage = `Assertion passed in ${meta?.timeMs || 0} ms.`;
            } else if (assertion?.status === 'failed') {
              completionMessage = `Assertion failed in ${meta?.timeMs || 0} ms.`;
              completionState = 'error';
            }
          } catch {}
          status(completionMessage, completionState, opInfo.type, opInfo);

          if (t.id === 'json-tree') {
            try {
              renderTreeViewer(interactiveContainer, JSON.parse(input.value));
              interactiveContainer.style.display = 'block';
            } catch {}
          } else if (t.id === 'csv-viewer') {
            try {
              const rawCsv =
                input.value.charCodeAt(0) === 0xfeff
                  ? input.value.slice(1)
                  : input.value;
              renderDataTable(interactiveContainer, rawCsv, opts.delimiter);
              interactiveContainer.style.display = 'block';
              editorsArea.style.display = 'none';
            } catch {}
          } else if (t.id === 'markdown-preview') {
            interactiveContainer.innerHTML = `<div class="rendered-markdown-body">${result}</div>`;
            interactiveContainer.style.display = 'block';
          } else if (t.id === 'html-preview') {
            interactiveContainer.innerHTML = `<iframe sandbox="" class="preview-sandbox-iframe" srcdoc="${result.replace(/"/g, '&quot;')}"></iframe>`;
            interactiveContainer.style.display = 'block';
          } else if (
            (isNetworkingTool(t.id) && hasNetworkingSummary(t.id)) ||
            (isConversionTool(t.id) && hasConversionSummary(t.id)) ||
            (isDateTimeTool(t.id) && DATE_TIME_STRUCTURED_TOOL_IDS.has(t.id)) ||
            (isTestingTool(t.id) &&
              (t.id === 'mime-inspector' ||
                t.id === 'cron-builder' ||
                t.id === 'mock-data-generator' ||
                t.id === 'qr-reader' ||
                t.id === 'regex'))
          ) {
            const hasSummary = renderStructuredSummary(
              interactiveContainer,
              result,
              t.id === 'mock-data-generator' ? { previewLimit: 20 } : {},
            );
            interactiveContainer.style.display = hasSummary ? 'block' : 'none';
          }
        }
      };

      worker.onerror = (err) => {
        if (currentOp !== operation) return;
        stop();
        const message = `Worker Error: ${err.message || 'Execution failed'}`;
        if (usesStaleProtection)
          clearWorkspaceResult(message, 'error', opInfo.type, opInfo);
        else status(message, 'error', opInfo.type, opInfo);
      };

      worker.onmessageerror = () => {
        if (currentOp !== operation) return;
        stop();
        const message = 'Worker Error: Result could not be transferred.';
        if (usesStaleProtection)
          clearWorkspaceResult(message, 'error', opInfo.type, opInfo);
        else status(message, 'error', opInfo.type, opInfo);
      };

      const timeLimit = t.id === 'regex' ? 1200 : 25000;
      timeout = setTimeout(() => {
        stop();
        const message = 'Operation exceeded the safety time limit.';
        if (usesStaleProtection)
          clearWorkspaceResult(message, 'error', opInfo.type, opInfo);
        else status(message, 'error', opInfo.type, opInfo);
      }, timeLimit);

      worker.postMessage({
        id: t.id,
        input: input.value,
        action: engineAction,
        options: opts,
        indent: opts.indent || 2,
        secondaryInput: jsonWorkerArg,
      });
    };
  });
}

function status(msg, state, opType = 'processing', opDetail = null) {
  const statusEl = $('#status');
  if (statusEl) {
    statusEl.textContent = msg;
    statusEl.className = state;
  }
  updateMachineState(document, state, opType, opDetail);
}

function route() {
  const hash = location.hash.slice(1);
  const path = location.pathname;

  activeInfoPage = null;

  // Handle SEO-friendly path routes or hash fallback
  let toolId = null;
  if (path.startsWith('/tools/')) {
    const parts = path.split('/').filter(Boolean);
    if (parts.length >= 2) {
      toolId = parts[1];
    }
  } else if (hash) {
    toolId = hash;
  }

  // Handle static informational pages
  if (path === '/about' || path === '/about/' || hash === 'about') {
    stop();
    current = null;
    activeInfoPage = 'about';
    nav();
    $('#main').innerHTML = renderAboutPage();
    window.scrollTo(0, 0);
    return;
  }

  if (path === '/privacy' || path === '/privacy/' || hash === 'privacy') {
    stop();
    current = null;
    activeInfoPage = 'privacy';
    nav();
    $('#main').innerHTML = renderPrivacyPage();
    window.scrollTo(0, 0);
    return;
  }

  if (path === '/terms' || path === '/terms/' || hash === 'terms') {
    stop();
    current = null;
    activeInfoPage = 'terms';
    nav();
    $('#main').innerHTML = renderTermsPage();
    window.scrollTo(0, 0);
    return;
  }

  if (path === '/help' || path === '/help/' || hash === 'help') {
    stop();
    current = null;
    activeInfoPage = 'help';
    nav();
    $('#main').innerHTML = renderHelpPage();
    window.scrollTo(0, 0);
    return;
  }

  if (path === '/licenses' || path === '/licenses/' || hash === 'licenses') {
    stop();
    current = null;
    activeInfoPage = 'licenses';
    nav();
    $('#main').innerHTML = renderLicensesPage();
    window.scrollTo(0, 0);
    return;
  }

  const tool = toolId ? allTools.find((t) => t.id === toolId) : null;
  if (tool) {
    openTool(tool);
  } else {
    home();
  }
  window.scrollTo(0, 0);
}

// Service Worker Registration for PWA offline capability
if (
  'serviceWorker' in navigator &&
  window.location.protocol.startsWith('http')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[PWA] Service worker registration error:', err);
    });
  });
}

$('#search').oninput = () => {
  filter = 'All tools';
  if (current) {
    location.hash = '';
    home();
  } else {
    nav();
    $('#catalog-title').textContent = filter;
    renderCards();
  }
};

$('#menu').onclick = () => {
  $('#sidebar').classList.toggle('open');
};

$('#theme').onclick = () => {
  document.documentElement.classList.toggle('light');
  storageSave('df-light', document.documentElement.classList.contains('light'));
};

document.documentElement.classList.toggle(
  'light',
  storageRead('df-light', false),
);

window.addEventListener('hashchange', route);
window.addEventListener('popstate', route);

// Footer link SPA navigation
document.querySelectorAll('footer a').forEach((a) => {
  a.addEventListener('click', (e) => {
    const href = a.getAttribute('href');
    if (href && href.startsWith('/')) {
      e.preventDefault();
      history.pushState(null, '', href);
      route();
    }
  });
});

route();
