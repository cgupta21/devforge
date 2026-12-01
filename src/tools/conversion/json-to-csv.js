/**
 * JSON to CSV Conversion Tool
 * Converts arrays of objects into formatted CSV with formula injection protection,
 * customizable delimiters, header options, and nested object flattening.
 */

import Papa from 'papaparse';
import { sanitizeCsvCell } from '../../core/validation.js';

function serializeNestedValues(row) {
  const result = {};
  for (const [key, value] of Object.entries(row)) {
    result[key] =
      value !== null && typeof value === 'object'
        ? JSON.stringify(value)
        : value;
  }
  return result;
}

export function flattenObject(obj, prefix = '') {
  const result = {};
  for (const key of Object.keys(obj)) {
    const propName = prefix ? `${prefix}.${key}` : key;
    const val = obj[key];
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      Object.assign(result, flattenObject(val, propName));
    } else if (Array.isArray(val)) {
      result[propName] = JSON.stringify(val);
    } else {
      result[propName] = val;
    }
  }
  return result;
}

export const jsonToCsvTool = {
  id: 'json-to-csv',
  name: 'JSON to CSV',
  category: 'Data Conversion',
  symbol: '➔CSV',
  desc: 'Convert JSON arrays or objects to CSV with spreadsheet formula injection protection.',
  actions: ['Convert'],
  example: JSON.stringify(
    [
      { id: 1, name: 'DevForge', category: 'DevTools', downloads: 12000 },
      { id: 2, name: 'WorkerUnit', category: 'Automation', downloads: 8500 },
      { id: 3, name: 'AnvilCore', category: 'Security', downloads: 4300 },
    ],
    null,
    2,
  ),
  options: [
    {
      id: 'delimiter',
      label: 'Delimiter',
      type: 'select',
      choices: [',', ';', 'Tab', '|'],
      default: ',',
    },
    {
      id: 'sanitize',
      label: 'Prevent Formula Injection',
      type: 'checkbox',
      default: true,
      hint: "Prepends ' to cells starting with =, +, -, @ to prevent spreadsheet command execution.",
    },
    {
      id: 'flatten',
      label: 'Flatten Nested Objects',
      type: 'checkbox',
      default: true,
    },
  ],
  run: (input, action, options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter JSON to convert.');
    }

    let parsed = JSON.parse(input);
    if (!Array.isArray(parsed)) {
      if (typeof parsed === 'object' && parsed !== null) {
        parsed = [parsed];
      } else {
        throw new Error('Input must be a JSON array or object.');
      }
    }

    const shouldFlatten = options.flatten !== false;
    const shouldSanitize = options.sanitize !== false;
    let delimiter = options.delimiter || ',';
    if (delimiter === 'Tab') delimiter = '\t';

    const processedData = parsed.map((row) => {
      if (typeof row !== 'object' || row === null) {
        return { value: row };
      }
      const normalized = shouldFlatten
        ? flattenObject(row)
        : serializeNestedValues(row);
      if (!shouldSanitize) return normalized;

      const sanitizedRow = {};
      for (const [k, v] of Object.entries(normalized)) {
        sanitizedRow[k] = sanitizeCsvCell(v);
      }
      return sanitizedRow;
    });

    return Papa.unparse(processedData, {
      delimiter,
      header: true,
      quotes: false,
    });
  },
};
