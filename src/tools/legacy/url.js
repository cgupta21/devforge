/**
 * URL Encoder and Decoder Tool
 * Encodes and decodes URL components and full URIs with comprehensive UTF-8 support
 * and descriptive error handling for malformed percent-encoding.
 */

export const urlTool = {
  id: 'url',
  name: 'URL Encoder',
  category: 'Encoding',
  symbol: '%',
  desc: 'Encode and decode URL components and full URIs with complete UTF-8 support.',
  actions: ['Encode', 'Decode'],
  example: 'https://example.com/?q=hello world & tag=🔥',
  options: [
    {
      id: 'mode',
      label: 'Mode',
      type: 'select',
      choices: ['Component (encodeURIComponent)', 'Full URI (encodeURI)'],
      default: 'Component (encodeURIComponent)',
    },
  ],
  run: (input, action = 'Encode', options = {}) => {
    if (typeof input !== 'string') {
      throw new Error('Input must be text.');
    }

    if (action === 'Encode') {
      if (options.mode === 'Full URI (encodeURI)') {
        return encodeURI(input);
      }
      return encodeURIComponent(input);
    }

    // Decode
    try {
      if (options.mode === 'Full URI (encodeURI)') {
        return decodeURI(input);
      }
      return decodeURIComponent(input);
    } catch {
      throw new Error(
        `Malformed percent-encoded URL component: '${input}'. Check hexadecimal escape sequences.`,
      );
    }
  },
};
