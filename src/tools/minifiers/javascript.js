/**
 * JavaScript Minifier Tool
 * Compresses and mangles ECMAScript/JavaScript source code using Terser.
 * NEVER executes submitted JavaScript.
 */

export const jsMinifierTool = {
  id: 'js-minifier',
  name: 'JavaScript Minifier',
  category: 'Minifiers',
  symbol: 'JS⚡',
  desc: 'Minify, compress, and optimize JavaScript code using Terser in your browser.',
  actions: ['Minify JavaScript'],
  example: `/**\n * Calculate fibonacci sequence\n */\nfunction fibonacci(n) {\n  if (n <= 1) return n;\n  let prev = 0;\n  let curr = 1;\n  for (let i = 2; i <= n; i++) {\n    const next = prev + curr;\n    prev = curr;\n    curr = next;\n  }\n  return curr;\n}`,
  options: [
    {
      id: 'mangle',
      label: 'Mangle Variable Names',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'compress',
      label: 'Enable Code Compression',
      type: 'checkbox',
      default: true,
    },
  ],
  run: async (input, action = 'Minify JavaScript', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter JavaScript code to minify.');
    }

    const mangle = Boolean(options.mangle ?? true);
    const compress = Boolean(options.compress ?? true);

    try {
      const { minify } = await import('terser');
      const result = await minify(input, {
        mangle,
        compress: compress
          ? {
              dead_code: true,
              drop_debugger: true,
              conditionals: true,
              evaluate: true,
              booleans: true,
              loops: true,
              unused: true,
            }
          : false,
        format: {
          comments: false,
        },
      });

      if (!result || typeof result.code !== 'string') {
        throw new Error('Minification produced empty output.');
      }

      return result.code;
    } catch (err) {
      throw new Error(`JavaScript Minification Error: ${err.message}`);
    }
  },
};
