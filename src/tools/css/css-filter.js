/**
 * CSS Filter Generator Tool
 * Interactive CSS filter generator for blur, brightness, contrast, grayscale,
 * hue-rotate, invert, opacity, saturate, sepia, and drop-shadow with local image preview.
 */

export const DEFAULT_FILTER_CONFIG = {
  blur: 0, // px
  brightness: 100, // %
  contrast: 100, // %
  grayscale: 0, // %
  hueRotate: 0, // deg
  invert: 0, // %
  opacity: 100, // %
  saturate: 100, // %
  sepia: 0, // %
  dropShadow: { x: 0, y: 0, blur: 0, color: 'transparent' },
};

/**
 * Builds CSS filter declaration string.
 * @param {Object} config
 * @returns {string}
 */
export function buildFilterCss(config) {
  const parts = [];

  if (config.blur && config.blur > 0) parts.push(`blur(${config.blur}px)`);
  if (config.brightness !== undefined && config.brightness !== 100)
    parts.push(`brightness(${config.brightness}%)`);
  if (config.contrast !== undefined && config.contrast !== 100)
    parts.push(`contrast(${config.contrast}%)`);
  if (config.grayscale && config.grayscale > 0)
    parts.push(`grayscale(${config.grayscale}%)`);
  if (config.hueRotate && config.hueRotate !== 0)
    parts.push(`hue-rotate(${config.hueRotate}deg)`);
  if (config.invert && config.invert > 0)
    parts.push(`invert(${config.invert}%)`);
  if (config.opacity !== undefined && config.opacity !== 100)
    parts.push(`opacity(${config.opacity}%)`);
  if (config.saturate !== undefined && config.saturate !== 100)
    parts.push(`saturate(${config.saturate}%)`);
  if (config.sepia && config.sepia > 0) parts.push(`sepia(${config.sepia}%)`);

  if (
    config.dropShadow &&
    config.dropShadow.blur > 0 &&
    config.dropShadow.color !== 'transparent'
  ) {
    const ds = config.dropShadow;
    parts.push(
      `drop-shadow(${ds.x || 0}px ${ds.y || 0}px ${ds.blur}px ${ds.color})`,
    );
  }

  return parts.length > 0 ? parts.join(' ') : 'none';
}

export const cssFilterTool = {
  id: 'css-filter',
  name: 'CSS Filter Generator',
  category: 'CSS',
  symbol: '🖼',
  desc: 'Generate CSS graphic filters (blur, contrast, brightness, hue, sepia) with live image preview.',
  actions: ['Generate CSS'],
  example: JSON.stringify(
    {
      contrast: 125,
      saturate: 140,
      brightness: 110,
      blur: 0,
      grayscale: 0,
    },
    null,
    2,
  ),
  options: [
    {
      id: 'outputRule',
      label: 'Output Format',
      type: 'select',
      choices: ['filter property only', 'Full CSS class'],
      default: 'Full CSS class',
    },
  ],
  run: (input, action = 'Generate CSS', options = {}) => {
    let config = DEFAULT_FILTER_CONFIG;
    if (input && input.trim()) {
      try {
        config = JSON.parse(input);
      } catch {
        throw new Error('Input must be a valid JSON filter configuration.');
      }
    }

    const filterVal = buildFilterCss(config);
    if (options.outputRule === 'filter property only') {
      return `filter: ${filterVal};`;
    }
    return `.devforge-filtered {\n  filter: ${filterVal};\n}`;
  },
};
