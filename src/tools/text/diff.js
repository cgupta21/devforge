/**
 * Text Diff Tool
 * Computes side-by-side or unified line-by-line differences between two text inputs.
 * Supports whitespace and case tolerance options.
 */

import { diffLines } from 'diff';

export const textDiffTool = {
  id: 'text-diff',
  name: 'Text Diff Tool',
  category: 'Text',
  symbol: 'Δ A⇄B',
  desc: 'Compare two text blocks line by line with added, removed, and modified line statistics.',
  actions: ['Compare Text'],
  example: JSON.stringify(
    {
      original: `// Configuration v1\nport = 8080\nhost = "localhost"\ndebug = true\nworkers = 2\n`,
      modified: `// Configuration v2\nport = 9000\nhost = "0.0.0.0"\ndebug = false\nworkers = 4\nssl = true\n`,
    },
    null,
    2,
  ),
  options: [
    {
      id: 'ignoreWhitespace',
      label: 'Ignore Whitespace',
      type: 'checkbox',
      default: false,
    },
    {
      id: 'ignoreCase',
      label: 'Ignore Case',
      type: 'checkbox',
      default: false,
    },
  ],
  run: (input, action = 'Compare Text', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error(
        'Input is empty. Enter JSON with "original" and "modified" fields.',
      );
    }

    let original = '';
    let modified = '';

    try {
      const parsed = JSON.parse(input);
      if (parsed && typeof parsed === 'object') {
        original = parsed.original ?? '';
        modified = parsed.modified ?? '';
      }
    } catch {
      throw new Error(
        'Text Diff expects JSON with {"original": "...", "modified": "..."} inputs.',
      );
    }

    const ignoreWhitespace = Boolean(options.ignoreWhitespace);
    const ignoreCase = Boolean(options.ignoreCase);

    const changes = diffLines(original, modified, {
      ignoreWhitespace,
      ignoreCase,
    });

    let additions = 0;
    let deletions = 0;
    let unchanged = 0;
    let unifiedDiff = '';

    for (const part of changes) {
      const lines = part.value.split('\n');
      if (lines[lines.length - 1] === '') lines.pop();

      if (part.added) {
        additions += lines.length;
        unifiedDiff += lines.map((l) => `+ ${l}`).join('\n') + '\n';
      } else if (part.removed) {
        deletions += lines.length;
        unifiedDiff += lines.map((l) => `- ${l}`).join('\n') + '\n';
      } else {
        unchanged += lines.length;
        unifiedDiff += lines.map((l) => `  ${l}`).join('\n') + '\n';
      }
    }

    const summary = {
      statistics: {
        additions,
        deletions,
        unchanged,
        totalChanges: additions + deletions,
      },
      unifiedDiff: unifiedDiff.trimEnd(),
    };

    return JSON.stringify(summary, null, 2);
  },
};
