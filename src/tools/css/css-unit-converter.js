/**
 * CSS Unit Converter Tool
 * Accurately converts between CSS length units (px, rem, em, vw, vh, vmin, vmax, pt, pc, in, cm, mm)
 * with configurable root/parent font sizes, viewport dimensions, and documented rounding.
 */

export const CSS_ABSOLUTE_UNITS = {
  in: 96, // 1in = 96px
  cm: 96 / 2.54, // 1cm = 96/2.54 px
  mm: 96 / 25.4, // 1mm = 96/25.4 px
  pt: 96 / 72, // 1pt = 4/3 px
  pc: 96 / 6, // 1pc = 16px
  px: 1,
};

/**
 * Converts a CSS length to pixels based on contextual parameters.
 * @param {number} value
 * @param {string} unit
 * @param {Object} context
 * @param {number} context.rootFontSize - e.g. 16px
 * @param {number} context.parentFontSize - e.g. 16px
 * @param {number} context.viewportWidth - e.g. 1920px
 * @param {number} context.viewportHeight - e.g. 1080px
 * @returns {number} Value in pixels
 */
export function convertToPx(value, unit, context = {}) {
  const root = context.rootFontSize || 16;
  const parent = context.parentFontSize || 16;
  const vw = context.viewportWidth || 1920;
  const vh = context.viewportHeight || 1080;

  const u = unit.toLowerCase();

  if (CSS_ABSOLUTE_UNITS[u] !== undefined) {
    return value * CSS_ABSOLUTE_UNITS[u];
  }

  switch (u) {
    case 'rem':
      return value * root;
    case 'em':
      return value * parent;
    case 'vw':
      return (value / 100) * vw;
    case 'vh':
      return (value / 100) * vh;
    case 'vmin':
      return (value / 100) * Math.min(vw, vh);
    case 'vmax':
      return (value / 100) * Math.max(vw, vh);
    default:
      throw new Error(
        `Unsupported CSS unit: "${unit}". Note: percentage (%) units depend on specific CSS layout context.`,
      );
  }
}

/**
 * Converts a pixel value into all supported CSS units.
 */
export function convertPxToAll(pxValue, context = {}) {
  const root = context.rootFontSize || 16;
  const parent = context.parentFontSize || 16;
  const vw = context.viewportWidth || 1920;
  const vh = context.viewportHeight || 1080;

  const r = (n) => Math.round(n * 10000) / 10000;

  return {
    px: `${r(pxValue)}px`,
    rem: `${r(pxValue / root)}rem`,
    em: `${r(pxValue / parent)}em`,
    vw: `${r((pxValue / vw) * 100)}vw`,
    vh: `${r((pxValue / vh) * 100)}vh`,
    vmin: `${r((pxValue / Math.min(vw, vh)) * 100)}vmin`,
    vmax: `${r((pxValue / Math.max(vw, vh)) * 100)}vmax`,
    pt: `${r(pxValue / CSS_ABSOLUTE_UNITS.pt)}pt`,
    pc: `${r(pxValue / CSS_ABSOLUTE_UNITS.pc)}pc`,
    in: `${r(pxValue / CSS_ABSOLUTE_UNITS.in)}in`,
    cm: `${r(pxValue / CSS_ABSOLUTE_UNITS.cm)}cm`,
    mm: `${r(pxValue / CSS_ABSOLUTE_UNITS.mm)}mm`,
    context: {
      rootFontSize: `${root}px`,
      parentFontSize: `${parent}px`,
      viewport: `${vw}x${vh}px`,
    },
  };
}

export const cssUnitConverterTool = {
  id: 'css-unit-converter',
  name: 'CSS Unit Converter',
  category: 'CSS',
  symbol: '📏',
  desc: 'Accurately convert between px, rem, em, vw, vh, vmin, vmax, pt, and physical CSS units with configurable viewport and base font sizes.',
  actions: ['Convert Units'],
  example: JSON.stringify(
    {
      value: 24,
      unit: 'px',
      rootFontSize: 16,
      parentFontSize: 16,
      viewportWidth: 1920,
      viewportHeight: 1080,
    },
    null,
    2,
  ),
  options: [
    {
      id: 'targetUnit',
      label: 'Target Unit',
      type: 'select',
      choices: ['All Units (JSON)', 'rem', 'em', 'px', 'vw', 'vh'],
      default: 'All Units (JSON)',
    },
  ],
  run: (input, action = 'Convert Units', options = {}) => {
    let val = 16;
    let unit = 'px';
    let context = {
      rootFontSize: 16,
      parentFontSize: 16,
      viewportWidth: 1920,
      viewportHeight: 1080,
    };

    if (input && input.trim()) {
      if (input.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(input);
          if (parsed.value !== undefined) val = Number(parsed.value);
          if (parsed.unit) unit = parsed.unit;
          if (parsed.rootFontSize)
            context.rootFontSize = Number(parsed.rootFontSize);
          if (parsed.parentFontSize)
            context.parentFontSize = Number(parsed.parentFontSize);
          if (parsed.viewportWidth)
            context.viewportWidth = Number(parsed.viewportWidth);
          if (parsed.viewportHeight)
            context.viewportHeight = Number(parsed.viewportHeight);
        } catch {
          // ignore
        }
      } else {
        const match = input.trim().match(/^([\d.-]+)\s*([a-zA-Z%]+)?$/);
        if (match) {
          val = parseFloat(match[1]);
          if (match[2]) unit = match[2];
        } else {
          throw new Error(
            'Input must be a valid number with unit (e.g., "24px" or "1.5rem") or a JSON configuration.',
          );
        }
      }
    }

    const px = convertToPx(val, unit, context);
    const all = convertPxToAll(px, context);
    const target = options.targetUnit || 'All Units (JSON)';

    if (target === 'rem') return all.rem;
    if (target === 'em') return all.em;
    if (target === 'px') return all.px;
    if (target === 'vw') return all.vw;
    if (target === 'vh') return all.vh;

    return JSON.stringify(
      {
        input: `${val}${unit}`,
        equivalentPixels: all.px,
        conversions: {
          rem: all.rem,
          em: all.em,
          vw: all.vw,
          vh: all.vh,
          vmin: all.vmin,
          vmax: all.vmax,
          pt: all.pt,
          pc: all.pc,
          in: all.in,
          cm: all.cm,
          mm: all.mm,
        },
        context: all.context,
        note: 'Calculations rounded to 4 decimal places. Percentage (%) units require CSS layout context (e.g. containing block width) and cannot be converted without box metrics.',
      },
      null,
      2,
    );
  },
};
