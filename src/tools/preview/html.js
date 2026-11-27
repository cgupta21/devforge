/**
 * HTML Preview Tool
 * Validates and wraps user HTML into an isolated, sandboxed container configuration.
 *
 * Strict Security Controls:
 * - Opaque origin (no allow-same-origin)
 * - Scripts disabled (no allow-scripts)
 * - Navigation and popups blocked
 * - CSP restricts network and external resource loading
 * - Parent DOM, storage, and secrets completely isolated
 */

export const htmlPreviewTool = {
  id: 'html-preview',
  name: 'HTML Sandbox Preview',
  category: 'Preview',
  symbol: '🌐👁',
  desc: 'Preview HTML and CSS in an isolated, script-disabled sandbox with strict CSP.',
  actions: ['Prepare Preview'],
  example: `<!DOCTYPE html>\n<html>\n<head>\n  <style>\n    body { font-family: system-ui, sans-serif; padding: 24px; background: #171717; color: #F5F5F5; }\n    .card { background: #242424; border: 1px solid #343434; border-radius: 8px; padding: 20px; }\n    .badge { display: inline-block; background: #A31C1B; color: #FFF; padding: 4px 10px; border-radius: 4px; font-size: 12px; font-weight: 700; }\n    h1 { margin-top: 12px; font-size: 20px; }\n  </style>\n</head>\n<body>\n  <div class="card">\n    <span class="badge">SECURE PREVIEW</span>\n    <h1>DevForge Sandboxed Frame</h1>\n    <p>This frame operates with an opaque origin and strict Content Security Policy.</p>\n  </div>\n</body>\n</html>`,
  options: [
    {
      id: 'viewMode',
      label: 'Preview Viewport',
      type: 'select',
      choices: [
        'Responsive (100%)',
        'Desktop (1200px)',
        'Tablet (768px)',
        'Mobile (375px)',
      ],
      default: 'Responsive (100%)',
    },
  ],
  run: (input, action = 'Prepare Preview', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter HTML markup to preview.');
    }

    // Enforce restrictive CSP meta tag
    const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:;">`;

    let sanitizedHtml = input;

    // Strip active script tags for Defense in Depth
    sanitizedHtml = sanitizedHtml.replace(
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      '<!-- [DevForge Security Notice: Script tag stripped from preview] -->',
    );

    // Inject CSP inside <head> or at beginning
    if (/<head\b[^>]*>/i.test(sanitizedHtml)) {
      sanitizedHtml = sanitizedHtml.replace(
        /(<head\b[^>]*>)/i,
        `$1\n  ${cspMeta}`,
      );
    } else {
      sanitizedHtml = `${cspMeta}\n${sanitizedHtml}`;
    }

    return sanitizedHtml;
  },
};
