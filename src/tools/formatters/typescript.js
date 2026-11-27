/**
 * TypeScript Formatter Tool
 * Formats TypeScript interfaces, generics, types, and modern syntax.
 * NOTE: Formatting organizes source presentation and does NOT perform type checking.
 */

export const tsFormatterTool = {
  id: 'ts-formatter',
  name: 'TypeScript Formatter',
  category: 'Formatters',
  symbol: 'TS;',
  desc: 'Format TypeScript interfaces, type aliases, and generics with custom style rules.',
  actions: ['Format TypeScript'],
  example: `interface UserSession<T=Record<string,unknown>>{id:string;username:string;roles:Array<'admin'|'engineer'|'guest'>;metadata?:T;createdAt:Date;isActive():boolean;}type ApiResponse<D>={success:boolean;data?:D;error?:{code:number;message:string;};};`,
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
      id: 'printWidth',
      label: 'Print Width',
      type: 'select',
      choices: ['80', '100', '120'],
      default: '80',
    },
  ],
  run: async (input, action = 'Format TypeScript', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter TypeScript code to format.');
    }

    const tabWidth = Number(options.tabWidth || 2);
    const semi = Boolean(options.semi ?? true);
    const singleQuote = Boolean(options.singleQuote ?? true);
    const printWidth = Number(options.printWidth || 80);

    try {
      const [
        { default: prettier },
        { default: typescriptPlugin },
        { default: estreePlugin },
      ] = await Promise.all([
        import('prettier/standalone.mjs'),
        import('prettier/plugins/typescript.mjs'),
        import('prettier/plugins/estree.mjs'),
      ]);

      const formatted = await prettier.format(input, {
        parser: 'typescript',
        plugins: [typescriptPlugin, estreePlugin],
        tabWidth,
        semi,
        singleQuote,
        printWidth,
      });
      return formatted;
    } catch (err) {
      throw new Error(`TypeScript Syntax Error: ${err.message}`);
    }
  },
};
