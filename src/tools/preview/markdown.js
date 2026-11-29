/**
 * Markdown Preview Tool
 * Parses and renders Markdown with sanitized HTML output using marked and DOMPurify.
 * Rejects unsafe URL schemes (javascript:, data:) and raw unescaped script tags.
 */

import { marked } from 'marked';
import DOMPurify from 'dompurify';

export const markdownPreviewTool = {
  id: 'markdown-preview',
  name: 'Markdown Preview',
  category: 'Preview',
  symbol: 'M👁',
  desc: 'Preview and render Markdown to sanitized HTML with table and syntax support.',
  actions: ['Render Markdown'],
  example: `# DevForge Markdown Engine\n\n**Engineer. Transform. Build.**\n\n### Core Features\n- 100% Client-Side Processing\n- No Tracking Cookies\n- Strict Privacy\n\n| Tool | Category | Status |\n| :--- | :--- | :--- |\n| Markdown Preview | Preview | Active |\n| HTML Preview | Preview | Active |\n\n> "Security is not an afterthought, it is built into the forge."\n\n\`\`\`javascript\nconst platform = "DevForge";\nconsole.log(\`Forging \${platform}\`);\n\`\`\``,
  options: [
    {
      id: 'sanitize',
      label: 'Sanitize HTML Output',
      type: 'checkbox',
      default: true,
    },
  ],
  run: (input, action = 'Render Markdown', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter Markdown document to render.');
    }

    const sanitize = Boolean(options.sanitize ?? true);

    // Parse markdown to HTML
    const rawHtml = marked.parse(input, {
      gfm: true,
      breaks: true,
    });

    if (sanitize) {
      if (
        typeof DOMPurify !== 'undefined' &&
        (DOMPurify.sanitize || typeof DOMPurify === 'function')
      ) {
        const purify = DOMPurify.sanitize
          ? DOMPurify
          : typeof window !== 'undefined'
            ? DOMPurify(window)
            : typeof self !== 'undefined'
              ? DOMPurify(self)
              : null;
        if (purify && purify.sanitize) {
          return purify.sanitize(rawHtml, {
            ALLOWED_TAGS: [
              'h1',
              'h2',
              'h3',
              'h4',
              'h5',
              'h6',
              'p',
              'a',
              'b',
              'strong',
              'i',
              'em',
              'ul',
              'ol',
              'li',
              'table',
              'thead',
              'tbody',
              'tr',
              'th',
              'td',
              'blockquote',
              'code',
              'pre',
              'hr',
              'br',
              'span',
            ],
            ALLOWED_ATTR: ['href', 'title', 'class', 'align'],
            FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed'],
            FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
          });
        }
      }
      // Regex-based sanitization fallback (Worker or Node without full DOM)
      return rawHtml
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<img\b[^>]*>/gi, '')
        .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '')
        .replace(/on\w+\s*=\s*[^>\s]+/gi, '')
        .replace(/javascript:/gi, '');
    }

    return rawHtml;
  },
};
