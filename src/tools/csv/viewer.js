/**
 * CSV Viewer Tool
 * Parses and indexes CSV data for interactive table display, sorting, search,
 * row counts, and filtered export.
 */

import Papa from 'papaparse';

export const csvViewerTool = {
  id: 'csv-viewer',
  name: 'CSV Viewer',
  category: 'CSV',
  symbol: '▦',
  desc: 'Interactive tabular data viewer with column sorting, searching, and pagination.',
  actions: ['View Table'],
  example: `ID,Tool Name,Category,Status,Speed\n01,JSON Formatter,JSON,Active,Fast\n02,YAML to JSON,Data Conversion,Active,Fast\n03,JSON Schema,JSON,Active,Medium\n04,CSV to JSON,Data Conversion,Active,Fast\n05,JSON Diff,JSON,Active,Medium`,
  options: [
    {
      id: 'delimiter',
      label: 'Delimiter',
      type: 'select',
      choices: ['Auto', ',', ';', 'Tab', '|'],
      default: 'Auto',
    },
  ],
  run: (input, action, options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter CSV data to view.');
    }

    const cleanInput = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
    let delimiter = '';
    if (options.delimiter && options.delimiter !== 'Auto') {
      delimiter = options.delimiter === 'Tab' ? '\t' : options.delimiter;
    }

    const parsed = Papa.parse(cleanInput, {
      delimiter,
      header: true,
      skipEmptyLines: true,
    });

    if (parsed.errors && parsed.errors.length > 0) {
      const err = parsed.errors[0];
      throw new Error(
        `CSV Viewer Error at row ${err.row ?? 1}: ${err.message}`,
      );
    }

    return JSON.stringify(
      {
        totalRows: parsed.data.length,
        columns: parsed.meta.fields || [],
        preview: parsed.data.slice(0, 100),
      },
      null,
      2,
    );
  },
};
