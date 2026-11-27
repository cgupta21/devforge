/**
 * CSS Gradient Generator Tool
 * Creates linear, radial, and conic gradients with multiple stops, angle/direction,
 * presets, and live preview rendering valid CSS.
 */

export const GRADIENT_PRESETS = [
  {
    name: 'Industrial Forge (Brand)',
    type: 'linear',
    angle: 135,
    stops: [
      { color: '#171717', position: 0 },
      { color: '#A31C1B', position: 50 },
      { color: '#D12F2F', position: 100 },
    ],
  },
  {
    name: 'Emerald Anvil (Brand)',
    type: 'linear',
    angle: 90,
    stops: [
      { color: '#06110C', position: 0 },
      { color: '#174A35', position: 60 },
      { color: '#4ADE80', position: 100 },
    ],
  },
  {
    name: 'Carbon Steel',
    type: 'linear',
    angle: 180,
    stops: [
      { color: '#242424', position: 0 },
      { color: '#343434', position: 50 },
      { color: '#171717', position: 100 },
    ],
  },
  {
    name: 'Molten Core (Radial)',
    type: 'radial',
    shape: 'circle',
    stops: [
      { color: '#D12F2F', position: 0 },
      { color: '#A31C1B', position: 40 },
      { color: '#171717', position: 100 },
    ],
  },
  {
    name: 'High Precision (Conic)',
    type: 'conic',
    angle: 0,
    stops: [
      { color: '#174A35', position: 0 },
      { color: '#4ADE80', position: 50 },
      { color: '#174A35', position: 100 },
    ],
  },
];

/**
 * Builds standard CSS gradient string from configuration.
 * @param {Object} config
 * @returns {string}
 */
export function buildGradientCss(config) {
  const type = config.type || 'linear';
  const stops = (config.stops || []).map((s) => `${s.color} ${s.position}%`);
  const stopsStr = stops.join(', ');

  if (type === 'radial') {
    const shape = config.shape || 'circle';
    return `radial-gradient(${shape}, ${stopsStr})`;
  }

  if (type === 'conic') {
    const angle = config.angle !== undefined ? config.angle : 0;
    return `conic-gradient(from ${angle}deg, ${stopsStr})`;
  }

  // Linear default
  const angle = config.angle !== undefined ? config.angle : 90;
  return `linear-gradient(${angle}deg, ${stopsStr})`;
}

export const cssGradientTool = {
  id: 'css-gradient',
  name: 'CSS Gradient Generator',
  category: 'CSS',
  symbol: '🌈',
  desc: 'Generate linear, radial, and conic CSS gradients with multiple color stops and presets.',
  actions: ['Generate CSS'],
  example: JSON.stringify(GRADIENT_PRESETS[0], null, 2),
  options: [
    {
      id: 'outputFormat',
      label: 'Output CSS Property',
      type: 'select',
      choices: ['background-image', 'background', 'full-rule'],
      default: 'background-image',
    },
  ],
  run: (input, action = 'Generate CSS', options = {}) => {
    let config = GRADIENT_PRESETS[0];
    if (input && input.trim()) {
      try {
        config = JSON.parse(input);
      } catch {
        throw new Error('Input must be a valid JSON gradient configuration.');
      }
    }

    const cssVal = buildGradientCss(config);
    const fmt = options.outputFormat || 'background-image';

    if (fmt === 'background') {
      return `background: ${cssVal};`;
    }
    if (fmt === 'full-rule') {
      return `.devforge-gradient {\n  background-image: ${cssVal};\n  background-repeat: no-repeat;\n}`;
    }
    return `background-image: ${cssVal};`;
  },
};
