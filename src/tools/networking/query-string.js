/**
 * Query String Parser and Builder Tool
 * Converts URL query strings to structured JSON objects/arrays and JSON back to query strings.
 * Preserves repeated parameter names, handles empty values, and supports percent-encoding.
 */

export function parseQueryString(qs) {
  let clean = qs.trim();
  if (clean.startsWith('?')) clean = clean.slice(1);
  if (!clean) return {};

  const searchParams = new URLSearchParams(clean);
  const result = {};

  for (const [key, val] of searchParams.entries()) {
    if (key in result) {
      if (Array.isArray(result[key])) {
        result[key].push(val);
      } else {
        result[key] = [result[key], val];
      }
    } else {
      result[key] = val;
    }
  }

  return result;
}

export function buildQueryString(data) {
  const searchParams = new URLSearchParams();

  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error(
      'Input for query string builder must be a JSON object of key-value pairs.',
    );
  }

  for (const [key, val] of Object.entries(data)) {
    if (Array.isArray(val)) {
      for (const item of val) {
        searchParams.append(key, String(item ?? ''));
      }
    } else if (val !== null && typeof val === 'object') {
      searchParams.append(key, JSON.stringify(val));
    } else {
      searchParams.append(key, String(val ?? ''));
    }
  }

  return searchParams.toString();
}

export const queryStringTool = {
  id: 'query-string',
  name: 'Query String Parser & Builder',
  category: 'Networking',
  symbol: '?&',
  desc: 'Parse URL query strings into structured JSON with duplicate keys or build query strings from JSON.',
  actions: ['Parse Query String', 'Build Query String'],
  example:
    'project=DevForge&tag=tools&tag=encoding&active=true&version=3.0&empty=&filter',
  run: (input, action = 'Parse Query String') => {
    if (typeof input !== 'string') {
      throw new Error('Input must be text or JSON.');
    }

    if (action === 'Build Query String') {
      let parsed;
      try {
        parsed = JSON.parse(input);
      } catch (err) {
        throw new Error(
          `Invalid JSON object to build query string: ${err.message}`,
        );
      }
      return buildQueryString(parsed);
    }

    // Parse Query String to JSON
    const parsed = parseQueryString(input);
    return JSON.stringify(parsed, null, 2);
  },
};
