/**
 * .env File Editor Tool
 * Parses, validates, formats and masks dotenv configurations without executing
 * or expanding user input. Converts between .env and JSON and generates
 * sanitized .env.example templates.
 */

const ENV_KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const SECRET_KEY_PATTERN = /pass|secret|key|token|auth|cred/i;
const MASK = '********';

export const isValidEnvKey = (key) => ENV_KEY_PATTERN.test(key);
export const isEnvSecretKey = (key) => SECRET_KEY_PATTERN.test(key);

function decodeDoubleQuoted(value) {
  return value.replace(/\\([\s\S])/g, (match, escaped) => {
    if (escaped === 'n') return '\n';
    if (escaped === 'r') return '\r';
    if (escaped === 't') return '\t';
    if (escaped === '"') return '"';
    if (escaped === '\\') return '\\';
    return match;
  });
}

function decodeSingleQuoted(value) {
  return value.replace(/\\(['\\])/g, '$1');
}

function escapeDoubleQuoted(value) {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
}

function escapeSingleQuoted(value) {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function findClosingQuote(text, start, quote) {
  for (let index = start; index < text.length; index += 1) {
    if (text[index] !== quote) continue;
    let backslashes = 0;
    for (
      let cursor = index - 1;
      cursor >= 0 && text[cursor] === '\\';
      cursor--
    ) {
      backslashes += 1;
    }
    if (backslashes % 2 === 0) return index;
  }
  return -1;
}

function findInlineComment(value) {
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] !== '#') continue;
    if (index === 0) continue;
    if (!/\s/.test(value[index - 1])) continue;
    if (index > 0 && value[index - 1] === '\\') continue;
    return index;
  }
  return -1;
}

function parseValue(text, lines, lineIndex) {
  const leadingTrimmed = text.replace(/^\s+/, '');
  const first = leadingTrimmed[0];

  if (first === '"' || first === "'") {
    let combined = leadingTrimmed;
    let consumed = lineIndex;
    let closing = findClosingQuote(combined, 1, first);
    while (closing === -1 && consumed + 1 < lines.length) {
      consumed += 1;
      combined += `\n${lines[consumed]}`;
      closing = findClosingQuote(combined, 1, first);
    }
    if (closing === -1) {
      return {
        consumed,
        invalid: 'Unterminated quoted value',
      };
    }

    const inner = combined.slice(1, closing);
    const remainder = combined.slice(closing + 1).trim();
    if (remainder && !remainder.startsWith('#')) {
      return {
        consumed,
        invalid: 'Unexpected characters after the closing quote',
      };
    }

    return {
      consumed,
      value:
        first === '"' ? decodeDoubleQuoted(inner) : decodeSingleQuoted(inner),
      quote: first,
      rawValue: inner,
      comment: remainder.startsWith('#') ? remainder : '',
      invalid: '',
    };
  }

  const unquoted = text.trim();
  const commentIndex = findInlineComment(unquoted);
  const value =
    commentIndex === -1 ? unquoted : unquoted.slice(0, commentIndex).trimEnd();
  const comment =
    commentIndex === -1 ? '' : unquoted.slice(commentIndex).trimEnd();
  return {
    consumed: lineIndex,
    value,
    quote: '',
    rawValue: value,
    comment,
    invalid: '',
  };
}

/**
 * Parses raw .env text into structured entries. Comments, blank lines and
 * invalid lines are retained so formatting and structured editing never
 * silently discard unrelated content.
 */
export function parseDotenv(content) {
  if (typeof content !== 'string' || content.length === 0) {
    return { entries: [], duplicates: [], invalid: [] };
  }

  const normalized = content.replace(/^\uFEFF/, '');
  const lines = normalized.split(/\r\n|\n|\r/);
  const entries = [];
  const seenKeys = new Map();
  const duplicates = [];
  const invalidEntries = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      entries.push({ type: 'blank', raw: line });
      continue;
    }

    if (trimmed.startsWith('#')) {
      entries.push({ type: 'comment', raw: line });
      continue;
    }

    const equalsIndex = line.indexOf('=');
    if (equalsIndex <= 0) {
      const entry = {
        type: 'invalid',
        raw: line,
        line: index + 1,
        reason: 'Expected KEY=value syntax',
      };
      entries.push(entry);
      invalidEntries.push(entry);
      continue;
    }

    const key = line.slice(0, equalsIndex).trim();
    if (!key) {
      const entry = {
        type: 'invalid',
        raw: line,
        line: index + 1,
        reason: 'Variable name is empty',
      };
      entries.push(entry);
      invalidEntries.push(entry);
      continue;
    }
    if (!isValidEnvKey(key)) {
      const entry = {
        type: 'invalid',
        raw: line,
        line: index + 1,
        reason: `Invalid variable name "${key}"`,
      };
      entries.push(entry);
      invalidEntries.push(entry);
      continue;
    }

    const startLine = index;
    const parsed = parseValue(line.slice(equalsIndex + 1), lines, index);
    index = parsed.consumed;
    if (parsed.invalid) {
      const entry = {
        type: 'invalid',
        raw: lines.slice(startLine, parsed.consumed + 1).join('\n'),
        line: startLine + 1,
        reason: parsed.invalid,
      };
      entries.push(entry);
      invalidEntries.push(entry);
      continue;
    }

    if (seenKeys.has(key)) {
      duplicates.push(key);
    } else {
      seenKeys.set(key, index + 1);
    }

    entries.push({
      type: 'var',
      key,
      value: parsed.value,
      quote: parsed.quote,
      rawValue: parsed.rawValue,
      comment: parsed.comment,
      line: startLine + 1,
    });
  }

  return { entries, duplicates, invalid: invalidEntries };
}

