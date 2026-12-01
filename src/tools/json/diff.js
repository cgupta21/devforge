/**
 * JSON Diff Tool
 * Performs recursive structural comparison of two JSON objects.
 * Ignores object key ordering, detects added, removed, and modified values,
 * and outputs human-readable difference summaries.
 */

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

export function compareJsonValues(left, right, path = '') {
  const diffs = [];

  // If types differ
  if (
    typeof left !== typeof right ||
    Array.isArray(left) !== Array.isArray(right) ||
    (left === null && right !== null) ||
    (left !== null && right === null)
  ) {
    diffs.push({
      type: 'modified',
      path: path || 'root',
      oldValue: left,
      newValue: right,
    });
    return diffs;
  }

  // Primitive comparison
  if (typeof left !== 'object' || left === null) {
    if (left !== right) {
      diffs.push({
        type: 'modified',
        path: path || 'root',
        oldValue: left,
        newValue: right,
      });
    }
    return diffs;
  }

  // Array comparison
  if (Array.isArray(left)) {
    const maxLen = Math.max(left.length, right.length);
    for (let i = 0; i < maxLen; i++) {
      const itemPath = `${path}[${i}]`;
      if (i >= left.length) {
        diffs.push({
          type: 'added',
          path: itemPath,
          newValue: right[i],
        });
      } else if (i >= right.length) {
        diffs.push({
          type: 'removed',
          path: itemPath,
          oldValue: left[i],
        });
      } else {
        diffs.push(...compareJsonValues(left[i], right[i], itemPath));
      }
    }
    return diffs;
  }

  // Object comparison (key order independent)
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  const allKeys = new Set([...leftKeys, ...rightKeys]);

  for (const key of allKeys) {
    const keyPath = path ? `${path}.${key}` : key;
    if (!hasOwn(left, key)) {
      diffs.push({
        type: 'added',
        path: keyPath,
        newValue: right[key],
      });
    } else if (!hasOwn(right, key)) {
      diffs.push({
        type: 'removed',
        path: keyPath,
        oldValue: left[key],
      });
    } else {
      diffs.push(...compareJsonValues(left[key], right[key], keyPath));
    }
  }

  return diffs;
}

export function formatDiffSummary(diffs) {
  if (diffs.length === 0) {
    return 'Documents are structurally identical.';
  }

  const added = diffs.filter((d) => d.type === 'added');
  const removed = diffs.filter((d) => d.type === 'removed');
  const modified = diffs.filter((d) => d.type === 'modified');

  const lines = [
    `# JSON Diff Report`,
    `Differences detected: ${diffs.length} (${added.length} added, ${removed.length} removed, ${modified.length} modified)\n`,
  ];

  for (const diff of diffs) {
    if (diff.type === 'added') {
      lines.push(`+ [ADDED]    ${diff.path}: ${JSON.stringify(diff.newValue)}`);
    } else if (diff.type === 'removed') {
      lines.push(`- [REMOVED]  ${diff.path}: ${JSON.stringify(diff.oldValue)}`);
    } else {
      lines.push(
        `~ [MODIFIED] ${diff.path}: ${JSON.stringify(diff.oldValue)} -> ${JSON.stringify(diff.newValue)}`,
      );
    }
  }

  return lines.join('\n');
}

export const jsonDiffTool = {
  id: 'json-diff',
  name: 'JSON Diff',
  category: 'JSON',
  symbol: '≠',
  desc: 'Compare two JSON structures and identify additions, deletions and modifications.',
  actions: ['Compare'],
  example: JSON.stringify(
    {
      original: {
        name: 'DevForge',
        version: '1.0.0',
        active: true,
        tags: ['tools', 'developer'],
      },
      modified: {
        name: 'DevForge',
        version: '1.1.0',
        status: 'production',
        tags: ['tools', 'utility', 'developer'],
      },
    },
    null,
    2,
  ),
  run: (input, action, secondaryInput) => {
    let original = null;
    let modified = null;

    if (secondaryInput) {
      original = JSON.parse(input);
      modified = JSON.parse(secondaryInput);
    } else {
      const parsed = JSON.parse(input);
      if (parsed && hasOwn(parsed, 'original') && hasOwn(parsed, 'modified')) {
        original = parsed.original;
        modified = parsed.modified;
      } else if (Array.isArray(parsed) && parsed.length === 2) {
        original = parsed[0];
        modified = parsed[1];
      } else {
        throw new Error(
          'Provide both original and modified documents (e.g. JSON with { original, modified } keys).',
        );
      }
    }

    const diffs = compareJsonValues(original, modified);
    return formatDiffSummary(diffs);
  },
};
