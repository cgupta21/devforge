/**
 * Mock Data Generator Tool
 * Generates deterministic synthetic fixtures from a schema. The seeded PRNG is
 * reproducible and is not cryptographically secure. Supported outputs are a
 * JSON array, formula-sanitized CSV, or escaped SQL INSERT statements.
 */

const MAX_COUNT = 100;
const MAX_FIELDS = 20;
const MAX_NESTED_FIELDS = 10;
const MAX_STRING_LENGTH = 64;
const MAX_ARRAY_LENGTH = 10;
const MAX_ENUM_VALUES = 20;
const FIELD_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const STRING_ALPHABET =
  'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const HEX_ALPHABET = '0123456789abcdef';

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
const SIMPLE_TYPES = new Set([
  'id',
  'firstName',
  'lastName',
  'email',
  'username',
  'city',
  'address',
  'phone',
  'date',
  'boolean',
  'integer',
  'uuid',
  'null',
]);

// Simple pseudo-random number generator for reproducible seeded generation.
function createPrng(seedStr = 'devforge-default-seed') {
  let h = 0x811c9dc5;
  const seed = String(seedStr);
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateCount(count) {
  if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
    throw new Error(`Count must be an integer from 1 to ${MAX_COUNT}.`);
  }
  return count;
}

