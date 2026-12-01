export const textTool = {
  id: 'text',
  name: 'Text Transformer',
  category: 'Text',
  symbol: 'Aa',
  desc: 'Change case or remove extra whitespace.',
  actions: ['Uppercase', 'Lowercase', 'Trim lines', 'Transform'],
  example: '  Engineer.\n  Transform.\n  Build.  ',
  run: (input, action = 'Uppercase', options = {}) => {
    const act = (
      action === 'Transform' && options.mode ? options.mode : action
    ).toLowerCase();
    if (act === 'uppercase') {
      return input.toUpperCase();
    }
    if (act === 'lowercase') {
      return input.toLowerCase();
    }
    if (act === 'reverse') {
      return Array.from(input).reverse().join('');
    }
    // 'Trim lines' / 'trim' action
    return input
      .split('\n')
      .map((line) => line.trim())
      .join('\n');
  },
};
