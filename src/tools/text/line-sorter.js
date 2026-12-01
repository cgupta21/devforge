/**
 * Line Sorter Tool
 * Sorts multiline text alphabetically, naturally, numerically, or by length.
 */

export const lineSorterTool = {
  id: 'line-sorter',
  name: 'Line Sorter',
  category: 'Text',
  symbol: 'A→Z',
  desc: 'Sort lines alphabetically, naturally, numerically, or by length with optional deduplication.',
  actions: ['Sort Lines'],
  example: `Item 10\nItem 2\nItem 1\nBanana\napple\nZebra\nCherry`,
  options: [
    {
      id: 'sortType',
      label: 'Sort Order',
      type: 'select',
      choices: [
        'Alphabetical (A-Z)',
        'Alphabetical (Z-A)',
        'Natural (1, 2, 10)',
        'Numeric (Values)',
        'Line Length (Shortest first)',
        'Line Length (Longest first)',
      ],
      default: 'Alphabetical (A-Z)',
    },
    {
      id: 'caseInsensitive',
      label: 'Case Insensitive',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'removeDuplicates',
      label: 'Remove Duplicates',
      type: 'checkbox',
      default: false,
    },
  ],
  run: (input, action = 'Sort Lines', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter lines to sort.');
    }

    const sortType = options.sortType || options.order || 'Alphabetical (A-Z)';
    const caseInsensitive = Boolean(options.caseInsensitive ?? true);
    const removeDuplicates = Boolean(options.removeDuplicates);

    let lines = input.split('\n');

    if (removeDuplicates) {
      const seen = new Set();
      lines = lines.filter((line) => {
        const k = caseInsensitive ? line.toLowerCase() : line;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    }

    const collator = new Intl.Collator(undefined, {
      numeric: sortType.includes('Natural'),
      sensitivity: caseInsensitive ? 'base' : 'variant',
    });

    lines.sort((a, b) => {
      if (sortType === 'Alphabetical (A-Z)') {
        return collator.compare(a, b);
      }
      if (sortType === 'Alphabetical (Z-A)') {
        return collator.compare(b, a);
      }
      if (sortType === 'Natural (1, 2, 10)') {
        return collator.compare(a, b);
      }
      if (sortType === 'Numeric (Values)') {
        const numA = parseFloat(a) || 0;
        const numB = parseFloat(b) || 0;
        return numA - numB;
      }
      if (sortType === 'Line Length (Shortest first)') {
        return a.length - b.length || collator.compare(a, b);
      }
      if (sortType === 'Line Length (Longest first)') {
        return b.length - a.length || collator.compare(a, b);
      }
      return collator.compare(a, b);
    });

    return lines.join('\n');
  },
};
