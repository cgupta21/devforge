/**
 * Code Statistics Tool
 * Analyzes source code metrics across JavaScript, TypeScript, HTML, CSS,
 * Python, Java, C, C++, and SQL.
 * Calculates total lines, blank lines, comments, code lines, character count,
 * file size, longest line, and average line length.
 *
 * NOTE: Comment detection uses regex-based heuristic analysis and is not a full language parser.
 */

import { formatBytes } from '../../core/file-utils.js';

export function analyzeCodeMetrics(sourceCode, language = 'javascript') {
  if (!sourceCode) {
    throw new Error('Source code cannot be empty.');
  }

  const lines = sourceCode.split('\n');
  const totalLines = lines.length;
  const charCount = sourceCode.length;
  const byteCount = new TextEncoder().encode(sourceCode).length;

  let blankLines = 0;
  let commentLines = 0;
  let codeLines = 0;
  let longestLine = 0;
  let totalLineLength = 0;

  const lang = language.toLowerCase();
  let inBlockComment = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    totalLineLength += rawLine.length;
    if (rawLine.length > longestLine) {
      longestLine = rawLine.length;
    }

    if (trimmed.length === 0) {
      blankLines++;
      continue;
    }

    // Language specific comment heuristics
    if (lang === 'python') {
      if (trimmed.startsWith('#')) {
        commentLines++;
        continue;
      }
    } else if (lang === 'html' || lang === 'xml') {
      if (trimmed.startsWith('<!--') && trimmed.endsWith('-->')) {
        commentLines++;
        continue;
      }
      if (trimmed.startsWith('<!--')) {
        inBlockComment = true;
        commentLines++;
        continue;
      }
      if (inBlockComment) {
        commentLines++;
        if (trimmed.includes('-->')) inBlockComment = false;
        continue;
      }
    } else if (lang === 'sql') {
      if (trimmed.startsWith('--')) {
        commentLines++;
        continue;
      }
      if (trimmed.startsWith('/*') && trimmed.endsWith('*/')) {
        commentLines++;
        continue;
      }
      if (trimmed.startsWith('/*')) {
        inBlockComment = true;
        commentLines++;
        continue;
      }
      if (inBlockComment) {
        commentLines++;
        if (trimmed.includes('*/')) inBlockComment = false;
        continue;
      }
    } else {
      // JS, TS, Java, C, C++, CSS
      if (trimmed.startsWith('//')) {
        commentLines++;
        continue;
      }
      if (trimmed.startsWith('/*') && trimmed.endsWith('*/')) {
        commentLines++;
        continue;
      }
      if (trimmed.startsWith('/*') || trimmed.startsWith('/**')) {
        inBlockComment = true;
        commentLines++;
        continue;
      }
      if (inBlockComment) {
        commentLines++;
        if (trimmed.includes('*/')) inBlockComment = false;
        continue;
      }
    }

    codeLines++;
  }

  const avgLineLength =
    totalLines > 0 ? (totalLineLength / totalLines).toFixed(1) : '0.0';

  return {
    language: language.toUpperCase(),
    lines: {
      total: totalLines,
      code: codeLines,
      comments: commentLines,
      blank: blankLines,
    },
    lineMetrics: {
      longestLine,
      averageLineLength: Number(avgLineLength),
    },
    sizes: {
      characters: charCount,
      bytes: byteCount,
      formattedSize: formatBytes(byteCount),
    },
    heuristicDisclaimer:
      'Comment lines are evaluated using regex heuristic patterns and may differ from compiler AST parses.',
  };
}

export const codeStatsTool = {
  id: 'code-stats',
  name: 'Code Statistics',
  category: 'Analysis',
  symbol: 'LOC#',
  desc: 'Count total lines, code lines, comments, blanks, longest line, and average length.',
  actions: ['Analyze Code'],
  example: `/**\n * Server controller\n */\nimport http from 'node:http';\n\n// Create HTTP listener\nconst server = http.createServer((req, res) => {\n  res.writeHead(200, { 'Content-Type': 'application/json' });\n  res.end(JSON.stringify({ status: 'ok' }));\n});\n\nserver.listen(3000);`,
  options: [
    {
      id: 'language',
      label: 'Source Language',
      type: 'select',
      choices: [
        'JavaScript',
        'TypeScript',
        'HTML',
        'CSS',
        'Python',
        'Java',
        'C',
        'C++',
        'SQL',
      ],
      default: 'JavaScript',
    },
  ],
  run: (input, action = 'Analyze Code', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter source code to analyze.');
    }

    const language = options.language || 'JavaScript';
    const stats = analyzeCodeMetrics(input, language);
    return JSON.stringify(stats, null, 2);
  },
};
