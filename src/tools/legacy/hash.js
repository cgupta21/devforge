export const hashTool = {
  id: 'hash',
  name: 'SHA-256 Hash',
  category: 'Security',
  symbol: '#',
  desc: 'Generate a SHA-256 digest locally.',
  actions: ['Hash'],
  example: 'DevForge',
  run: async (input) => {
    const encoded = new TextEncoder().encode(input);
    const digestBuffer = await crypto.subtle.digest('SHA-256', encoded);
    const bytes = Array.from(new Uint8Array(digestBuffer));
    return bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('');
  },
};
