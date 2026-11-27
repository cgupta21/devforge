export const regexTool = {
  id: 'regex',
  name: 'Regex Tester',
  category: 'Testing',
  symbol: '.*',
  desc: 'Find literal regex matches in text.',
  actions: ['Test'],
  example: '{"pattern":"[a-z]+","flags":"gi","text":"DevForge 123"}',
  run: (input) => {
    const { pattern, flags = 'g', text } = JSON.parse(input);

    if (typeof pattern !== 'string' || typeof text !== 'string') {
      throw new Error('Provide pattern, flags and text.');
    }

    if (text.length > 10000 || pattern.length > 300) {
      throw new Error('Input exceeds regex safety limits.');
    }

    // Ensure global matching so matchAll returns all occurrences
    const regexFlags = flags.includes('g') ? flags : flags + 'g';
    const regex = new RegExp(pattern, regexFlags);

    const matches = Array.from(text.matchAll(regex), (match) => ({
      match: match[0],
      index: match.index,
    }));

    return JSON.stringify(matches, null, 2);
  },
};
