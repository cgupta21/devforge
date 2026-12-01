/**
 * CSS Box Shadow Generator Tool
 * Interactive multiple shadow layers with horizontal/vertical offsets, blur, spread,
 * colors, inset shadows, and CSS export.
 */

export const SHADOW_PRESETS = [
  {
    name: 'Industrial Soft Elevation',
    layers: [
      {
        x: 0,
        y: 4,
        blur: 12,
        spread: 0,
        color: 'rgba(0, 0, 0, 0.35)',
        inset: false,
      },
      {
        x: 0,
        y: 1,
        blur: 3,
        spread: 0,
        color: 'rgba(0, 0, 0, 0.25)',
        inset: false,
      },
    ],
  },
  {
    name: 'DevForge Crimson Glow',
    layers: [
      {
        x: 0,
        y: 0,
        blur: 20,
        spread: 2,
        color: 'rgba(209, 47, 47, 0.4)',
        inset: false,
      },
      {
        x: 0,
        y: 4,
        blur: 8,
        spread: 0,
        color: 'rgba(0, 0, 0, 0.6)',
        inset: false,
      },
    ],
  },
  {
    name: 'Emerald Matrix Glow',
    layers: [
      {
        x: 0,
        y: 0,
        blur: 16,
        spread: 1,
        color: 'rgba(74, 222, 128, 0.35)',
        inset: false,
      },
      {
        x: 0,
        y: 8,
        blur: 24,
        spread: 0,
        color: 'rgba(6, 17, 12, 0.8)',
        inset: false,
      },
    ],
  },
  {
    name: 'Deep Inset Bevel',
    layers: [
      {
        x: 2,
        y: 2,
        blur: 6,
        spread: 0,
        color: 'rgba(0, 0, 0, 0.8)',
        inset: true,
      },
      {
        x: -1,
        y: -1,
        blur: 3,
        spread: 0,
        color: 'rgba(255, 255, 255, 0.1)',
        inset: true,
      },
    ],
  },
];

/**
 * Serializes shadow layers into a valid CSS box-shadow property value.
 * @param {Array<Object>} layers
 * @returns {string}
 */
export function buildBoxShadowCss(layers) {
  if (!Array.isArray(layers) || layers.length === 0) {
    return 'none';
  }

  return layers
    .map((l) => {
      const inset = l.inset ? 'inset ' : '';
      const x = `${l.x || 0}px`;
      const y = `${l.y || 0}px`;
      const blur = `${l.blur !== undefined ? l.blur : 8}px`;
      const spread = `${l.spread !== undefined ? l.spread : 0}px`;
      const color = l.color || 'rgba(0, 0, 0, 0.5)';
      return `${inset}${x} ${y} ${blur} ${spread} ${color}`.trim();
    })
    .join(',\n  ');
}

export function formatBoxShadowCss(shadow, format) {
  if (!format || format === 'Single-line property') {
    return `box-shadow: ${shadow.replace(/\n\s*/g, ' ')};`;
  }
  if (format === 'Multi-line property') {
    return `box-shadow:\n  ${shadow};`;
  }
  return `.devforge-shadow {\n  box-shadow:\n    ${shadow};\n}`;
}

export const cssBoxShadowTool = {
  id: 'box-shadow',
  name: 'CSS Box Shadow Generator',
  category: 'CSS',
  symbol: '🔳',
  desc: 'Construct multi-layered CSS box shadows with live element preview and inset layer control.',
  actions: ['Generate CSS'],
  example: JSON.stringify(SHADOW_PRESETS[0], null, 2),
  options: [
    {
      id: 'outputFormat',
      label: 'CSS Output Style',
      type: 'select',
      choices: [
        'Single-line property',
        'Multi-line property',
        'Full selector rule',
      ],
      default: 'Single-line property',
    },
  ],
  run: (input, action = 'Generate CSS', options = {}) => {
    let layers = SHADOW_PRESETS[0].layers;
    if (input && input.trim()) {
      try {
        const parsed = JSON.parse(input);
        layers = Array.isArray(parsed) ? parsed : parsed.layers || [parsed];
      } catch {
        throw new Error(
          'Input must be a valid JSON array or object of shadow layers.',
        );
      }
    }

    return formatBoxShadowCss(buildBoxShadowCss(layers), options.outputFormat);
  },
};
