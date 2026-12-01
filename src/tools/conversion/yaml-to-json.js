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

    let doc;
    try {
      doc = YAML.parseDocument(input, {
        schema: 'core', // Safe core schema: no custom JS/tag execution
        maxAliasCount: 100, // Safe: limit alias expansion
        uniqueKeys: true, // Safe: reject duplicate keys
      });
    } catch (err) {
      throw new Error(`YAML Parsing Error: ${err.message}`);
    }

    if (doc.errors?.length) {
      throw new Error(`YAML Parsing Error: ${doc.errors[0].message}`);
    }
    const unsupportedWarnings = (doc.warnings || []).filter((w) =>
      /unresolved tag|unknown tag/i.test(String(w.message || w)),
    );
    if (unsupportedWarnings.length) {
      throw new Error(
        `Unsupported YAML tag: ${unsupportedWarnings[0].message}. Custom/unknown tags are not supported for safe JSON conversion.`,
      );
    }

    let parsed;
    try {
      parsed = doc.toJS({ maxAliasCount: 100 });
    } catch (err) {
      throw new Error(`YAML Parsing Error: ${err.message}`);
    }

    // Core schema does not apply YAML 1.1 merge keys; preserving "<<" literally
    // would silently misrepresent merge semantics. Reject explicitly.
    const hasMergeKey = (value) => {
      if (!value || typeof value !== 'object') return false;
      if (Array.isArray(value)) return value.some(hasMergeKey);
      for (const [k, v] of Object.entries(value)) {
        if (k === '<<') return true;
        if (hasMergeKey(v)) return true;
      }
      return false;
    };
    if (hasMergeKey(parsed)) {
      throw new Error(
        'Unsupported YAML merge key ("<<"). Merge keys are not supported for safe JSON conversion; expand the mapping explicitly.',
      );
    }

    let space = 2;
    if (options.indent === '4') space = 4;
    else if (options.indent === 'Compact') space = 0;

    return JSON.stringify(parsed, null, space);
  },
};
