/**
 * Color Converter Tool
 * Comprehensive, mathematically accurate conversions between HEX, HEX with Alpha,
 * RGB, RGBA, HSL, and HSLA formats with documented rounding behavior and input validation.
 */

/**
 * Parses any supported color string into normalized RGBA components.
 * Red, Green, Blue in [0, 255], Alpha in [0, 1].
 * @param {string} input
 * @returns {{ r: number, g: number, b: number, a: number }}
 */
export function parseColor(input) {
  if (!input || typeof input !== 'string') {
    throw new Error('Color input cannot be empty.');
  }

  const str = input.trim().toLowerCase();

  // 1. HEX (#RGB, #RGBA, #RRGGBB, #RRGGBBAA)
  if (str.startsWith('#')) {
    const hex = str.slice(1);
    if (!/^[0-9a-f]{3,8}$/i.test(hex)) {
      throw new Error(`Invalid hexadecimal color format: "${input}"`);
    }
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
        a: 1,
      };
    }
    if (hex.length === 4) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
        a: Math.round((parseInt(hex[3] + hex[3], 16) / 255) * 1000) / 1000,
      };
    }
    if (hex.length === 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: 1,
      };
    }
    if (hex.length === 8) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: Math.round((parseInt(hex.slice(6, 8), 16) / 255) * 1000) / 1000,
      };
    }
    throw new Error(`HEX color must be 3, 4, 6, or 8 characters: "${input}"`);
  }

  // 2. RGB / RGBA: rgb(r, g, b) or rgba(r, g, b, a) or space-separated rgb(r g b / a)
  const rgbMatch = str.match(
    /^rgba?\s*\(\s*([\d.]+%?)\s*[,/ ]\s*([\d.]+%?)\s*[,/ ]\s*([\d.]+%?)(?:\s*[,/ ]\s*([\d.]+%?))?\s*\)$/,
  );
  if (rgbMatch) {
    const parseComponent = (v, max) => {
      if (v.endsWith('%')) return (parseFloat(v) / 100) * max;
      return parseFloat(v);
    };

    const r = Math.round(parseComponent(rgbMatch[1], 255));
    const g = Math.round(parseComponent(rgbMatch[2], 255));
    const b = Math.round(parseComponent(rgbMatch[3], 255));
    let a = 1;

    if (rgbMatch[4] !== undefined) {
      a = rgbMatch[4].endsWith('%')
        ? parseFloat(rgbMatch[4]) / 100
        : parseFloat(rgbMatch[4]);
    }

    if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) {
      throw new Error(`RGB components must be between 0 and 255.`);
    }
    if (a < 0 || a > 1) {
      throw new Error(`Alpha component must be between 0 and 1.`);
    }
    return { r, g, b, a: Math.round(a * 1000) / 1000 };
  }

  // 3. HSL / HSLA: hsl(h, s%, l%) or hsla(h, s%, l%, a)
  const hslMatch = str.match(
    /^hsla?\s*\(\s*([\d.]+(?:deg|rad|turn)?)\s*[,/ ]\s*([\d.]+)%\s*[,/ ]\s*([\d.]+)%(?:\s*[,/ ]\s*([\d.]+%?))?\s*\)$/,
  );
  if (hslMatch) {
    let hStr = hslMatch[1];
    let h = 0;
    if (hStr.endsWith('deg')) h = parseFloat(hStr);
    else if (hStr.endsWith('rad')) h = (parseFloat(hStr) * 180) / Math.PI;
    else if (hStr.endsWith('turn')) h = parseFloat(hStr) * 360;
    else h = parseFloat(hStr);

    h = ((h % 360) + 360) % 360;
    const s = Math.max(0, Math.min(100, parseFloat(hslMatch[2]))) / 100;
    const l = Math.max(0, Math.min(100, parseFloat(hslMatch[3]))) / 100;

    let a = 1;
    if (hslMatch[4] !== undefined) {
      a = hslMatch[4].endsWith('%')
        ? parseFloat(hslMatch[4]) / 100
        : parseFloat(hslMatch[4]);
    }

    if (a < 0 || a > 1) {
      throw new Error(`Alpha component must be between 0 and 1.`);
    }

    const { r, g, b } = hslToRgb(h, s, l);
    return { r, g, b, a: Math.round(a * 1000) / 1000 };
  }

  throw new Error(
    `Unsupported color format. Please enter HEX (#174A35), RGB rgb(23, 74, 53), or HSL hsl(155, 53%, 19%).`,
  );
}

