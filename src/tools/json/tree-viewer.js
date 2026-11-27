/**
 * JSON Tree Viewer Logic
 * Validates JSON, computes hierarchical tree nodes with types, paths,
 * and key/value searching.
 */

export function parseJsonForTree(input) {
  if (!input || !input.trim()) {
    throw new Error('Input is empty. Enter valid JSON.');
  }
  return JSON.parse(input);
}

export function buildTreeNode(key, value, path = '$') {
  const currentPath =
    key !== null
      ? Array.isArray(value)
        ? `${path}[${key}]`
        : `${path}.${key}`
      : path;

  if (value === null) {
    return { key, value: 'null', type: 'null', path: currentPath };
  }

  if (Array.isArray(value)) {
    return {
      key,
      type: 'array',
      count: value.length,
      path: currentPath,
      children: value.map((item, idx) => buildTreeNode(idx, item, currentPath)),
    };
  }

  if (typeof value === 'object') {
    const keys = Object.keys(value);
    return {
      key,
      type: 'object',
      count: keys.length,
      path: currentPath,
      children: keys.map((k) => buildTreeNode(k, value[k], currentPath)),
    };
  }

  return {
    key,
    value,
    type: typeof value,
    path: currentPath,
  };
}

export const jsonTreeTool = {
  id: 'json-tree',
  name: 'JSON Tree Viewer',
  category: 'JSON',
  symbol: '⎇',
  desc: 'Interactive, searchable and keyboard-accessible hierarchical JSON tree.',
  actions: ['Inspect'],
  example: JSON.stringify(
    {
      app: 'DevForge',
      version: '1.0.0',
      features: ['Tree Viewer', 'Diff', 'Schema'],
      config: {
        theme: 'dark',
        maxItems: 50,
        active: true,
      },
    },
    null,
    2,
  ),
  run: (input) => {
    const data = parseJsonForTree(input);
    const tree = buildTreeNode(null, data);
    return JSON.stringify(tree, null, 2);
  },
};
