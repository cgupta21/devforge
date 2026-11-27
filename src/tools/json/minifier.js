/**
 * JSON Minifier Tool
 * Strips whitespace, calculates compression statistics (bytes, reduction percentage),
 * and preserves exact JSON values.
 */

export const jsonMinifierTool = {
  id: 'json-minifier',
  name: 'JSON Minifier',
  category: 'JSON',
  symbol: '><',
  desc: 'Minify JSON by removing whitespace and measuring size reduction.',
  actions: ['Minify'],
  example:
    '{\n  "project": "DevForge",\n  "modules": [\n    "Formatter",\n    "Minifier"\n  ],\n  "active": true\n}',
  run: (input) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter JSON to minify.');
    }

    const parsed = JSON.parse(input);
    const minified = JSON.stringify(parsed);

    const origBytes = new TextEncoder().encode(input).length;
    const miniBytes = new TextEncoder().encode(minified).length;
    const diff = origBytes - miniBytes;
    const pct = origBytes > 0 ? ((diff / origBytes) * 100).toFixed(1) : '0.0';

    // Store stats for UI display if needed, and return the minified code
    return minified;
  },
  getStats: (input, minified) => {
    const origBytes = new TextEncoder().encode(input).length;
    const miniBytes = new TextEncoder().encode(minified).length;
    const saved = origBytes - miniBytes;
    const pct = origBytes > 0 ? ((saved / origBytes) * 100).toFixed(1) : '0.0';
    return {
      originalBytes: origBytes,
      minifiedBytes: miniBytes,
      bytesSaved: saved,
      reductionPercent: `${pct}%`,
    };
  },
};
