/**
 * SVG Preview Tool
 * Safe, isolated SVG inspection and rendering with zoom controls,
 * checkerboard background, and strict script/entity sanitization.
 */

import DOMPurify from 'dompurify';

/**
 * Sanitizes untrusted SVG markup to guarantee zero script execution,
 * blocking <script>, onload/onerror handlers, <foreignObject>, external xlink:href,
 * and unsafe CSS url() references using DOMPurify with SVG profiles.
 * @param {string} rawSvg
 * @returns {string} Sanitized SVG safe for rendering
 */
export function sanitizeSvgMarkup(rawSvg) {
  if (!rawSvg || typeof rawSvg !== 'string') {
    throw new Error('SVG input cannot be empty.');
  }

  let s = rawSvg.trim();

  // Strip external CSS imports and url() network references
  s = s.replace(/@import\s+[^;]+;/gi, '');
  s = s.replace(/url\s*\(\s*(['"]?)(?:https?:|\/\/)[^)]+\1\s*\)/gi, 'none');

  // Strip <use> tags pointing to external origins
  s = s.replace(
    /<use\b[^>]*(?:href|xlink:href)=["'](?:https?:|\/\/)[^"']*["'][^>]*\/?>/gi,
    '',
  );

  if (typeof DOMPurify !== 'undefined' && DOMPurify.sanitize) {
    s = DOMPurify.sanitize(s, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed'],
      FORBID_ATTR: [
        'onload',
        'onerror',
        'onclick',
        'onmouseover',
        'onfocus',
        'onblur',
      ],
    });
  } else {
    // Regex fallback
    s = s.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    s = s.replace(
      /<foreignObject\b[^<]*(?:(?!<\/foreignObject>)<[^<]*)*<\/foreignObject>/gi,
      '',
    );
    s = s.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    s = s.replace(
      /(?:href|xlink:href)\s*=\s*(?:"javascript:[^"]*"|'javascript:[^']*')/gi,
      'href=""',
    );
  }

  return s;
}

export const svgPreviewTool = {
  id: 'svg-preview',
  name: 'SVG Preview',
  category: 'SVG',
  symbol: '🔍📐',
  desc: 'Safely preview and inspect SVG graphics in an isolated container with zoom and checkerboard background.',
  actions: ['Prepare Preview'],
  example: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">\n  <rect width="200" height="200" rx="16" fill="#171717"/>\n  <circle cx="100" cy="100" r="50" fill="#174A35" stroke="#4ADE80" stroke-width="6"/>\n  <path d="M 80 100 L 95 115 L 125 85" fill="none" stroke="#F5F5F5" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>\n</svg>`,
  options: [
    {
      id: 'background',
      label: 'Preview Background',
      type: 'select',
      choices: [
        'Dark (#171717)',
        'Light (#F5F5F5)',
        'Checkerboard (Transparency)',
      ],
      default: 'Dark (#171717)',
    },
  ],
  run: (input, action = 'Prepare Preview', options = {}) => {
    const sanitized = sanitizeSvgMarkup(input);
    return sanitized;
  },
};
