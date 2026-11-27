/**
 * CSS Minifier Tool
 * Safely compresses CSS stylesheets, strips comments, and removes redundant spacing.
 * Preserves strings and CSS semantics.
 */

export const cssMinifierTool = {
  id: 'css-minifier',
  name: 'CSS Minifier',
  category: 'Minifiers',
  symbol: '{;}',
  desc: 'Safely compress CSS stylesheets, remove comments, and eliminate redundant whitespace.',
  actions: ['Minify CSS'],
  example: `/* Primary Navigation Styles */\n.nav-container {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  padding: 12px 24px;\n  background-color: #171717;\n}\n\n.nav-link {\n  color: #D4D4D4;\n  text-decoration: none;\n  font-size: 14px;\n}\n\n.nav-link:hover {\n  color: #4ADE80;\n}`,
  options: [
    {
      id: 'removeComments',
      label: 'Remove Comments',
      type: 'checkbox',
      default: true,
    },
  ],
  run: (input, action = 'Minify CSS', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter CSS to minify.');
    }

    const removeComments = Boolean(options.removeComments ?? true);

    // Stash strings (double and single quoted)
    const preservedStrings = [];
    let minified = input.replace(/(["'])(?:(?=(\\?))\2.)*?\1/g, (match) => {
      const token = `___DEVFORGE_STR_${preservedStrings.length}___`;
      preservedStrings.push(match);
      return token;
    });

    if (removeComments) {
      minified = minified.replace(/\/\*[\s\S]*?\*\//g, '');
    }

    // Collapse whitespace around delimiters
    minified = minified
      .replace(/\s+/g, ' ')
      .replace(/\s*([\{\};:,>~+])\s*/g, '$1')
      .replace(/;}/g, '}')
      .trim();

    // Restore strings
    for (let i = 0; i < preservedStrings.length; i++) {
      minified = minified.replace(
        `___DEVFORGE_STR_${i}___`,
        preservedStrings[i],
      );
    }

    return minified;
  },
};
