/**
 * JSON to YAML Conversion Tool
 * Serializes JSON into clean, valid YAML with configurable indentation.
 */

import YAML from 'yaml';

export const jsonToYamlTool = {
  id: 'json-to-yaml',
  name: 'JSON to YAML',
  category: 'Data Conversion',
  symbol: '➔YML',
  desc: 'Convert JSON structures to valid, human-readable YAML documents.',
  actions: ['Convert'],
  example: JSON.stringify(
    {
      version: '3.8',
      services: {
        web: {
          image: 'devforge/app:latest',
          ports: ['5173:5173'],
          environment: {
            NODE_ENV: 'production',
            PORT: 5173,
          },
        },
      },
    },
    null,
    2,
  ),
  options: [
    {
      id: 'indent',
      label: 'Indent',
      type: 'select',
      choices: ['2', '4'],
      default: '2',
    },
  ],
  run: (input, action, options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter JSON to convert.');
    }

    const parsed = JSON.parse(input);
    const indent = options.indent === '4' ? 4 : 2;

    return YAML.stringify(parsed, {
      indent,
      lineWidth: 0, // Avoid arbitrary hard line breaking
    });
  },
};
