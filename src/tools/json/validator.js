/**
 * JSON Validator Tool
 * Validates JSON syntax, finds line and column numbers on error,
 * highlights problematic lines, checks for IEEE 754 precision loss,
 * and supports all valid JSON root types.
 */

import { checkJsonLargeIntegers } from '../../core/validation.js';

function positionFromOffset(input, position) {
  const safe = Math.max(0, Math.min(position, input.length));
  const textUpToPos = input.slice(0, safe);
  const lines = textUpToPos.split('\n');
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

function findExtraContentPosition(input) {
  let inString = false;
  let escape = false;
  const stack = [];
  let rootComplete = false;
  let rootEnd = -1;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{' || ch === '[') {
      stack.push(ch);
      continue;
    }
    if (ch === '}' || ch === ']') {
      if (stack.length) stack.pop();
      if (stack.length === 0) {
        rootComplete = true;
        rootEnd = i + 1;
        break;
      }
      continue;
    }
    if (stack.length === 0) {
      if (/\s/.test(ch)) continue;
      // primitive root: number, true, false, null
      const rest = input.slice(i);
      const prim = rest.match(
        /^(?:-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/,
      );
      if (prim) {
        rootComplete = true;
        rootEnd = i + prim[0].length;
        break;
      }
    }
  }

  if (!rootComplete) return -1;
  const tail = input.slice(rootEnd);
  const m = tail.match(/\S/);
  return m ? rootEnd + m.index : -1;
}

function findTrailingCommaPosition(input) {
  let inString = false;
  let escape = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < input.length && /\s/.test(input[j])) j++;
      if (input[j] === '}' || input[j] === ']') return j;
    }
  }
  return -1;
}

function findFallbackPosition(input, message) {
  const lower = (message || '').toLowerCase();
  if (
    lower.includes('property name must be a string literal') ||
    lower.includes('expected double-quoted property name') ||
    lower.includes('expected property name') ||
    /unexpected token\s*['"`]?\}/i.test(message || '') ||
    /unexpected token\s*['"`]?\]/i.test(message || '')
  ) {
    const pos = findTrailingCommaPosition(input);
    if (pos >= 0) return pos;
  }
  if (
    lower.includes('unable to parse json string') ||
    lower.includes('unexpected non-whitespace character after json') ||
    lower.includes('unexpected non-whitespace character after json data')
  ) {
    return findExtraContentPosition(input);
  }
  return -1;
}

export function findJsonErrorDetails(input, error) {
  const message = error.message || 'Invalid JSON syntax';
  let line = 1;
  let column = 1;
  let position = -1;
  let hasExplicitPosition = false;

  // Try extracting position from message (e.g. "at position 42")
  const posMatch = message.match(/at position (\d+)/i);
  if (posMatch) {
    position = parseInt(posMatch[1], 10);
    hasExplicitPosition = true;
  } else {
    // Try line and column from message (e.g. "line 2 column 5")
    const lineColMatch = message.match(/line (\d+) column (\d+)/i);
    if (lineColMatch) {
      line = parseInt(lineColMatch[1], 10);
      column = parseInt(lineColMatch[2], 10);
      hasExplicitPosition = true;
    }
  }

  if (!hasExplicitPosition) {
    const fallback = findFallbackPosition(input, message);
    if (fallback >= 0) {
      position = fallback;
      hasExplicitPosition = true;
    }
  }

  if (position >= 0) {
    const loc = positionFromOffset(input, position);
    line = loc.line;
    column = loc.column;
  }

  // Generate code excerpt
  const allLines = input.split('\n');
  const errorLineContent = allLines[line - 1] || '';
  const caretPadding = ' '.repeat(Math.max(0, column - 1));
  const excerpt = `${line} | ${errorLineContent}\n    ${caretPadding}^`;

  return {
    valid: false,
    message,
    line,
    column,
    excerpt,
  };
}

export const jsonValidatorTool = {
  id: 'json-validator',
  name: 'JSON Validator',
  category: 'JSON',
  symbol: '✓',
  desc: 'Validate JSON syntax with detailed line/column error reporting and precision checks.',
  actions: ['Validate'],
  example: '{\n  "name": "DevForge",\n  "status": "ready",\n  "valid": true\n}',
  run: (input) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter JSON to validate.');
    }

    try {
      const parsed = JSON.parse(input);
      let typeDesc = typeof parsed;
      if (parsed === null) typeDesc = 'null';
      else if (Array.isArray(parsed))
        typeDesc = `Array (${parsed.length} items)`;
      else if (typeof parsed === 'object')
        typeDesc = `Object (${Object.keys(parsed).length} keys)`;

      const precision = checkJsonLargeIntegers(input);

      return JSON.stringify(
        {
          valid: true,
          status: 'Valid JSON',
          rootType: typeDesc,
          sizeBytes: new TextEncoder().encode(input).length,
          characterCount: input.length,
          lineCount: input.split('\n').length,
          precisionWarning: precision ? precision.warning : null,
        },
        null,
        2,
      );
    } catch (err) {
      const details = findJsonErrorDetails(input, err);
      throw new Error(
        `JSON Syntax Error at line ${details.line}, col ${details.column}:\n${details.message}\n\n${details.excerpt}`,
      );
    }
  },
};