function requireInteger(value, label, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${label} must be an integer from ${min} to ${max}.`);
  }
  return value;
}

function normalizeDescriptor(raw, field, depth = 0) {
  if (typeof raw === 'string') {
    const stringMatch = /^string:(\d+)$/.exec(raw);
    if (stringMatch) {
      return {
        type: 'string',
        length: requireInteger(
          Number(stringMatch[1]),
          `String length for ${field}`,
          0,
          MAX_STRING_LENGTH,
        ),
      };
    }
    if (!SIMPLE_TYPES.has(raw) && raw !== 'string') {
      throw new Error(`Unsupported field type "${raw}" for "${field}".`);
    }
    if (raw === 'string') return { type: 'string', length: 8 };
    if (raw === 'integer') return { type: 'integer', min: 1, max: 1000 };
    return { type: raw };
  }

  if (!isPlainObject(raw)) {
    throw new Error(`Field "${field}" must use a type name or descriptor.`);
  }
  if (typeof raw.type !== 'string') {
    throw new Error(`Field "${field}" requires a text type.`);
  }

  const type = raw.type;

  if (type === 'string') {
    return {
      type,
      length: requireInteger(
        raw.length === undefined ? 8 : raw.length,
        `String length for ${field}`,
        0,
        MAX_STRING_LENGTH,
      ),
    };
  }

  if (type === 'integer') {
    const min = requireInteger(
      raw.min === undefined ? 1 : raw.min,
      `Minimum for ${field}`,
      -1000000,
      1000000,
    );
    const max = requireInteger(
      raw.max === undefined ? 1000 : raw.max,
      `Maximum for ${field}`,
      -1000000,
      1000000,
    );
    if (min > max) throw new Error(`Minimum for ${field} exceeds its maximum.`);
    return { type, min, max };
  }

  if (SIMPLE_TYPES.has(type)) {
    return { type };
  }

  if (type === 'enum') {
    if (
      !Array.isArray(raw.values) ||
      raw.values.length < 1 ||
      raw.values.length > MAX_ENUM_VALUES ||
      !raw.values.every((value) => typeof value === 'string')
    ) {
      throw new Error(
        `Enum "${field}" needs 1 to ${MAX_ENUM_VALUES} text values.`,
      );
    }
    return { type, values: [...raw.values] };
  }

  if (type === 'array') {
    if (depth >= 2) {
      throw new Error(`Nested containers are not supported in "${field}".`);
    }
    const length = requireInteger(
      raw.length === undefined ? 2 : raw.length,
      `Array length for ${field}`,
      0,
      MAX_ARRAY_LENGTH,
    );
    if (raw.items === undefined) {
      throw new Error(`Array "${field}" requires an items descriptor.`);
    }
    return {
      type,
      length,
      items: normalizeDescriptor(raw.items, `${field} item`, depth + 1),
    };
  }

  if (type === 'nested') {
    if (depth >= 2) {
      throw new Error(`Nested containers are not supported in "${field}".`);
    }
    return { type, schema: normalizeSchema(raw.schema, field, depth + 1) };
  }

  throw new Error(`Unsupported field type "${type}" for "${field}".`);
}

function normalizeSchema(schema, label, depth = 0) {
  if (!isPlainObject(schema)) {
    throw new Error(`${label} must be a JSON object of field definitions.`);
  }
  const keys = Object.keys(schema);
  const limit = depth ? MAX_NESTED_FIELDS : MAX_FIELDS;
  if (keys.length > limit) {
    throw new Error(`${label} supports at most ${limit} fields.`);
  }

  const fields = {};
  let firstNameDescriptor = null;
  for (const key of keys) {
    if (!FIELD_NAME_RE.test(key)) {
      throw new Error(
        `Field name "${key}" must be an ASCII identifier starting with a letter or underscore.`,
      );
    }
    const descriptor = normalizeDescriptor(schema[key], key, depth);
    fields[key] = descriptor;
    if (descriptor.type === 'firstName' && !firstNameDescriptor) {
      firstNameDescriptor = descriptor;
    }
  }
  return { keys, fields, firstNameDescriptor };
}

function pick(list, prng) {
  return list[Math.floor(prng() * list.length)];
}

function generateFirstName(descriptor, prng) {
  return descriptor && descriptor.type === 'firstName'
    ? pick(FIRST_NAMES, prng)
    : 'user';
}

function randomString(length, prng) {
  let text = '';
  for (let i = 0; i < length; i++) {
    text += STRING_ALPHABET[Math.floor(prng() * STRING_ALPHABET.length)];
  }
  return text;
}

function randomUuid(prng) {
  let hex = '';
  for (let i = 0; i < 32; i++) {
    hex += HEX_ALPHABET[Math.floor(prng() * HEX_ALPHABET.length)];
  }
  hex = `${hex.slice(0, 12)}4${hex.slice(13, 16)}${((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)}${hex.slice(17)}`;
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function generateValue(descriptor, prng, rowIndex, firstNameValue, depth = 0) {
  switch (descriptor.type) {
    case 'id':
      return rowIndex;
    case 'firstName':
      return firstNameValue || 'user';
    case 'lastName':
      return pick(LAST_NAMES, prng);
    case 'email':
      return `${String(firstNameValue || 'user').toLowerCase()}${rowIndex}@example.com`;
    case 'username':
      return `${String(firstNameValue || 'user').toLowerCase()}${rowIndex}`;
    case 'city':
      return pick(CITIES, prng);
    case 'address':
      return `${rowIndex} ${pick(CITIES, prng)} Mock Road`;
    case 'phone':
      return `+1-555-${String(1000 + (rowIndex % 9000)).padStart(4, '0')}`;
    case 'date':
      return new Date(Date.UTC(2024, 0, 1 + Math.floor(prng() * 731)))
        .toISOString()
        .slice(0, 10);
    case 'boolean':
      return prng() > 0.5;
    case 'integer':
      return (
        descriptor.min +
        Math.floor(prng() * (descriptor.max - descriptor.min + 1))
      );
    case 'uuid':
      return randomUuid(prng);
    case 'null':
      return null;
    case 'string':
      return randomString(descriptor.length, prng);
    case 'enum':
      return pick(descriptor.values, prng);
    case 'array': {
      const values = [];
      for (let i = 0; i < descriptor.length; i++) {
        values.push(
          generateValue(
            descriptor.items,
            prng,
            rowIndex,
            firstNameValue,
            depth + 1,
          ),
        );
      }
      return values;
    }
    case 'nested': {
      const nested = descriptor.schema;
      const nestedFirst = generateFirstName(nested.firstNameDescriptor, prng);
      const row = {};
      for (const key of nested.keys) {
        row[key] = generateValue(
          nested.fields[key],
          prng,
          rowIndex,
          nestedFirst,
          depth + 1,
        );
      }
      return row;
    }
    default:
      throw new Error(`Unsupported field type "${descriptor.type}".`);
  }
}

/**
 * Generates N deterministic synthetic records based on a validated schema.
 */
export function generateMockRecords(schema, count = 10, seed = 'test-seed') {
  const normalized = normalizeSchema(schema, 'Schema');
  validateCount(count);
  const prng = createPrng(seed);
  const records = [];

  for (let i = 1; i <= count; i++) {
    const firstNameValue = normalized.firstNameDescriptor
      ? pick(FIRST_NAMES, prng)
      : 'user';
    const row = {};
    for (const key of normalized.keys) {
      row[key] = generateValue(normalized.fields[key], prng, i, firstNameValue);
    }
    records.push(row);
  }
  return records;
}

function serializeCell(value) {
  let text;
  if (value === null || value === undefined) text = '';
  else if (typeof value === 'object') text = JSON.stringify(value);
  else text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function serializeSqlValue(value) {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  const text =
    typeof value === 'object' ? JSON.stringify(value) : String(value);
  return `'${text.replace(/'/g, "''")}'`;
}

