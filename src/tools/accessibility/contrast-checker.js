/**
 * Accessibility Contrast Checker Tool
 * Calculates WCAG 2.1 relative luminance and contrast ratio between foreground
 * and background colors, evaluating AA and AAA compliance for normal and large text,
 * plus alpha compositing against an explicit opaque background.
 */

import { parseColor, formatColorOutputs } from '../color/color-converter.js';

/**
 * Computes linear relative luminance of an sRGB color component per WCAG 2.1 specification.
 * @param {number} c8 - Component in range [0, 255]
 * @returns {number}
 */
export function sRGBtoLinear(c8) {
  const c = c8 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/**
 * Computes relative luminance (L) of an RGB color per WCAG 2.1.
 * L = 0.2126 * R + 0.7152 * G + 0.0722 * B
 * @param {{ r: number, g: number, b: number }} rgb
 * @returns {number}
 */
export function getRelativeLuminance({ r, g, b }) {
  const R = sRGBtoLinear(r);
  const G = sRGBtoLinear(g);
  const B = sRGBtoLinear(b);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/**
 * Composites a semi-transparent foreground over an opaque background.
 * @param {{ r: number, g: number, b: number, a: number }} fg
 * @param {{ r: number, g: number, b: number }} bg
 * @returns {{ r: number, g: number, b: number }}
 */
export function compositeOver(fg, bg) {
  const a = fg.a !== undefined ? fg.a : 1;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
  };
}

/**
 * Calculates WCAG 2.1 contrast ratio between two colors: (L1 + 0.05) / (L2 + 0.05).
 * @param {string} fgInput - Foreground color
 * @param {string} bgInput - Background color
 * @returns {Object}
 */
export function calculateContrast(fgInput, bgInput) {
  const fgParsed = parseColor(fgInput);
  const bgParsed = parseColor(bgInput);

  // If background has alpha, composite it over pure white (#ffffff) for calculation baseline
  const opaqueBg =
    bgParsed.a < 1
      ? compositeOver(bgParsed, { r: 255, g: 255, b: 255 })
      : bgParsed;
  // Composite foreground over the opaque background
  const finalFg = fgParsed.a < 1 ? compositeOver(fgParsed, opaqueBg) : fgParsed;

  const lumFg = getRelativeLuminance(finalFg);
  const lumBg = getRelativeLuminance(opaqueBg);

  const L1 = Math.max(lumFg, lumBg);
  const L2 = Math.min(lumFg, lumBg);

  const ratio = (L1 + 0.05) / (L2 + 0.05);
  const roundedRatio = Math.round(ratio * 100) / 100;

  // WCAG Criteria:
  // Level AA: Normal text >= 4.5:1, Large text (>= 18pt or 14pt bold) >= 3.0:1
  // Level AAA: Normal text >= 7.0:1, Large text >= 4.5:1
  // Non-text contrast (UI components & graphics): >= 3.0:1
  return {
    ratio: roundedRatio,
    ratioString: `${roundedRatio}:1`,
    luminance: {
      foreground: Math.round(lumFg * 1000) / 1000,
      background: Math.round(lumBg * 1000) / 1000,
    },
    wcagAA: {
      normalText: ratio >= 4.5,
      largeText: ratio >= 3.0,
      uiComponents: ratio >= 3.0,
    },
    wcagAAA: {
      normalText: ratio >= 7.0,
      largeText: ratio >= 4.5,
    },
    colors: {
      foreground: formatColorOutputs({ ...finalFg, a: 1 }).hex,
      background: formatColorOutputs({ ...opaqueBg, a: 1 }).hex,
    },
  };
}

export const contrastCheckerTool = {
  id: 'contrast-checker',
  name: 'Accessibility Contrast Checker',
  category: 'Accessibility',
  symbol: '👁♿',
  desc: 'Calculate WCAG 2.1 relative luminance and contrast ratios with AA/AAA compliance ratings and alpha compositing.',
  actions: ['Check Contrast'],
  example: JSON.stringify(
    {
      foreground: '#4ADE80',
      background: '#171717',
    },
    null,
    2,
  ),
  options: [
    {
      id: 'outputFormat',
      label: 'Report Format',
      type: 'select',
      choices: ['Detailed JSON Summary', 'Markdown Badge Report'],
      default: 'Detailed JSON Summary',
    },
  ],
  run: (input, action = 'Check Contrast', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Color input cannot be empty.');
    }

    let fg = '#4ADE80';
    let bg = '#171717';

    if (input && input.trim()) {
      try {
        const parsed = JSON.parse(input);
        if (parsed.foreground) fg = parsed.foreground;
        if (parsed.background) bg = parsed.background;
      } catch {
        const parts = input
          .split(/[,;\n]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (parts.length >= 2) {
          fg = parts[0];
          bg = parts[1];
        } else {
          throw new Error(
            'Input must be a JSON object with "foreground" and "background" keys, or two comma-separated colors.',
          );
        }
      }
    }

    const res = calculateContrast(fg, bg);
    const fmt = options.outputFormat || 'Detailed JSON Summary';

    if (fmt === 'Markdown Badge Report') {
      const p = (v) => (v ? '✅ PASS' : '❌ FAIL');
      return `# WCAG 2.1 Contrast Report
- **Contrast Ratio**: ${res.ratioString}
- **Foreground Color**: \`${res.colors.foreground}\` (Luminance: ${res.luminance.foreground})
- **Background Color**: \`${res.colors.background}\` (Luminance: ${res.luminance.background})

### Compliance
- **WCAG Level AA Normal Text (≥ 4.5:1)**: ${p(res.wcagAA.normalText)}
- **WCAG Level AA Large Text (≥ 3.0:1)**: ${p(res.wcagAA.largeText)}
- **WCAG Level AA UI Components & Graphics (≥ 3.0:1)**: ${p(res.wcagAA.uiComponents)}
- **WCAG Level AAA Normal Text (≥ 7.0:1)**: ${p(res.wcagAAA.normalText)}
- **WCAG Level AAA Large Text (≥ 4.5:1)**: ${p(res.wcagAAA.largeText)}

> *Note: Color contrast is an essential requirement of WCAG 2.1, but full accessibility compliance also encompasses semantic structure, keyboard navigation, and screen reader announcements.*`;
    }

    return JSON.stringify(
      {
        ...res,
        disclaimer:
          'WCAG 2.1 contrast ratio verification is calculated per relative luminance formula (L1 + 0.05) / (L2 + 0.05). Full accessibility compliance requires additional structural and keyboard audits.',
      },
      null,
      2,
    );
  },
};
