/**
 * JavaScript Formatter Tool
 * Formats modern ECMAScript/JavaScript source code with configurable indentation,
 * quotes, semicolons, and trailing commas using Prettier.
 * NEVER executes submitted JavaScript.
 */

export const jsFormatterTool = {
  id: 'js-formatter',
  name: 'JavaScript Formatter',
  category: 'Formatters',
  symbol: 'JS;',
  desc: 'Format and beautify modern JavaScript source code safely without executing it.',
  actions: ['Format JavaScript'],
  example: `function calculateMetrics(items=[]){const sum=items.reduce((acc,curr)=>acc+curr.value,0);const average=items.length>0?sum/items.length:0;return{total:sum,average:Math.round(average*100)/100,count:items.length}}`,
  options: [
    {
      id: 'tabWidth',
      label: 'Indent Size',
      type: 'select',
      choices: ['2', '4'],
      default: '2',
    },
    {
      id: 'semi',
      label: 'Semicolons',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'singleQuote',
      label: 'Single Quotes',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'trailingComma',
      label: 'Trailing Commas',
      type: 'select',
      choices: ['all', 'es5', 'none'],
      default: 'all',
    },
    {
      id: 'printWidth',
      label: 'Print Width',
      type: 'select',
      choices: ['80', '100', '120'],
      default: '80',
    },
  ],
  run: async (input, action = 'Format JavaScript', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter JavaScript code to format.');
    }

    const tabWidth = Number(options.tabWidth || 2);
    const semi = Boolean(options.semi ?? true);
    const singleQuote = Boolean(options.singleQuote ?? true);
    const trailingComma = options.trailingComma || 'all';
    const printWidth = Number(options.printWidth || 80);

    try {
      const [
        { default: prettier },
        { default: babelPlugin },
        { default: estreePlugin },
      ] = await Promise.all([
        import('prettier/standalone.mjs'),
        import('prettier/plugins/babel.mjs'),
        import('prettier/plugins/estree.mjs'),
      ]);

      const formatted = await prettier.format(input, {
        parser: 'babel',
        plugins: [babelPlugin, estreePlugin],
        tabWidth,
        semi,
        singleQuote,
        trailingComma,
        printWidth,
      });
      return formatted;
    } catch (err) {
      throw new Error(`JavaScript Syntax Error: ${err.message}`);
    }
  },
};
