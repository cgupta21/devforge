/**
 * Duplicate Line Remover Tool
 * Deduplicates multiline lists, preserves original ordering, and counts removed lines.
 */

export const duplicateLinesTool = {
  id: 'duplicate-lines',
  name: 'Duplicate Line Remover',
  category: 'Text',
  symbol: '≡≠',
  desc: 'Remove duplicate lines from text or code while preserving order and calculating removal counts.',
  actions: ['Remove Duplicates'],
  example: `apple\nbanana\ncherry\napple\ndate\nbanana\nfig\nelderberry\ncherry`,
  options: [
    {
      id: 'caseSensitive',
      label: 'Case Sensitive',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'trimWhitespace',
      label: 'Trim Line Whitespace',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'keepOccurrence',
      label: 'Keep Occurrence',
      type: 'select',
      choices: ['First', 'Last'],
      default: 'First',
    },
  ],
  run: (input, action = 'Remove Duplicates', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter lines to deduplicate.');
    }

    const caseSensitive = Boolean(options.caseSensitive ?? true);
    const trimWhitespace = Boolean(options.trimWhitespace ?? true);
    const keepLast = options.keepOccurrence === 'Last';

    let lines = input.split('\n');
    if (keepLast) lines.reverse();

    const seen = new Set();
    const uniqueLines = [];
    let removedCount = 0;

    for (const rawLine of lines) {
      const lineToCompare = trimWhitespace ? rawLine.trim() : rawLine;
      const key = caseSensitive ? lineToCompare : lineToCompare.toLowerCase();

      if (seen.has(key)) {
        removedCount++;
      } else {
        seen.add(key);
        uniqueLines.push(trimWhitespace ? rawLine.trim() : rawLine);
      }
    }

    if (keepLast) uniqueLines.reverse();

    return uniqueLines.join('\n');
  },
};
