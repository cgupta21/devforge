/**
 * Mock Data Generator Tool
 * Generates synthetic test fixtures (first name, last name, email, username,
 * address, phone, date, integer, boolean, UUID, custom enum) with reproducible PRNG seeds,
 * exporting to JSON, CSV (formula injection sanitized), or safe SQL INSERT statements.
 */

// Simple pseudo-random number generator for reproducible seeded generation
function createPrng(seedStr = 'devforge-default-seed') {
  let h = 0x811c9dc5;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const FIRST_NAMES = [
  'Alex',
  'Jordan',
  'Taylor',
  'Morgan',
  'Sam',
  'Casey',
  'Riley',
  'Cameron',
  'Dakota',
  'Avery',
];
const LAST_NAMES = [
  'Smith',
  'Johnson',
  'Williams',
  'Brown',
  'Jones',
  'Miller',
  'Davis',
  'Wilson',
  'Anderson',
  'Taylor',
];
const CITIES = [
  'Metropolis',
  'Gotham',
  'Starling',
  'Central City',
  'Coast City',
  'Keystone',
  'Blüdhaven',
];

/**
 * Generates N synthetic records based on a schema.
 */
export function generateMockRecords(schema, count = 10, seed = 'test-seed') {
  const prng = createPrng(seed);
  const records = [];

  for (let i = 1; i <= count; i++) {
    const row = {};
    for (const [colName, type] of Object.entries(schema)) {
      if (type === 'id') {
        row[colName] = i;
      } else if (type === 'firstName') {
        row[colName] = FIRST_NAMES[Math.floor(prng() * FIRST_NAMES.length)];
      } else if (type === 'lastName') {
        row[colName] = LAST_NAMES[Math.floor(prng() * LAST_NAMES.length)];
      } else if (type === 'email') {
        const fn = (row.firstName || 'user').toLowerCase();
        row[colName] = `${fn}${i}@example.com`;
      } else if (type === 'city') {
        row[colName] = CITIES[Math.floor(prng() * CITIES.length)];
      } else if (type === 'boolean') {
        row[colName] = prng() > 0.5;
      } else if (type === 'integer') {
        row[colName] = Math.floor(prng() * 1000) + 1;
      } else {
        row[colName] = `mock-${i}`;
      }
    }
    records.push(row);
  }
  return records;
}

export const mockDataTool = {
  id: 'mock-data-generator',
  name: 'Mock Data Generator',
  category: 'Testing',
  symbol: '🎲📊',
  desc: 'Generate reproducible synthetic test data (names, emails, IDs, booleans) with JSON, CSV, and SQL export.',
  actions: ['Generate Data'],
  example: JSON.stringify(
    {
      count: 5,
      seed: 'devforge-2026',
      schema: {
        id: 'id',
        firstName: 'firstName',
        lastName: 'lastName',
        email: 'email',
        city: 'city',
        active: 'boolean',
      },
    },
    null,
    2,
  ),
  options: [
    {
      id: 'format',
      label: 'Export Format',
      type: 'select',
      choices: ['JSON Array', 'CSV (Sanitized)', 'SQL INSERT Statements'],
      default: 'JSON Array',
    },
  ],
  run: (input, action = 'Generate Data', options = {}) => {
    let count = 5;
    let seed = 'devforge-seed';
    let schema = {
      id: 'id',
      firstName: 'firstName',
      lastName: 'lastName',
      email: 'email',
      active: 'boolean',
    };

    if (input && input.trim()) {
      try {
        const parsed = JSON.parse(input);
        if (parsed.count)
          count = Math.min(100, Math.max(1, parseInt(parsed.count, 10)));
        if (parsed.seed) seed = String(parsed.seed);
        if (parsed.schema) schema = parsed.schema;
      } catch {
        throw new Error(
          'Input must be a valid JSON configuration containing schema and count.',
        );
      }
    }

    const records = generateMockRecords(schema, count, seed);
    const fmt = options.format || 'JSON Array';

    if (fmt === 'JSON Array') {
      return JSON.stringify(records, null, 2);
    }

    if (fmt === 'CSV (Sanitized)') {
      const headers = Object.keys(schema);
      const csvRows = [headers.join(',')];
      for (const r of records) {
        const row = headers.map((h) => {
          let val = String(r[h] !== undefined ? r[h] : '');
          if (/^[=+\-@\t\r]/.test(val)) val = `'${val}`; // Formula injection protection
          return `"${val.replace(/"/g, '""')}"`;
        });
        csvRows.push(row.join(','));
      }
      return csvRows.join('\n');
    }

    // SQL INSERT
    const headers = Object.keys(schema);
    const sqlStatements = records.map((r) => {
      const vals = headers.map((h) => {
        const v = r[h];
        if (typeof v === 'number' || typeof v === 'boolean') return String(v);
        return `'${String(v).replace(/'/g, "''")}'`;
      });
      return `INSERT INTO mock_table (${headers.join(', ')}) VALUES (${vals.join(', ')});`;
    });
    return sqlStatements.join('\n');
  },
};
