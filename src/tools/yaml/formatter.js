/**
 * YAML Formatter Tool
 * Validates, reformats, and indents YAML documents while preserving comments.
 */

import YAML from 'yaml';

export const yamlFormatterTool = {
  id: 'yaml-formatter',
  name: 'YAML Formatter',
  category: 'YAML',
  symbol: 'YML',
  desc: 'Format and validate YAML with comment preservation and configurable indentation.',
  actions: ['Format', 'Validate'],
  example: `# DevForge Configuration\nserver:\n  host: 127.0.0.1\n  port: 5173\n  # Enabled features\n  features:\n    - json_tools\n    - data_conversion\n    - tree_viewer\n`,
  options: [
    {
      id: 'indent',
      label: 'Indent',
      type: 'select',
      choices: ['2', '4'],
      default: '2',
    },
  ],
  run: (input, action = 'Format', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter YAML to format.');
    }

    const doc = YAML.parseDocument(input, {
      maxAliasCount: 100,
      uniqueKeys: true,
    });

    if (doc.errors && doc.errors.length > 0) {
      const err = doc.errors[0];
      throw new Error(`YAML Syntax Error: ${err.message}`);
    }

    if (action === 'Validate') {
      return 'Valid YAML document.';
    }

    const indent = options.indent === '4' ? 4 : 2;
    return doc.toString({ indent, lineWidth: 0 });
  },
};
