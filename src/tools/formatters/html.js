/**
 * HTML Formatter Tool
 * Formats HTML source markup with configurable indentation and attribute wrapping.
 * Preserves whitespace-sensitive tags like <pre>, <code>, and <textarea>.
 * NEVER executes submitted HTML.
 */

export const htmlFormatterTool = {
  id: 'html-formatter',
  name: 'HTML Formatter',
  category: 'Formatters',
  symbol: '<>',
  desc: 'Format, indent, and organize HTML markup safely without executing code.',
  actions: ['Format HTML'],
  example: `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>DevForge</title></head><body><header><h1>Welcome to DevForge</h1><p>Developer Utility Platform</p></header><main><div><span>Item 1</span><span>Item 2</span></div></main></body></html>`,
  options: [
    {
      id: 'tabWidth',
      label: 'Indent Size',
      type: 'select',
      choices: ['2', '4'],
      default: '2',
    },
    {
      id: 'printWidth',
      label: 'Line Width',
      type: 'select',
      choices: ['80', '100', '120'],
      default: '80',
    },
  ],
  run: async (input, action = 'Format HTML', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter HTML markup to format.');
    }

    const tabWidth = Number(options.tabWidth || 2);
    const printWidth = Number(options.printWidth || 80);

    try {
      const [{ default: prettier }, { default: htmlPlugin }] =
        await Promise.all([
          import('prettier/standalone.mjs'),
          import('prettier/plugins/html.mjs'),
        ]);

      const formatted = await prettier.format(input, {
        parser: 'html',
        plugins: [htmlPlugin],
        tabWidth,
        printWidth,
        htmlWhitespaceSensitivity: 'css',
      });
      return formatted;
    } catch (err) {
      throw new Error(`HTML Syntax / Formatting Error: ${err.message}`);
    }
  },
};