/**
 * Converts HSL values to RGB [0-255].
 */
export function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0,
    g1 = 0,
    b1 = 0;

  if (hp >= 0 && hp < 1) [r1, g1, b1] = [c, x, 0];
  else if (hp >= 1 && hp < 2) [r1, g1, b1] = [x, c, 0];
  else if (hp >= 2 && hp < 3) [r1, g1, b1] = [0, c, x];
  else if (hp >= 3 && hp < 4) [r1, g1, b1] = [0, x, c];
  else if (hp >= 4 && hp < 5) [r1, g1, b1] = [x, 0, c];
  else if (hp >= 5 && hp < 6) [r1, g1, b1] = [c, 0, x];

  const m = l - c / 2;
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

/**
 * Converts RGB [0-255] to HSL (h in [0, 360), s and l in [0, 1]).
 */
export function rgbToHsl(r, g, b) {
  const rf = r / 255;
  const gf = g / 255;
  const bf = b / 255;

  const max = Math.max(rf, gf, bf);
  const min = Math.min(rf, gf, bf);
  const delta = max - min;

  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === rf) {
      h = ((gf - bf) / delta + (gf < bf ? 6 : 0)) * 60;
    } else if (max === gf) {
      h = ((bf - rf) / delta + 2) * 60;
    } else {
      h = ((rf - gf) / delta + 4) * 60;
    }
  }

  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

/**
 * Formats RGBA components into all standard CSS color strings.
 */
export function formatColorOutputs({ r, g, b, a }) {
  const padHex = (n) => n.toString(16).padStart(2, '0').toLowerCase();
  const hex = `#${padHex(r)}${padHex(g)}${padHex(b)}`;
  const alphaHex = padHex(Math.round(a * 255));
  const hexWithAlpha = `${hex}${alphaHex}`;

  const rgb = `rgb(${r}, ${g}, ${b})`;
  const rgba = `rgba(${r}, ${g}, ${b}, ${a})`;

  const { h, s, l } = rgbToHsl(r, g, b);
  const hsl = `hsl(${h}, ${s}%, ${l}%)`;
  const hsla = `hsla(${h}, ${s}%, ${l}%, ${a})`;

  return {
    hex,
    hexWithAlpha,
    rgb,
    rgba,
    hsl,
    hsla,
    r,
    g,
    b,
    a,
    h,
    s,
    l,
  };
}

export const colorConverterTool = {
  id: 'color-converter',
  name: 'Color Converter',
  category: 'Design',
  symbol: '🎨',
  desc: 'Convert accurately between HEX, HEX with Alpha, RGB, RGBA, HSL, and HSLA with rounding documentation.',
  actions: ['Convert'],
  example: '#174A35',
  options: [
    {
      id: 'format',
      label: 'Default Output Format',
      type: 'select',
      choices: ['All Formats (JSON)', 'HEX', 'RGBA', 'HSLA'],
      default: 'All Formats (JSON)',
    },
  ],
  run: (input, action = 'Convert', options = {}) => {
    const parsed = parseColor(input);
    const formatted = formatColorOutputs(parsed);

    const fmt = options.format || 'All Formats (JSON)';
    if (fmt === 'HEX')
      return formatted.a < 1 ? formatted.hexWithAlpha : formatted.hex;
    if (fmt === 'RGBA') return formatted.rgba;
    if (fmt === 'HSLA') return formatted.hsla;

    return JSON.stringify(
      {
        HEX: formatted.hex,
        HEXA: formatted.hexWithAlpha,
        RGB: formatted.rgb,
        RGBA: formatted.rgba,
        HSL: formatted.hsl,
        HSLA: formatted.hsla,
        channels: {
          red: formatted.r,
          green: formatted.g,
          blue: formatted.b,
          alpha: formatted.a,
        },
        hsl: {
          hue: `${formatted.h}°`,
          saturation: `${formatted.s}%`,
          lightness: `${formatted.l}%`,
        },
        note: 'Rounding behavior: RGB rounded to nearest integer [0-255]; Alpha rounded to 3 decimal places [0.000-1.000]; HSL degrees and percentages rounded to nearest integer.',
      },
      null,
      2,
    );
  },
};
