/**
 * CSV to JSON Conversion Tool
 * Parses CSV into JSON with header detection, custom delimiter,
 * multiline field support, BOM removal, and string preservation.
 */

import Papa from 'papaparse';

export const csvToJsonTool = {
  id: 'csv-to-json',
  name: 'CSV to JSON',
  category: 'Data Conversion',
  symbol: 'CSV➔',
  desc: 'Parse CSV tabular data into structured JSON with header detection and string preservation.',
  actions: ['Convert'],
  example: `id,name,role,active\n1,"Gupta, A.",Engineer,true\n2,"Doe, J.",Architect,false\n007,"Bond, J.",Specialist,true`,
  options: [
    {
      id: 'dynamicTyping',
      label: 'Auto-convert numbers & booleans',
      type: 'checkbox',
      default: false,
      hint: 'Disabled by default to preserve leading zeros (e.g. "007") and numeric precision.',
    },
    {
      id: 'header',
      label: 'First row is header',
      type: 'checkbox',
      default: true,
    },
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
      throw new Error('Input is empty. Enter CSV to convert.');
    }

    // Strip UTF-8 BOM if present
    const cleanInput = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;

    let delimiter = '';
    if (options.delimiter && options.delimiter !== 'Auto') {
      delimiter = options.delimiter === 'Tab' ? '\t' : options.delimiter;
    }

    const dynamicTyping = Boolean(options.dynamicTyping);
    const header = options.header !== false;

    const result = Papa.parse(cleanInput, {
      header,
      delimiter,
      dynamicTyping,
      skipEmptyLines: true,
    });

    if (result.errors && result.errors.length > 0) {
      const firstErr = result.errors[0];
      throw new Error(
        `CSV Parsing Error at row ${firstErr.row ?? 'unknown'}: ${firstErr.message}`,
      );
    }

    return JSON.stringify(result.data, null, 2);
  },
};