function quoteEnvValue(value, quote = '"') {
  if (quote === "'") return `'${escapeSingleQuoted(value)}'`;
  return `"${escapeDoubleQuoted(value)}"`;
}

function valueNeedsQuotes(value) {
  if (!value) return false;
  return (
    /^\s|\s$/.test(value) ||
    /[\n\r\t]/.test(value) ||
    value.includes(' #') ||
    value.startsWith('#') ||
    value.includes('"') ||
    value.includes("'")
  );
}

export function serializeEnvEntry(entry) {
  if (entry.type !== 'var') return entry.raw;
  let value;
  if (entry.quote) {
    value = quoteEnvValue(entry.value, entry.quote);
  } else if (valueNeedsQuotes(entry.value)) {
    value = quoteEnvValue(entry.value, '"');
  } else {
    value = entry.value;
  }
  return `${entry.key}=${value}${entry.comment ? ` ${entry.comment}` : ''}`;
}

export function serializeEnvEntries(entries) {
  return entries.map(serializeEnvEntry).join('\n');
}

/**
 * Masks likely secret keys for preview only. This is display masking, not
 * encryption, and never changes the underlying value.
 */
export function maskEnvSecrets(entries) {
  return entries
    .map((entry) => {
      if (entry.type !== 'var') return entry.raw;
      if (!isEnvSecretKey(entry.key)) return serializeEnvEntry(entry);
      return `${entry.key}=${MASK}${entry.comment ? ` ${entry.comment}` : ''}`;
    })
    .join('\n');
}

function formatNotices({ duplicates, invalid }) {
  const notices = [];
  const uniqueDuplicates = [...new Set(duplicates)];
  if (uniqueDuplicates.length > 0) {
    notices.push(
      `# [DevForge Notice: Duplicate keys detected: ${uniqueDuplicates.join(', ')}. All entries are preserved; JSON conversion uses the last value.]`,
    );
  }
  if (invalid.length > 0) {
    notices.push(
      `# [DevForge Warning: Invalid .env lines preserved: ${invalid
        .map((entry) => `line ${entry.line}: ${entry.reason}`)
        .join('; ')}]`,
    );
  }
  return notices.length > 0 ? `${notices.join('\n')}\n\n` : '';
}

export const envEditorTool = {
  id: 'env-editor',
  name: '.env File Editor',
  category: 'DevOps',
  symbol: '📝🔐',
  desc: 'Parse, validate, format and mask .env files, detect duplicate keys, edit variables and export .env or sanitized templates.',
  actions: ['Format & Validate'],
  example: `# DevForge sample environment
APP_NAME=DevForge
APP_PORT=3000
EMPTY_VALUE=
LEADING_ZERO=00123
BOOLEAN_TEXT=false
QUOTED_VALUE="hello world"
EQUALS_VALUE=a=b=c
UNICODE_VALUE="नमस्ते 🌍"
API_KEY=demo_test_value_123
DB_PASSWORD=example_not_a_real_password`,
  options: [
    {
      id: 'actionType',
      label: 'Operation',
      type: 'select',
      choices: [
        'Format & Detect Duplicates',
        'Generate .env.example',
        'Convert to JSON',
      ],
      default: 'Format & Detect Duplicates',
    },
  ],
  run: (input, action = 'Format & Validate', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('.env file input cannot be empty.');
    }

    const analysis = parseDotenv(input);
    const operation = options.actionType || 'Format & Detect Duplicates';

    if (operation === 'Convert to JSON') {
      if (analysis.invalid.length > 0) {
        throw new Error(
          `Invalid .env content: ${analysis.invalid
            .map((entry) => `line ${entry.line} (${entry.reason})`)
            .join('; ')}`,
        );
      }
      const variables = analysis.entries
        .filter((entry) => entry.type === 'var')
        .map((entry) => [entry.key, entry.value]);
      return JSON.stringify(Object.fromEntries(variables), null, 2);
    }

    if (operation === 'Generate .env.example') {
      const exampleLines = analysis.entries.map((entry) => {
        if (entry.type !== 'var') return entry.raw;
        return `${entry.key}=your_${entry.key.toLowerCase()}_here`;
      });
      return formatNotices(analysis) + exampleLines.join('\n');
    }

    if (operation !== 'Format & Detect Duplicates') {
      throw new Error(`Invalid .env operation: ${operation}`);
    }

    return formatNotices(analysis) + serializeEnvEntries(analysis.entries);
  },
};
