export const timestampTool = {
  id: 'timestamp',
  name: 'Unix Timestamp',
  category: 'Date & time',
  symbol: '◷',
  desc: 'Convert Unix seconds and ISO dates.',
  actions: ['To ISO', 'To Unix'],
  example: '1735689600',
  run: (input, action) => {
    if (!input.trim()) {
      throw new Error('Enter a timestamp or date.');
    }

    if (action === 'To ISO') {
      const timestamp = Number(input);
      if (!Number.isFinite(timestamp)) {
        throw new Error('Enter Unix seconds.');
      }
      return new Date(timestamp * 1000).toISOString();
    }

    const parsedDate = Date.parse(input);
    if (!Number.isFinite(parsedDate)) {
      throw new Error('Invalid date. Use an ISO date with timezone.');
    }
    return String(Math.floor(parsedDate / 1000));
  },
};
