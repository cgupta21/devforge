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

    const unsupportedWarnings = (doc.warnings || []).filter((w) =>
      /unresolved tag|unknown tag/i.test(String(w.message || w)),
    );
    if (unsupportedWarnings.length) {
      throw new Error(
        `Unsupported YAML tag: ${unsupportedWarnings[0].message}. Custom/unknown tags are not supported because they cannot be safely represented or validated.`,
      );
    }

    // Core YAML parsing does not apply YAML 1.1 merge-key semantics by default.
    // Reject literal merge keys to avoid silently preserving ambiguous data.
    // Detect in AST so formatting/validation does not need alias resolution.
    const hasMergeKeyNode = (node, seen = new Set()) => {
      if (!node || typeof node !== 'object') return false;
      if (seen.has(node)) return false;
      seen.add(node);
      if (YAML.isMap(node)) {
        for (const pair of node.items) {
          const k = pair.key;
          const key = YAML.isScalar(k) ? k.value : null;
          if (key === '<<') return true;
          if (hasMergeKeyNode(pair.value, seen)) return true;
          if (hasMergeKeyNode(pair.key, seen)) return true;
        }
      } else if (YAML.isSeq(node)) {
        for (const item of node.items) {
          if (hasMergeKeyNode(item, seen)) return true;
        }
      }
      return false;
    };
    if (hasMergeKeyNode(doc.contents)) {
      throw new Error(
        'Unsupported YAML merge key ("<<"). Expand merge mappings explicitly before formatting or validation.',
      );
    }

    if (action === 'Validate') {
      // Validate alias expansion safety using the bounded maxAliasCount: 100
      try {
        doc.toJS({ maxAliasCount: 100 });
      } catch (err) {
        throw new Error(`YAML Validation Error: ${err.message}`);
      }
      return 'Valid YAML document.';
    }

    const indent = options.indent === '4' ? 4 : 2;
    return doc.toString({ indent, lineWidth: 0 });
  },
};
