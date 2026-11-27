/**
 * JSONPath Tester Tool
 * Uses JSONPath Plus with eval disabled to safely query JSON without unsafe script execution.
 */

import { JSONPath } from 'jsonpath-plus';

export const jsonPathTool = {
  id: 'jsonpath',
  name: 'JSONPath Tester',
  category: 'JSON',
  symbol: '$.',
  desc: 'Query and extract structured data using standard JSONPath expressions safely.',
  actions: ['Query'],
  example: JSON.stringify(
    {
      path: '$.store.book[*].author',
      json: {
        store: {
          book: [
            {
              title: 'The Pragmatic Programmer',
              author: 'Andy Hunt',
              price: 42.0,
            },
            { title: 'Clean Code', author: 'Robert C. Martin', price: 38.5 },
          ],
        },
      },
    },
    null,
    2,
  ),
  run: (input, action, customPath) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter JSON to query.');
    }

    let jsonTarget = null;
    let pathExpr = customPath;

    if (!pathExpr) {
      const parsed = JSON.parse(input);
      if (
        parsed &&
        typeof parsed === 'object' &&
        'path' in parsed &&
        'json' in parsed
      ) {
        pathExpr = parsed.path;
        jsonTarget = parsed.json;
      } else {
        jsonTarget = parsed;
        pathExpr = '$..*'; // Default wildcard query
      }
    } else {
      jsonTarget = JSON.parse(input);
    }

    if (!pathExpr || typeof pathExpr !== 'string') {
      throw new Error(
        'Invalid JSONPath expression. Please specify a path string (e.g. "$.items[*]").',
      );
    }

    try {
      const results = JSONPath({
        path: pathExpr,
        json: jsonTarget,
        eval: false, // Strict: Prevent arbitrary script evaluation
      });

      return JSON.stringify(
        {
          path: pathExpr,
          count: results.length,
          matches: results,
        },
        null,
        2,
      );
    } catch (err) {
      throw new Error(`JSONPath Error: ${err.message}`);
    }
  },
};
