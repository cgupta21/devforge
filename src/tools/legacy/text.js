export const textTool = {
  id: 'text',
  name: 'Text Transformer',
  category: 'Text',
  symbol: 'Aa',
  desc: 'Change case or remove extra whitespace.',
  actions: ['Uppercase', 'Lowercase', 'Trim lines'],
  example: '  Engineer.\n  Transform.\n  Build.  ',
  run: (input, action) => {
    if (action === 'Uppercase') {
      return input.toUpperCase();
    }
    if (action === 'Lowercase') {
      return input.toLowerCase();
    }
    // 'Trim lines' action
    return input
      .split('\n')
      .map((line) => line.trim())
      .join('\n');
  },
};
