/**
 * CSS Formatter Tool
 * Formats CSS stylesheets with clean selector and declaration indentation.
 * Preserves CSS semantics and reports meaningful syntax errors.
 */

export const cssFormatterTool = {
  id: 'css-formatter',
  name: 'CSS Formatter',
  category: 'Formatters',
  symbol: '#{ }',
  desc: 'Format, beautify, and structure CSS stylesheets with custom indentation.',
  actions: ['Format CSS'],
  example: `.devforge-btn{display:inline-flex;align-items:center;padding:8px 16px;background-color:#A31C1B;color:#FFFFFF;border-radius:4px;border:none;font-weight:600}.devforge-btn:hover{background-color:#D12F2F}`,
  options: [
    {
      id: 'tabWidth',
      label: 'Indent Size',
      type: 'select',
      choices: ['2', '4'],
      default: '2',
    },
    {
      id: 'singleQuote',
      label: 'Use Single Quotes',
      type: 'checkbox',
      default: true,
    },
  ],
  run: async (input, action = 'Format CSS', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter CSS to format.');
    }

    const tabWidth = Number(options.tabWidth || 2);
    const singleQuote = Boolean(options.singleQuote ?? true);

    try {
      const [{ default: prettier }, { default: postcssPlugin }] =
        await Promise.all([
          import('prettier/standalone.mjs'),
          import('prettier/plugins/postcss.mjs'),
        ]);

      const formatted = await prettier.format(input, {
        parser: 'css',
        plugins: [postcssPlugin],
        tabWidth,
        singleQuote,
      });
      return formatted;
    } catch (err) {
      throw new Error(`CSS Syntax Error: ${err.message}`);
    }
  },
};
