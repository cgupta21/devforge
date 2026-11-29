/**
 * Regex Tester Tool
 * Runs JavaScript regular expressions with real RegExp semantics, bounded
 * match collection, named and numbered captures, replacements and assertions.
 * Execution happens in DevForge's worker so a catastrophic pattern can be
 * terminated by the shared safety timer without blocking the interface.
 */

const MAX_PATTERN_LENGTH = 300;
const MAX_TEXT_LENGTH = 10000;
const DEFAULT_MAX_MATCHES = 100;
const MAX_MATCHES_LIMIT = 500;
const ALLOWED_FLAGS = new Set(['g', 'i', 'm', 's', 'u', 'y']);

const invalid = (message) => new Error(`Invalid configuration: ${message}`);

function parseConfig(input) {
  if (typeof input !== 'string' || input.trim() === '') {
    throw invalid('enter a JSON object with pattern and text.');
  }
  let config;
  try {
    config = JSON.parse(input);
  } catch {
    throw invalid('input must be valid JSON.');
  }
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    throw invalid('input must be a JSON object.');
  }
  return config;
}

function readFlags(value) {
  if (value === undefined) return '';
  if (typeof value !== 'string') {
    throw invalid('flags must be a string.');
  }
  if (value.length > ALLOWED_FLAGS.size) {
    throw invalid('flags contain an unsupported or repeated flag.');
  }
  const seen = new Set();
  for (const flag of value) {
    if (!ALLOWED_FLAGS.has(flag)) {
      throw invalid(`flag '${flag}' is not supported.`);
    }
    if (seen.has(flag)) {
      throw invalid(`flag '${flag}' is duplicated.`);
    }
    seen.add(flag);
  }
  return value;
}

function readLimit(options) {
  const raw = options?.maxMatches ?? DEFAULT_MAX_MATCHES;
  const limit = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_MATCHES_LIMIT) {
    throw invalid('maxMatches must be an integer from 1 to 500.');
  }
  return limit;
}

function createRegExp(pattern, flags) {
  try {
    return new RegExp(pattern, flags);
  } catch (error) {
    throw new Error(`Invalid regular expression: ${error.message}`);
  }
}

function advanceIndex(text, index, unicode) {
  if (!unicode || index >= text.length) return index + 1;
  return index + (text.codePointAt(index) > 0xffff ? 2 : 1);
}

function normalizeNamedGroups(groups) {
  if (!groups) return null;
  return Object.fromEntries(
    Object.entries(groups).map(([key, value]) => [
      key,
      value === undefined ? null : value,
    ]),
  );
}

function collectMatches(regex, text, limit) {
  const matches = [];
  const isIterating = regex.global || regex.sticky;

  const push = (match) => {
    matches.push({
      match: match[0],
      index: match.index,
      captures: match
        .slice(1)
        .map((value) => (value === undefined ? null : value)),
      named: normalizeNamedGroups(match.groups),
    });
  };

  if (!isIterating) {
    const match = regex.exec(text);
    if (match) push(match);
    return { matches, truncated: false };
  }

  let match;
  let iterations = 0;
  const iterationLimit = limit + text.length + 1;
  while ((match = regex.exec(text)) !== null) {
    if (++iterations > iterationLimit) {
      throw new Error('Execution exceeded the bounded match iteration limit.');
    }
    push(match);
    if (matches.length >= limit) {
      return { matches, truncated: true };
    }
    if (match[0] === '') {
      regex.lastIndex = advanceIndex(text, regex.lastIndex, regex.unicode);
    }
  }
  return { matches, truncated: false };
}

function readExpectation(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw invalid('expect must be an object with count and/or matches.');
  }
  const hasCount = Object.prototype.hasOwnProperty.call(value, 'count');
  const hasMatches = Object.prototype.hasOwnProperty.call(value, 'matches');
  if (!hasCount && !hasMatches) {
    throw invalid('expect must define count and/or matches.');
  }
  if (
    hasCount &&
    (!Number.isInteger(value.count) ||
      value.count < 0 ||
      value.count > MAX_MATCHES_LIMIT)
  ) {
    throw invalid('expect.count must be an integer from 0 to 500.');
  }
  if (
    hasMatches &&
    (!Array.isArray(value.matches) ||
      value.matches.some((item) => typeof item !== 'string'))
  ) {
    throw invalid('expect.matches must be an array of strings.');
  }
  return {
    expected: {
      ...(hasCount ? { count: value.count } : {}),
      ...(hasMatches ? { matches: [...value.matches] } : {}),
    },
    hasCount,
    hasMatches,
  };
}

export const regexTool = {
  id: 'regex',
  name: 'Regex Tester',
  category: 'Testing',
  symbol: '.*',
  desc: 'Test JavaScript regular expressions with isolated execution, flags, captures, replacements and assertions.',
  actions: ['Test Regex', 'Replace Matches', 'Assert Matches'],
  example: '{"pattern":"\\\\d+","flags":"g","text":"Item 42 and 99"}',
  run: (input, action = 'Test Regex', options = {}) => {
    if (!['Test Regex', 'Replace Matches', 'Assert Matches'].includes(action)) {
      throw invalid(`unknown action '${action}'.`);
    }
    const config = parseConfig(input);
    const { pattern, text } = config;
    if (typeof pattern !== 'string' || typeof text !== 'string') {
      throw invalid('pattern and text must both be strings.');
    }
    if (pattern.length > MAX_PATTERN_LENGTH) {
      throw invalid('pattern exceeds the 300-character safety limit.');
    }
    if (text.length > MAX_TEXT_LENGTH) {
      throw invalid('text exceeds the 10,000-character safety limit.');
    }
    const flags = readFlags(config.flags);
    const maxMatches = readLimit(options);
    const regex = createRegExp(pattern, flags);

    if (action === 'Replace Matches') {
      if (typeof config.replacement !== 'string') {
        throw invalid('replacement must be a string for Replace Matches.');
      }
      return JSON.stringify(
        {
          operation: 'replace',
          pattern,
          flags,
          replacement: config.replacement,
          result: text.replace(regex, config.replacement),
        },
        null,
        2,
      );
    }

    const { matches, truncated } = collectMatches(regex, text, maxMatches);

    if (action === 'Assert Matches') {
      const { expected, hasCount, hasMatches } = readExpectation(config.expect);
      const actualMatches = matches.map((match) => match.match);
      const countCheck = hasCount
        ? !truncated && actualMatches.length === expected.count
        : null;
      const matchesCheck = hasMatches
        ? !truncated &&
          actualMatches.length === expected.matches.length &&
          actualMatches.every(
            (value, index) => value === expected.matches[index],
          )
        : null;
      const passed =
        (countCheck === null || countCheck) &&
        (matchesCheck === null || matchesCheck);
      return JSON.stringify(
        {
          operation: 'assert',
          pattern,
          flags,
          maxMatches,
          expect: expected,
          actualCount: actualMatches.length,
          actualMatches,
          truncated,
          assertion: {
            status: passed ? 'passed' : 'failed',
            checks: { count: countCheck, matches: matchesCheck },
          },
          matches,
        },
        null,
        2,
      );
    }

    return JSON.stringify(
      {
        operation: 'test',
        pattern,
        flags,
        maxMatches,
        matchCount: matches.length,
        truncated,
        matches,
      },
      null,
      2,
    );
  },
};
