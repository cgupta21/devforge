/**
 * Color Palette Generator Tool
 * Generates harmonic color schemes (Monochromatic, Analogous, Complementary,
 * Split-Complementary, Triadic, Tetradic) from a base color with locking, regeneration,
 * and multi-format export (HEX, RGB, CSS custom properties, JSON).
 */

import {
  parseColor,
  rgbToHsl,
  hslToRgb,
  formatColorOutputs,
} from './color-converter.js';

export const HARMONY_MODES = [
  'monochromatic',
  'analogous',
  'complementary',
  'split-complementary',
  'triadic',
  'tetradic',
];

/**
 * Calculates harmonic color stops based on color wheel geometry.
 * @param {string} baseColorHex
 * @param {string} mode
 * @returns {Array<Object>}
 */
export function generatePalette(baseColorHex, mode = 'complementary') {
  const { r, g, b } = parseColor(baseColorHex);
  const { h, s, l } = rgbToHsl(r, g, b);
  const sNorm = s / 100;
  const lNorm = l / 100;

  const hues = [];

  switch (mode.toLowerCase()) {
    case 'monochromatic':
      // Same hue, vary lightness & saturation
      return [
        formatColorOutputs({
          ...hslToRgb(
            h,
            Math.max(0.2, sNorm * 0.6),
            Math.max(0.15, lNorm * 0.4),
          ),
          a: 1,
        }),
        formatColorOutputs({
          ...hslToRgb(h, sNorm, Math.max(0.25, lNorm * 0.7)),
          a: 1,
        }),
        formatColorOutputs({ ...hslToRgb(h, sNorm, lNorm), a: 1 }),
        formatColorOutputs({
          ...hslToRgb(h, sNorm, Math.min(0.85, lNorm * 1.3)),
          a: 1,
        }),
        formatColorOutputs({
          ...hslToRgb(
            h,
            Math.max(0.1, sNorm * 0.5),
            Math.min(0.95, lNorm * 1.6),
          ),
          a: 1,
        }),
      ];

    case 'analogous':
      // Adjacent 30-degree slices
      hues.push(
        (h - 60 + 360) % 360,
        (h - 30 + 360) % 360,
        h,
        (h + 30) % 360,
        (h + 60) % 360,
      );
      break;

    case 'complementary':
      // Base + Direct Opposite + Lighter/Darker variants
      hues.push(h, (h + 180) % 360);
      return [
        formatColorOutputs({
          ...hslToRgb(h, sNorm, Math.max(0.2, lNorm * 0.6)),
          a: 1,
        }),
        formatColorOutputs({ ...hslToRgb(h, sNorm, lNorm), a: 1 }),
        formatColorOutputs({
          ...hslToRgb(h, sNorm, Math.min(0.85, lNorm * 1.3)),
          a: 1,
        }),
        formatColorOutputs({
          ...hslToRgb((h + 180) % 360, sNorm, lNorm),
          a: 1,
        }),
        formatColorOutputs({
          ...hslToRgb((h + 180) % 360, sNorm, Math.min(0.85, lNorm * 1.3)),
          a: 1,
        }),
      ];

    case 'split-complementary':
      // Base + 150 & 210 degrees
      hues.push(h, (h + 150) % 360, (h + 210) % 360);
      break;

    case 'triadic':
      // Equilateral 120-degree triangle
      hues.push(h, (h + 120) % 360, (h + 240) % 360);
      break;

    case 'tetradic':
      // 90-degree rectangle
      hues.push(h, (h + 90) % 360, (h + 180) % 360, (h + 270) % 360);
      break;

    default:
      hues.push(h, (h + 180) % 360);
  }

  return hues.map((hue) => {
    const rgb = hslToRgb(hue, sNorm, lNorm);
    return formatColorOutputs({ ...rgb, a: 1 });
  });
}

export function formatPalette(palette, baseColor, harmony, format) {
  if (format === 'JSON Hex Array') {
    return JSON.stringify(
      palette.map((color) => color.hex),
      null,
      2,
    );
  }
  if (format === 'RGB List') {
    return palette.map((color) => color.rgb).join('\n');
  }
  const cssVars = palette
    .map(
      (color, i) =>
        `  --color-${harmony}-${i + 1}: ${color.hex}; /* ${color.hsl} */`,
    )
    .join('\n');
  return `:root {\n  /* Base: ${baseColor} | Harmony: ${harmony} */\n${cssVars}\n}`;
}

export const colorPaletteTool = {
  id: 'color-palette',
  name: 'Color Palette Generator',
  category: 'Design',
  symbol: '🎨🌈',
  desc: 'Generate harmonic color palettes (monochromatic, analogous, triadic, tetradic) from a base color with CSS variables export.',
  actions: ['Generate Palette'],
  example: JSON.stringify(
    {
      baseColor: '#174A35',
      harmony: 'complementary',
    },
    null,
    2,
  ),
  options: [
    {
      id: 'harmony',
      label: 'Harmony Rule',
      type: 'select',
      choices: [
        'complementary',
        'analogous',
        'monochromatic',
        'triadic',
        'tetradic',
        'split-complementary',
      ],
      default: 'complementary',
    },
    {
      id: 'exportFormat',
      label: 'Export Format',
      type: 'select',
      choices: ['CSS Custom Properties', 'JSON Hex Array', 'RGB List'],
      default: 'CSS Custom Properties',
    },
  ],
  run: (input, action = 'Generate Palette', options = {}) => {
    let baseColor = '#174A35';
    let harmony = options.harmony || 'complementary';

    if (input && input.trim()) {
      if (input.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(input);
          if (parsed.baseColor) baseColor = parsed.baseColor;
          if (parsed.harmony) harmony = parsed.harmony;
        } catch {
          // ignore
        }
      } else {
        baseColor = input.trim();
      }
    }

    return formatPalette(
      generatePalette(baseColor, harmony),
      baseColor,
      harmony,
      options.exportFormat,
    );
  },
};
