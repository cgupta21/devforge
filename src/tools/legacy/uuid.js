export const uuidTool = {
  id: 'uuid',
  name: 'UUID Generator',
  category: 'Generators',
  symbol: 'ID',
  desc: 'Generate random version 4 UUIDs.',
  actions: ['Generate'],
  example: '5',
  run: (input) => {
    const count = Number(input || 1);
    if (!Number.isInteger(count) || count < 1 || count > 1000) {
      throw new Error('Enter a count from 1 to 1000.');
    }
    return Array.from({ length: count }, () => crypto.randomUUID()).join('\n');
  },
};
