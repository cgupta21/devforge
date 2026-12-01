/**
 * JSON Formatter Tool
 * Recursively sorts keys if requested, supports 2, 4, or Tab indentation,
 * and maintains backward-compatible actions (Format, Minify, Validate).
 */

export function sortJsonKeys(value) {
  if (Array.isArray(value)) {
    return value.map(sortJsonKeys);
  }
  if (value !== null && typeof value === 'object') {
    const sorted = Object.create(null);
    const keys = Object.keys(value).sort();
    for (const key of keys) {
      sorted[key] = sortJsonKeys(value[key]);
    }
    return sorted;
  }
  return value;
}

export function computeJsonStats(input, output) {
  const inBytes = new TextEncoder().encode(input).length;
  const outBytes = new TextEncoder().encode(output).length;
  let parsed = null;
  let keyCount = 0;
  let maxDepth = 0;

  try {
    parsed = JSON.parse(input);
    const traverse = (val, depth) => {
      if (depth > maxDepth) maxDepth = depth;
      if (Array.isArray(val)) {
        for (const item of val) traverse(item, depth + 1);
      } else if (val !== null && typeof val === 'object') {
        const keys = Object.keys(val);
        keyCount += keys.length;
        for (const k of keys) traverse(val[k], depth + 1);
      }
    };
    traverse(parsed, 1);
  } catch {
    // Ignore if unparseable
  }

  return {
    inChars: input.length,
    outChars: output.length,
    inBytes,
    outBytes,
    keyCount,
    maxDepth,
  };
}

export const jsonFormatterTool = {
  id: 'json',
  name: 'JSON Formatter',
  category: 'JSON',
  symbol: '{ }',
  desc: 'Format, validate and minify JSON with custom indentation and key sorting.',
  actions: ['Format', 'Minify', 'Validate'],
  example: '{"project":"DevForge","local":true,"tools":["JSON","Base64"]}',
  options: [
    {
      id: 'indent',
      label: 'Indent',
      type: 'select',
      choices: ['2', '4', 'Tab'],
      default: '2',
    },
    {
      id: 'sortKeys',
      label: 'Sort Keys',
      type: 'checkbox',
      default: false,
    },
  ],
  run: (input, action = 'Format', options = 2) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter valid JSON.');
    }

    const parsed = JSON.parse(input);

    if (action === 'Validate') {
      return 'Valid JSON.';
    }

    // Determine indentation
    let indent = 2;
    let shouldSort = false;

    if (typeof options === 'object' && options !== null) {
      if (options.indent === 'Tab') indent = '\t';
      else if (options.indent) indent = Number(options.indent) || 2;
      shouldSort = Boolean(options.sortKeys);
    } else if (typeof options === 'number' || typeof options === 'string') {
      if (options === 'Tab') indent = '\t';
      else indent = Number(options) || 2;
    }

    const data = shouldSort ? sortJsonKeys(parsed) : parsed;
    const space = action === 'Minify' ? 0 : indent;

    return JSON.stringify(data, null, space);
  },
};