export const mockDataTool = {
  id: 'mock-data-generator',
  name: 'Mock Data Generator',
  category: 'Testing',
  symbol: '🎲📊',
  desc: 'Generate reproducible synthetic fixtures with a seeded non-cryptographic PRNG, exporting as JSON, formula-sanitized CSV or escaped SQL.',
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
      hint: 'Deterministic seeded pseudo-random data; not cryptographically secure.',
    },
  ],
  run: (input, action = 'Generate Data', options = {}) => {
    const formats = new Set([
      'JSON Array',
      'CSV (Sanitized)',
      'SQL INSERT Statements',
    ]);
    const format = options.format === undefined ? 'JSON Array' : options.format;
    if (!formats.has(format)) {
      throw new Error('Choose a supported export format.');
    }

    let count = 5;
    let seed = 'devforge-seed';
    let schema = {
      id: 'id',
      firstName: 'firstName',
      lastName: 'lastName',
      email: 'email',
      active: 'boolean',
    };

    if (typeof input === 'string' && input.trim()) {
      let parsed;
      try {
        parsed = JSON.parse(input);
      } catch {
        throw new Error(
          'Input must be a valid JSON configuration containing schema and count.',
        );
      }
      if (!isPlainObject(parsed)) {
        throw new Error('Configuration must be a JSON object.');
      }
      if ('count' in parsed) count = validateCount(parsed.count);
      if ('seed' in parsed) {
        if (typeof parsed.seed !== 'string' || !parsed.seed) {
          throw new Error('Seed must be a non-empty string.');
        }
        seed = parsed.seed;
      }
      if ('schema' in parsed) schema = parsed.schema;
    } else if (input !== undefined && input !== null && input !== '') {
      throw new Error('Configuration must be a JSON object.');
    }

    const records = generateMockRecords(schema, count, seed);
    const headers = Object.keys(normalizeSchema(schema, 'Schema').fields);

    if (format === 'JSON Array') {
      return JSON.stringify(records, null, 2);
    }

    if (format === 'CSV (Sanitized)') {
      return [
        headers.join(','),
        ...records.map((row) =>
          headers.map((header) => serializeCell(row[header])).join(','),
        ),
      ].join('\n');
    }

    return records
      .map(
        (row) =>
          `INSERT INTO mock_table (${headers.join(', ')}) VALUES (${headers
            .map((header) => serializeSqlValue(row[header]))
            .join(', ')});`,
      )
      .join('\n');
  },
};
