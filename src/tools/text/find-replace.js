/**
 * Text Find and Replace Tool
 * Performs literal and regular expression search and replace with match counts and preview.
 */

export const findReplaceTool = {
  id: 'find-replace',
  name: 'Text Find and Replace',
  category: 'Text',
  symbol: '🔍⇄',
  desc: 'Find and replace text patterns using plain string or regular expressions.',
  actions: ['Replace All', 'Replace First'],
  example: JSON.stringify(
    {
      text: 'The quick brown fox jumps over the lazy dog. Fox is fast.',
      find: 'fox',
      replace: 'wolf',
      useRegex: false,
      matchCase: false,
    },
    null,
    2,
  ),
  options: [
    {
      id: 'useRegex',
      label: 'Use Regular Expression',
      type: 'checkbox',
      default: false,
    },
    {
      id: 'matchCase',
      label: 'Match Case',
      type: 'checkbox',
      default: false,
    },
  ],
  run: (input, action = 'Replace All', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter text and search parameters.');
    }

    let text = input;
    let find = options.find || '';
    let replace = options.replace || '';
    let useRegex = Boolean(options.useRegex);
    let matchCase = Boolean(options.matchCase);

    if (input.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(input);
        if (parsed && typeof parsed === 'object') {
          if (parsed.text !== undefined) text = String(parsed.text);
          if (parsed.find !== undefined) find = String(parsed.find);
          if (parsed.replace !== undefined) replace = String(parsed.replace);
          if (parsed.useRegex !== undefined)
            useRegex = Boolean(parsed.useRegex);
          if (parsed.matchCase !== undefined)
            matchCase = Boolean(parsed.matchCase);
        }
      } catch {
        // Plain text fallback
      }
    }

    if (!find) {
      throw new Error('Find search term cannot be empty.');
    }

    const replaceAll = action === 'Replace All';

    let regex;
    try {
      if (useRegex) {
        let flags = '';
        if (replaceAll) flags += 'g';
        if (!matchCase) flags += 'i';
        regex = new RegExp(find, flags);
      } else {
        const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        let flags = '';
        if (replaceAll) flags += 'g';
        if (!matchCase) flags += 'i';
        regex = new RegExp(escaped, flags);
      }
    } catch (err) {
      throw new Error(`Invalid Regular Expression: ${err.message}`);
    }

    const matches = text.match(regex);
    const matchCount = matches ? matches.length : 0;
    const result = replaceAll
      ? text.replaceAll(regex, replace)
      : text.replace(regex, replace);

    return result;
  },
};
