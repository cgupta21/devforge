/**
 * JSON Validator Tool
 * Validates JSON syntax, finds line and column numbers on error,
 * highlights problematic lines, checks for IEEE 754 precision loss,
 * and supports all valid JSON root types.
 */

import { checkJsonLargeIntegers } from '../../core/validation.js';

export function findJsonErrorDetails(input, error) {
  const message = error.message || 'Invalid JSON syntax';
  let line = 1;
  let column = 1;
  let position = -1;

  // Try extracting position from message (e.g. "at position 42")
  const posMatch = message.match(/at position (\d+)/i);
  if (posMatch) {
    position = parseInt(posMatch[1], 10);
  } else {
    // Try line and column from message (e.g. "line 2 column 5")
    const lineColMatch = message.match(/line (\d+) column (\d+)/i);
    if (lineColMatch) {
      line = parseInt(lineColMatch[1], 10);
      column = parseInt(lineColMatch[2], 10);
    }
  }

  if (position >= 0) {
    const textUpToPos = input.slice(0, position);
    const lines = textUpToPos.split('\n');
    line = lines.length;
    column = lines[lines.length - 1].length + 1;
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
