/**
 * Border Radius Generator Tool
 * Generates 8-value elliptical and 4-corner border-radius declarations
 * with linked or independent corner control, pixel or percentage units.
 */

/**
 * Builds standard CSS border-radius string.
 * @param {Object} config
 * @returns {string}
 */
export function buildBorderRadiusCss(config) {
  const unit = config.unit === '%' ? '%' : 'px';

  // Check if elliptical radii are provided
  if (config.elliptical) {
    const hTL = config.hTL !== undefined ? config.hTL : 12;
    const hTR = config.hTR !== undefined ? config.hTR : 12;
    const hBR = config.hBR !== undefined ? config.hBR : 12;
    const hBL = config.hBL !== undefined ? config.hBL : 12;

    const vTL = config.vTL !== undefined ? config.vTL : 24;
    const vTR = config.vTR !== undefined ? config.vTR : 24;
    const vBR = config.vBR !== undefined ? config.vBR : 24;
    const vBL = config.vBL !== undefined ? config.vBL : 24;

    return `${hTL}${unit} ${hTR}${unit} ${hBR}${unit} ${hBL}${unit} / ${vTL}${unit} ${vTR}${unit} ${vBR}${unit} ${vBL}${unit}`;
  }

  const tl = config.tl !== undefined ? config.tl : 8;
  const tr = config.tr !== undefined ? config.tr : 8;
  const br = config.br !== undefined ? config.br : 8;
  const bl = config.bl !== undefined ? config.bl : 8;

  // Optimize shorthand
  if (tl === tr && tr === br && br === bl) {
    return `${tl}${unit}`;
  }
  if (tl === br && tr === bl) {
    return `${tl}${unit} ${tr}${unit}`;
  }
  if (tr === bl) {
    return `${tl}${unit} ${tr}${unit} ${br}${unit}`;
  }
  return `${tl}${unit} ${tr}${unit} ${br}${unit} ${bl}${unit}`;
}

export const borderRadiusTool = {
  id: 'border-radius',
  name: 'Border Radius Generator',
  category: 'CSS',
  symbol: '🔘',
  desc: 'Generate uniform, 4-corner, and 8-value elliptical CSS border-radius shorthands.',
  actions: ['Generate CSS'],
  example: JSON.stringify(
    {
      tl: 16,
      tr: 8,
      br: 24,
      bl: 4,
      unit: 'px',
    },
    null,
    2,
  ),
  options: [
    {
      id: 'outputRule',
      label: 'Output Format',
      type: 'select',
      choices: ['Property only', 'Full CSS class'],
      default: 'Property only',
    },
  ],
  run: (input, action = 'Generate CSS', options = {}) => {
    let config = { tl: 16, tr: 8, br: 24, bl: 4, unit: 'px' };
    if (input && input.trim()) {
      try {
        config = JSON.parse(input);
      } catch {
        throw new Error(
          'Input must be a valid JSON border-radius configuration.',
        );
      }
    }

    const radiusVal = buildBorderRadiusCss(config);
    if (options.outputRule === 'Full CSS class') {
      return `.devforge-radius {\n  border-radius: ${radiusVal};\n}`;
    }
    return `border-radius: ${radiusVal};`;
  },
};
