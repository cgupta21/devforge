/**
 * Cubic Bézier Editor Tool
 * Interactive cubic-bezier curve editor with SVG curve rendering, control points,
 * standard easing presets, animation comparison, and CSS-compatible x coordinate validation.
 */

export const EASING_PRESETS = [
  { name: 'Linear', p1x: 0, p1y: 0, p2x: 1, p2y: 1 },
  { name: 'Ease', p1x: 0.25, p1y: 0.1, p2x: 0.25, p2y: 1 },
  { name: 'Ease-In', p1x: 0.42, p1y: 0, p2x: 1, p2y: 1 },
  { name: 'Ease-Out', p1x: 0, p1y: 0, p2x: 0.58, p2y: 1 },
  { name: 'Ease-In-Out', p1x: 0.42, p1y: 0, p2x: 0.58, p2y: 1 },
  { name: 'Ease-In-Back', p1x: 0.6, p1y: -0.28, p2x: 0.735, p2y: 0.045 },
  { name: 'Ease-Out-Back', p1x: 0.175, p1y: 0.885, p2x: 0.32, p2y: 1.275 },
  { name: 'Ease-In-Out-Back', p1x: 0.68, p1y: -0.55, p2x: 0.265, p2y: 1.55 },
];

/**
 * Validates and formats a cubic-bezier function string.
 * CSS specification strictly mandates 0 <= x1, x2 <= 1 (time dimension).
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @returns {string}
 */
export function formatCubicBezier(x1, y1, x2, y2) {
  if (x1 < 0 || x1 > 1) {
    throw new Error(`CSS cubic-bezier x1 must be between 0 and 1. Got: ${x1}`);
  }
  if (x2 < 0 || x2 > 1) {
    throw new Error(`CSS cubic-bezier x2 must be between 0 and 1. Got: ${x2}`);
  }

  const r = (n) => Math.round(n * 1000) / 1000;
  return `cubic-bezier(${r(x1)}, ${r(y1)}, ${r(x2)}, ${r(y2)})`;
}

/**
 * Generates an SVG path data string for a 200x200 graph viewport.
 */
export function generateBezierSvgPath(
  x1,
  y1,
  x2,
  y2,
  width = 200,
  height = 200,
) {
  // SVG coordinates: (0, height) is (0,0) in math, (width, 0) is (1,1)
  const sx = 0;
  const sy = height;
  const ex = width;
  const ey = 0;

  const cx1 = x1 * width;
  const cy1 = height - y1 * height;
  const cx2 = x2 * width;
  const cy2 = height - y2 * height;

  return `M ${sx} ${sy} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${ex} ${ey}`;
}

export const cubicBezierTool = {
  id: 'cubic-bezier',
  name: 'Cubic Bézier Editor',
  category: 'CSS',
  symbol: '📈',
  desc: 'Interactive cubic Bézier curve visualizer with standard easing presets and transition timing generator.',
  actions: ['Generate Easing'],
  example: JSON.stringify(
    {
      p1x: 0.25,
      p1y: 0.1,
      p2x: 0.25,
      p2y: 1,
      duration: '0.4s',
    },
    null,
    2,
  ),
  options: [
    {
      id: 'property',
      label: 'Generated Property',
      type: 'select',
      choices: [
        'transition-timing-function',
        'animation-timing-function',
        'Full transition property',
      ],
      default: 'transition-timing-function',
    },
  ],
  run: (input, action = 'Generate Easing', options = {}) => {
    let p1x = 0.25,
      p1y = 0.1,
      p2x = 0.25,
      p2y = 1,
      duration = '0.35s';

    if (input && input.trim()) {
      try {
        const parsed = JSON.parse(input);
        if (parsed.p1x !== undefined) p1x = Number(parsed.p1x);
        if (parsed.p1y !== undefined) p1y = Number(parsed.p1y);
        if (parsed.p2x !== undefined) p2x = Number(parsed.p2x);
        if (parsed.p2y !== undefined) p2y = Number(parsed.p2y);
        if (parsed.duration) duration = parsed.duration;
      } catch {
        // Try parsing "cubic-bezier(x1, y1, x2, y2)"
        const match = input.match(
          /cubic-bezier\s*\(\s*([\d.-]+)\s*,\s*([\d.-]+)\s*,\s*([\d.-]+)\s*,\s*([\d.-]+)\s*\)/,
        );
        if (match) {
          p1x = parseFloat(match[1]);
          p1y = parseFloat(match[2]);
          p2x = parseFloat(match[3]);
          p2y = parseFloat(match[4]);
        } else {
          throw new Error(
            'Input must be a valid JSON coordinate object or cubic-bezier() string.',
          );
        }
      }
    }

    const bezierStr = formatCubicBezier(p1x, p1y, p2x, p2y);
    const prop = options.property || 'transition-timing-function';

    if (prop === 'animation-timing-function') {
      return `animation-timing-function: ${bezierStr};`;
    }
    if (prop === 'Full transition property') {
      return `transition: all ${duration} ${bezierStr};`;
    }
    return `transition-timing-function: ${bezierStr};`;
  },
};
