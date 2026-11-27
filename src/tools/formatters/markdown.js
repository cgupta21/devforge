/**
 * Markdown Formatter Tool
 * Normalizes Markdown documents, headers, lists, code blocks, and tables.
 * Preserves semantic content and structure.
 */

export const markdownFormatterTool = {
  id: 'markdown-formatter',
  name: 'Markdown Formatter',
  category: 'Formatters',
  symbol: 'M↓',
  desc: 'Format, standardize, and wrap Markdown headings, lists, tables, and prose.',
  actions: ['Format Markdown'],
  example: `# DevForge Platform\n> Engineer. Transform. Build.\n\nHere are the core utilities:\n- Fast in-browser processing\n* Native Web Standards\n+ 100% Client-Side Privacy\n\n| Tool | Category | Status |\n|---|---|---|\n| JSON Formatter | Data | Active |\n| Multi-Hash | Security | Active |`,
  options: [
    {
      id: 'proseWrap',
      label: 'Prose Wrapping',
      type: 'select',
      choices: ['preserve', 'always', 'never'],
      default: 'preserve',
    },
    {
      id: 'printWidth',
      label: 'Print Width',
      type: 'select',
      choices: ['80', '100', '120'],
      default: '80',
    },
  ],
  run: async (input, action = 'Format Markdown', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter Markdown document to format.');
    }

    const proseWrap = options.proseWrap || 'preserve';
    const printWidth = Number(options.printWidth || 80);

    try {
      const [{ default: prettier }, { default: markdownPlugin }] =
        await Promise.all([
          import('prettier/standalone.mjs'),
          import('prettier/plugins/markdown.mjs'),
        ]);

      const formatted = await prettier.format(input, {
        parser: 'markdown',
        plugins: [markdownPlugin],
        proseWrap,
        printWidth,
      });
      return formatted;
    } catch (err) {
      throw new Error(`Markdown Formatting Error: ${err.message}`);
    }
  },
};
