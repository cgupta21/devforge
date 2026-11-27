/**
 * Whitespace Cleaner Tool
 * Cleans unwanted leading/trailing whitespace, collapses repetitive spaces,
 * normalizes line endings, converts tabs to spaces, and strips invisible zero-width Unicode characters.
 */

export const whitespaceCleanerTool = {
  id: 'whitespace-cleaner',
  name: 'Whitespace Cleaner',
  category: 'Text',
  symbol: '␣Ø',
  desc: 'Trim whitespace, collapse duplicate spaces, normalize line endings, and strip invisible characters.',
  actions: ['Clean Whitespace'],
  example: `  Line with leading spaces  \n\n\nRepeated    spaces     in    between.\r\nLine with Windows CRLF.\tTabs\there.\n\u200BInvisible zero-width space here.\n`,
  options: [
    {
      id: 'trimLines',
      label: 'Trim Lines',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'removeEmptyLines',
      label: 'Remove Empty Lines',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'collapseSpaces',
      label: 'Collapse Multiple Spaces',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'tabsToSpaces',
      label: 'Convert Tabs to Spaces (2)',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'stripInvisible',
      label: 'Strip Invisible Unicode (BOM/ZWSP)',
      type: 'checkbox',
      default: true,
    },
  ],
  run: (input, action = 'Clean Whitespace', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter text to clean.');
    }

    let cleaned = input;

    // Normalize CRLF / CR to standard LF
    cleaned = cleaned.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    // Strip invisible zero-width characters (\u200B, \u200C, \u200D, \uFEFF BOM)
    if (options.stripInvisible ?? true) {
      cleaned = cleaned.replace(/[\u200B\u200C\u200D\uFEFF\u00A0]/g, (match) =>
        match === '\u00A0' ? ' ' : '',
      );
    }

    // Convert tabs to 2 spaces
    if (options.tabsToSpaces ?? true) {
      cleaned = cleaned.replace(/\t/g, '  ');
    }

    let lines = cleaned.split('\n');

    // Trim lines
    if (options.trimLines ?? true) {
      lines = lines.map((l) => l.trim());
    }

    // Collapse multiple spaces within lines
    if (options.collapseSpaces ?? true) {
      lines = lines.map((l) => l.replace(/ {2,}/g, ' '));
    }

    // Remove empty lines
    if (options.removeEmptyLines ?? true) {
      lines = lines.filter((l) => l.length > 0);
    }

    return lines.join('\n');
  },
};
