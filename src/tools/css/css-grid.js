/**
 * CSS Grid Generator Tool
 * Interactive CSS Grid layout generator with configurable columns, rows,
 * track sizes (fr, px, %), gaps, template areas, spans, and HTML/CSS generation.
 */

export const DEFAULT_GRID_CONFIG = {
  columns: 'repeat(3, 1fr)',
  rows: 'auto auto',
  gap: '16px',
  justifyContent: 'stretch',
  alignItems: 'stretch',
  items: [
    { id: 1, text: 'Header', colStart: 1, colSpan: 3, rowStart: 1, rowSpan: 1 },
    {
      id: 2,
      text: 'Sidebar',
      colStart: 1,
      colSpan: 1,
      rowStart: 2,
      rowSpan: 1,
    },
    {
      id: 3,
      text: 'Content',
      colStart: 2,
      colSpan: 2,
      rowStart: 2,
      rowSpan: 1,
    },
  ],
};

/**
 * Builds CSS rules and HTML snippet for CSS Grid.
 * @param {Object} config
 * @returns {{ css: string, html: string }}
 */
export function buildGridCss(config) {
  const cols = config.columns || 'repeat(3, 1fr)';
  const rows = config.rows || 'auto';
  const gap = config.gap || '16px';
  const items = config.items || DEFAULT_GRID_CONFIG.items;

  const containerLines = [
    `  display: grid;`,
    `  grid-template-columns: ${cols};`,
    `  grid-template-rows: ${rows};`,
    `  gap: ${gap};`,
  ];

  if (config.justifyContent && config.justifyContent !== 'stretch') {
    containerLines.push(`  justify-content: ${config.justifyContent};`);
  }
  if (config.alignItems && config.alignItems !== 'stretch') {
    containerLines.push(`  align-items: ${config.alignItems};`);
  }
  if (config.justifyItems && config.justifyItems !== 'stretch') {
    containerLines.push(`  justify-items: ${config.justifyItems};`);
  }
  if (config.alignContent && config.alignContent !== 'stretch') {
    containerLines.push(`  align-content: ${config.alignContent};`);
  }
  if (config.autoFlow && config.autoFlow !== 'row') {
    containerLines.push(`  grid-auto-flow: ${config.autoFlow};`);
  }

  const containerCss = `.grid-container {\n${containerLines.join('\n')}\n}`;

  const itemBlocks = items.map((it, idx) => {
    const lines = [];
    if (it.colStart !== undefined && it.colSpan !== undefined) {
      lines.push(`  grid-column: ${it.colStart} / span ${it.colSpan};`);
    } else if (it.colStart !== undefined) {
      lines.push(`  grid-column: ${it.colStart};`);
    }

    if (it.rowStart !== undefined && it.rowSpan !== undefined) {
      lines.push(`  grid-row: ${it.rowStart} / span ${it.rowSpan};`);
    } else if (it.rowStart !== undefined) {
      lines.push(`  grid-row: ${it.rowStart};`);
    }

    if (it.alignSelf && it.alignSelf !== 'auto') {
      lines.push(`  align-self: ${it.alignSelf};`);
    }
    if (it.justifySelf && it.justifySelf !== 'auto') {
      lines.push(`  justify-self: ${it.justifySelf};`);
    }

    return `.grid-item-${idx + 1} {\n${lines.join('\n') || '  /* auto placement */'}\n}`;
  });

  const css = `${containerCss}\n\n${itemBlocks.join('\n\n')}`;
  const htmlItems = items
    .map(
      (it, idx) =>
        `  <div class="grid-item grid-item-${idx + 1}">${it.text || `Item ${idx + 1}`}</div>`,
    )
    .join('\n');
  const html = `<div class="grid-container">\n${htmlItems}\n</div>`;

  return { css, html };
}

export const cssGridTool = {
  id: 'css-grid',
  name: 'CSS Grid Generator',
  category: 'CSS',
  symbol: '▦',
  desc: 'Design 2D CSS Grid layouts with explicit track sizing (fr, px, %), gaps, spans, and code export.',
  actions: ['Generate CSS'],
  example: JSON.stringify(DEFAULT_GRID_CONFIG, null, 2),
  options: [
    {
      id: 'outputStyle',
      label: 'Output Export',
      type: 'select',
      choices: ['CSS Only', 'HTML and CSS', 'Container Rule Only'],
      default: 'HTML and CSS',
    },
  ],
  run: (input, action = 'Generate CSS', options = {}) => {
    let config = DEFAULT_GRID_CONFIG;
    if (input && input.trim()) {
      try {
        config = JSON.parse(input);
      } catch {
        throw new Error('Input must be a valid JSON Grid configuration.');
      }
    }

    const { css, html } = buildGridCss(config);
    const style = options.outputStyle || 'HTML and CSS';

    if (style === 'CSS Only') return css;
    if (style === 'Container Rule Only') return css.split('\n\n')[0];
    return `<!-- HTML -->\n${html}\n\n/* CSS */\n${css}`;
  },
};
