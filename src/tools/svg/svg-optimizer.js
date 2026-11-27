/**
 * SVG Optimizer Tool
 * In-browser SVG code cleaner and optimizer.
 * Strips comments, XML declarations, metadata, doctypes, and editor attributes
 * while strictly preserving viewBox, geometry, and core rendering elements.
 */

/**
 * Optimizes SVG markup string.
 * @param {string} svgContent
 * @param {Object} options
 * @returns {{ optimized: string, originalBytes: number, optimizedBytes: number, savingsPercent: number }}
 */
export function optimizeSvg(svgContent, options = {}) {
  if (!svgContent || typeof svgContent !== 'string' || !svgContent.trim()) {
    throw new Error('SVG input cannot be empty.');
  }

  const trimmed = svgContent.trim();
  if (!trimmed.includes('<svg') || !trimmed.includes('</svg>')) {
    throw new Error(
      'Input does not appear to be a valid SVG document (missing <svg> root element).',
    );
  }

  const originalBytes = new TextEncoder().encode(trimmed).length;
  let s = trimmed;

  // 1. Remove XML declarations (<?xml ... ?>)
  s = s.replace(/<\?xml[\s\S]*?\?>/gi, '');

  // 2. Remove DOCTYPE declarations (<!DOCTYPE ... >)
  s = s.replace(/<!DOCTYPE[\s\S]*?>/gi, '');

  // 3. Remove XML comments (<!-- ... -->)
  s = s.replace(/<!--[\s\S]*?-->/g, '');

  // 4. Remove metadata tags (<metadata>...</metadata>)
  s = s.replace(/<metadata[\s\S]*?<\/metadata>/gi, '');

  // 5. Remove editor/author namespaces and attributes (inkscape, sodipodi, sketch, adobe illustrator)
  s = s.replace(/\sxmlns:(?:inkscape|sodipodi|sketch|i|adobe)="[^"]*"/gi, '');
  s = s.replace(/\s(?:inkscape|sodipodi|sketch):[a-z0-9_-]+="[^"]*"/gi, '');

  // 6. Remove empty definitions (<defs></defs> or <defs/>)
  s = s.replace(/<defs>\s*<\/defs>/gi, '');
  s = s.replace(/<defs\s*\/>/gi, '');

  // 7. Collapse multi-space whitespace outside quotes and between tags
  s = s.replace(/>\s+</g, '><');
  s = s.replace(/\s{2,}/g, ' ');

  s = s.trim();

  const optimizedBytes = new TextEncoder().encode(s).length;
  const savings = Math.max(0, originalBytes - optimizedBytes);
  const savingsPercent =
    originalBytes > 0 ? Math.round((savings / originalBytes) * 1000) / 10 : 0;

  return {
    optimized: s,
    originalBytes,
    optimizedBytes,
    savingsPercent,
  };
}

export const svgOptimizerTool = {
  id: 'svg-optimizer',
  name: 'SVG Optimizer',
  category: 'SVG',
  symbol: '⚡📐',
  desc: 'Clean and optimize SVG code by stripping editor metadata, comments, and redundant spaces while preserving viewBox.',
  actions: ['Optimize SVG'],
  example: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n  <!-- DevForge Brand Anvil -->\n  <rect width="100" height="100" fill="#171717"/>\n  <path d="M 20 60 L 80 60 L 70 80 L 30 80 Z" fill="#D12F2F"/>\n</svg>`,
  options: [
    {
      id: 'outputFormat',
      label: 'Output Result',
      type: 'select',
      choices: ['Optimized SVG Code', 'Detailed Compression Stats'],
      default: 'Optimized SVG Code',
    },
  ],
  run: (input, action = 'Optimize SVG', options = {}) => {
    const res = optimizeSvg(input);
    const fmt = options.outputFormat || 'Optimized SVG Code';

    if (fmt === 'Detailed Compression Stats') {
      return JSON.stringify(
        {
          originalSize: `${res.originalBytes} bytes`,
          optimizedSize: `${res.optimizedBytes} bytes`,
          savings: `${res.savingsPercent}% reduction`,
          optimizedSvg: res.optimized,
          notice:
            'Optimization strips non-rendering metadata and redundant comments. Always inspect visual output to confirm geometry fidelity.',
        },
        null,
        2,
      );
    }

    return res.optimized;
  },
};
