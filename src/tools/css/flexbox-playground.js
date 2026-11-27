/**
 * Flexbox Playground Tool
 * Interactive CSS Flexible Box Layout generator with container and item property controls,
 * live preview reflecting real browser layout engines, and container/item CSS output.
 */

export const DEFAULT_FLEX_CONFIG = {
  container: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    alignContent: 'normal',
    gap: '16px',
  },
  items: [
    {
      id: 1,
      text: 'Item 1',
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: '120px',
      alignSelf: 'auto',
      order: 0,
    },
    {
      id: 2,
      text: 'Item 2',
      flexGrow: 2,
      flexShrink: 1,
      flexBasis: '160px',
      alignSelf: 'auto',
      order: 0,
    },
    {
      id: 3,
      text: 'Item 3',
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: '120px',
      alignSelf: 'auto',
      order: 0,
    },
  ],
};

/**
 * Builds CSS declarations for flex container and items.
 * @param {Object} config
 * @returns {{ containerCss: string, itemsCss: string, fullCss: string }}
 */
export function buildFlexboxCss(config) {
  const c = config.container || DEFAULT_FLEX_CONFIG.container;
  const items = config.items || DEFAULT_FLEX_CONFIG.items;

  const containerLines = [
    `  display: flex;`,
    `  flex-direction: ${c.flexDirection || 'row'};`,
    `  flex-wrap: ${c.flexWrap || 'nowrap'};`,
    `  justify-content: ${c.justifyContent || 'flex-start'};`,
    `  align-items: ${c.alignItems || 'stretch'};`,
  ];

  if (c.alignContent && c.alignContent !== 'normal') {
    containerLines.push(`  align-content: ${c.alignContent};`);
  }
  if (c.gap) {
    containerLines.push(`  gap: ${c.gap};`);
  }

  const containerCss = `.flex-container {\n${containerLines.join('\n')}\n}`;

  const itemBlocks = items.map((it, idx) => {
    const lines = [];
    if (it.flexGrow !== undefined) lines.push(`  flex-grow: ${it.flexGrow};`);
    if (it.flexShrink !== undefined)
      lines.push(`  flex-shrink: ${it.flexShrink};`);
    if (it.flexBasis !== undefined)
      lines.push(`  flex-basis: ${it.flexBasis};`);
    if (it.alignSelf && it.alignSelf !== 'auto')
      lines.push(`  align-self: ${it.alignSelf};`);
    if (it.order !== undefined && it.order !== 0)
      lines.push(`  order: ${it.order};`);

    if (lines.length === 0) {
      return `.flex-item-${idx + 1} {\n  /* default properties */\n}`;
    }
    return `.flex-item-${idx + 1} {\n${lines.join('\n')}\n}`;
  });

  const itemsCss = itemBlocks.join('\n\n');
  const fullCss = `${containerCss}\n\n${itemsCss}`;

  return { containerCss, itemsCss, fullCss };
}

export const flexboxPlaygroundTool = {
  id: 'flexbox-playground',
  name: 'Flexbox Playground',
  category: 'CSS',
  symbol: '📐',
  desc: 'Interactive Flexbox layout playground with live rendering and container/item CSS export.',
  actions: ['Generate CSS'],
  example: JSON.stringify(DEFAULT_FLEX_CONFIG, null, 2),
  options: [
    {
      id: 'outputFormat',
      label: 'Output Structure',
      type: 'select',
      choices: [
        'Full CSS (Container & Items)',
        'Container CSS Only',
        'HTML & CSS Blueprint',
      ],
      default: 'Full CSS (Container & Items)',
    },
  ],
  run: (input, action = 'Generate CSS', options = {}) => {
    let config = DEFAULT_FLEX_CONFIG;
    if (input && input.trim()) {
      try {
        config = JSON.parse(input);
      } catch {
        throw new Error('Input must be a valid JSON Flexbox configuration.');
      }
    }

    const { containerCss, fullCss } = buildFlexboxCss(config);
    const fmt = options.outputFormat || 'Full CSS (Container & Items)';

    if (fmt === 'Container CSS Only') return containerCss;
    if (fmt === 'HTML & CSS Blueprint') {
      const itemCount = (config.items || []).length || 3;
      const htmlDivs = Array.from(
        { length: itemCount },
        (_, i) =>
          `  <div class="flex-item flex-item-${i + 1}">Item ${i + 1}</div>`,
      ).join('\n');
      return `/* HTML */\n<div class="flex-container">\n${htmlDivs}\n</div>\n\n/* CSS */\n${fullCss}`;
    }
    return fullCss;
  },
};
