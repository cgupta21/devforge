/**
 * YAML to JSON Conversion Tool
 * Safely parses YAML with alias explosion protection, duplicate key rejection,
 * and safe core schema (no code execution).
 */

import YAML from 'yaml';

export const yamlToJsonTool = {
  id: 'yaml-to-json',
  name: 'YAML to JSON',
  category: 'Data Conversion',
  symbol: 'YML➔',
  desc: 'Parse YAML documents into JSON safely with duplicate key and alias limits.',
  actions: ['Convert'],
  example: `project: DevForge\nversion: 2.0\nfeatures:\n  - Formatting\n  - Tree View\n  - Conversion\nenabled: true`,
  options: [
    {
      id: 'indent',
      label: 'Indent',
      type: 'select',
      choices: ['2', '4', 'Compact'],
      default: '2',
    },
  ],
  run: (input, action, options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter YAML to convert.');
    }

    let parsed;
    try {
      parsed = YAML.parse(input, {
        schema: 'core', // Safe: disallow arbitrary JS tags
        maxAliasCount: 100, // Safe: limit alias expansion
        uniqueKeys: true, // Safe: reject duplicate keys
      });
    } catch (err) {
      throw new Error(`YAML Parsing Error: ${err.message}`);
    }

    let space = 2;
    if (options.indent === '4') space = 4;
    else if (options.indent === 'Compact') space = 0;

    return JSON.stringify(parsed, null, space);
  },
};
