/**
 * SQL Formatter Tool
 * Beautifies and indents SQL queries across standard and specific dialects.
 * Supports PostgreSQL, MySQL, SQLite, and Standard SQL.
 * NEVER connects to any database or executes queries.
 */

import { format as formatSql } from 'sql-formatter';

export const sqlFormatterTool = {
  id: 'sql-formatter',
  name: 'SQL Formatter',
  category: 'Formatters',
  symbol: 'SQL',
  desc: 'Format and indent SQL queries across PostgreSQL, MySQL, SQLite, and Standard SQL.',
  actions: ['Format SQL'],
  example: `SELECT u.id,u.username,p.title,count(c.id) AS comment_count FROM users u INNER JOIN posts p ON p.author_id=u.id LEFT JOIN comments c ON c.post_id=p.id WHERE u.status='active' AND p.published_at>=NOW()-INTERVAL '30 days' GROUP BY u.id,u.username,p.title HAVING count(c.id)>5 ORDER BY comment_count DESC LIMIT 20;`,
  options: [
    {
      id: 'language',
      label: 'SQL Dialect',
      type: 'select',
      choices: ['sql', 'postgresql', 'mysql', 'sqlite', 'mariadb'],
      default: 'sql',
    },
    {
      id: 'keywordCase',
      label: 'Keyword Case',
      type: 'select',
      choices: ['upper', 'lower', 'preserve'],
      default: 'upper',
    },
    {
      id: 'tabWidth',
      label: 'Indent Spaces',
      type: 'select',
      choices: ['2', '4'],
      default: '2',
    },
  ],
  run: (input, action = 'Format SQL', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter SQL query to format.');
    }

    const language = options.language || 'sql';
    const keywordCase = options.keywordCase || 'upper';
    const tabWidth = Number(options.tabWidth || 2);

    try {
      return formatSql(input, {
        language,
        keywordCase,
        tabWidth,
      });
    } catch (err) {
      throw new Error(`SQL Formatting Error: ${err.message}`);
    }
  },
};
