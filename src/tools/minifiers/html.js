/**
 * HTML Minifier Tool
 * Safely compresses HTML markup by stripping unnecessary whitespace and comments.
 * Preserves whitespace-sensitive tags (<pre>, <code>, <textarea>, <script>, <style>).
 * Calculates original/minified bytes and compression percentage.
 */

import { formatBytes } from '../../core/file-utils.js';

export const htmlMinifierTool = {
  id: 'html-minifier',
  name: 'HTML Minifier',
  category: 'Minifiers',
  symbol: '> <',
  desc: 'Safely compress HTML markup, strip comments, and measure bandwidth savings.',
  actions: ['Minify HTML'],
  example: `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <!-- Main Meta Tags -->\n    <meta charset="UTF-8">\n    <title>DevForge Dashboard</title>\n  </head>\n  <body>\n    <!-- Navigation -->\n    <header>\n      <h1>DevForge</h1>\n    </header>\n    <pre>  Preserve   indentation here  </pre>\n  </body>\n</html>`,
  options: [
    {
      id: 'removeComments',
      label: 'Remove Comments',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'collapseWhitespace',
      label: 'Collapse Whitespace',
      type: 'checkbox',
      default: true,
    },
  ],
  run: (input, action = 'Minify HTML', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter HTML markup to minify.');
    }

    const removeComments = Boolean(options.removeComments ?? true);
    const collapseWhitespace = Boolean(options.collapseWhitespace ?? true);

    // Stash whitespace-sensitive tags (<pre>, <code>, <textarea>, <script>, <style>)
    const preservedBlocks = [];
    let processed = input.replace(
      /<(pre|code|textarea|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,
      (match) => {
        const placeholder = `<!--__DEVFORGE_PRESERVED_${preservedBlocks.length}__-->`;
        preservedBlocks.push(match);
        return placeholder;
      },
    );

    // Remove HTML comments (unless holding preserved blocks or conditionals)
    if (removeComments) {
      processed = processed.replace(
        /<!--(?!\s*(?:\[if|__DEVFORGE_PRESERVED_))[\s\S]*?-->/g,
        '',
      );
    }

    if (collapseWhitespace) {
      // Collapse whitespace between tags
      processed = processed
        .replace(/>\s+</g, '><')
        .replace(/\s{2,}/g, ' ')
        .trim();
    }

    // Restore preserved blocks
    for (let i = 0; i < preservedBlocks.length; i++) {
      processed = processed.replace(
        `<!--__DEVFORGE_PRESERVED_${i}__-->`,
        preservedBlocks[i],
      );
    }

    const originalBytes = new TextEncoder().encode(input).length;
    const minifiedBytes = new TextEncoder().encode(processed).length;
    const savedBytes = Math.max(0, originalBytes - minifiedBytes);
    const reductionPercent =
      originalBytes > 0
        ? Math.round((savedBytes / originalBytes) * 1000) / 10
        : 0;

    return processed;
  },
};
