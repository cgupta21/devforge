import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jsonSchemaTool } from '../src/tools/json/schema-validator.js';

const validate = (schema, data) =>
  JSON.parse(
    jsonSchemaTool.run(
      JSON.stringify(data),
      'Validate',
      JSON.stringify(schema),
    ),
  );

const validateSchemaText = (schemaText, data) =>
  JSON.parse(jsonSchemaTool.run(JSON.stringify(data), 'Validate', schemaText));

const assertState = (report, state, valid = false) => {
  assert.equal(report.state, state);
  assert.equal(report.valid, valid);
  if (state !== 'VALID') {
    assert.ok(report.errors.length > 0);
    assert.equal(report.errorCount, report.errors.length);
  }
};

test('JSON Schema mandatory regression fixtures never report VALID', () => {
  const fixtures = [
    [
      'additionalProperties false with extra property',
      {
        type: 'object',
        properties: { name: { type: 'string' } },
        additionalProperties: false,
      },
      { name: 'DevForge', unexpected: true },
      'INVALID',
    ],
    [
      'patternProperties mismatch',
      { type: 'object', patternProperties: { '^count_': { type: 'integer' } } },
      { count_items: 'wrong' },
      'INVALID',
    ],
    [
      'conditional violation',
      {
        if: {
          properties: { enabled: { const: true } },
          required: ['enabled'],
        },
        then: { required: ['value'] },
      },
      { enabled: true },
      'INVALID',
    ],
    [
      'contains failure',
      { type: 'array', contains: { type: 'integer' } },
      ['a', 'b'],
      'INVALID',
    ],
    [
      'malformed minLength',
      { type: 'string', minLength: '5' },
      'abcdef',
      'INVALID SCHEMA',
    ],
    ['false boolean schema', false, 42, 'INVALID'],
    [
      'local $ref type violation',
      {
        definitions: { count: { type: 'integer' } },
        $ref: '#/definitions/count',
      },
      'wrong',
      'INVALID',
    ],
    [
      'fictional remote $ref',
      {
        $schema: 'http://json-schema.org/draft-07/schema#',
        $ref: 'https://example.invalid/remote.json',
      },
      { a: 1 },
      'UNSUPPORTED SCHEMA',
    ],
  ];

  for (const [name, schema, data, expectedState] of fixtures) {
    const report = validate(schema, data);
    assertState(report, expectedState, false);
    assert.notEqual(report.state, 'VALID', name);
    assert.equal(report.valid, false, name);
  }
});

test('JSON Schema dialects are explicit and never silently reinterpreted', () => {
  const schema07 = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'string',
  };
  assertState(validate(schema07, 'DevForge'), 'VALID', true);
  assert.equal(
    validate(schema07, 'DevForge').draft,
    'JSON Schema Draft-07 (default)',
  );

  const schema2020 = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'number',
  };
  assertState(validate(schema2020, 42), 'VALID', true);
  assert.equal(validate(schema2020, 42).draft, 'JSON Schema Draft 2020-12');

  const absent = validate({ type: 'boolean' }, true);
  assertState(absent, 'VALID', true);
  assert.equal(absent.draft, 'JSON Schema Draft-07 (default)');

  assertState(
    validate({ $schema: 'https://example.invalid/draft', type: 'number' }, 1),
    'UNSUPPORTED SCHEMA',
  );
  assertState(
    validate(
      {
        $schema: 'https://json-schema.org/draft/2019-09/schema',
        type: 'number',
      },
      1,
    ),
    'UNSUPPORTED SCHEMA',
  );
  assertState(
    validate(
      { $schema: 'http://json-schema.org/draft-06/schema#', type: 'number' },
      1,
    ),
    'UNSUPPORTED SCHEMA',
  );
  assertState(validate({ $schema: 7, type: 'number' }, 1), 'INVALID SCHEMA');
});

test('JSON Schema draft-specific tuple and reference-sibling semantics differ', () => {
  const draft07Tuple = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'array',
    items: [{ type: 'string' }],
    additionalItems: false,
  };
  assertState(validate(draft07Tuple, ['ok', 2]), 'INVALID');

  const draft2020Prefix = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'array',
    prefixItems: [{ type: 'string' }],
  };
  assertState(validate(draft2020Prefix, ['ok']), 'VALID', true);

  assertState(
    validate(
      {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'array',
        items: [{ type: 'string' }],
      },
      ['ok'],
    ),
    'INVALID SCHEMA',
  );
  assertState(
    validate(
      {
        ...draft07Tuple,
        $schema: 'https://json-schema.org/draft/2020-12/schema',
      },
      ['ok'],
    ),
    'UNSUPPORTED SCHEMA',
  );

  const refBase = {
    definitions: { value: { type: 'string' } },
    $ref: '#/definitions/value',
    minLength: 5,
  };
  assertState(
    validate(
      { ...refBase, $schema: 'http://json-schema.org/draft-07/schema#' },
      'ab',
    ),
    'VALID',
    true,
  );
  assertState(
    validate(
      { ...refBase, $schema: 'https://json-schema.org/draft/2020-12/schema' },
      'ab',
    ),
    'INVALID',
  );
});

test('JSON Schema supported keyword matrix evaluates applicable constraints', () => {
  const fixtures = [
    [{ type: 'number' }, 'wrong', 'INVALID'],
    [{ enum: ['a', 'b'] }, 'c', 'INVALID'],
    [{ const: 'a' }, 'b', 'INVALID'],
    [
      { properties: { id: { type: 'integer' } }, required: ['id'] },
      {},
      'INVALID',
    ],
    [{ additionalProperties: { type: 'integer' } }, { extra: 'no' }, 'INVALID'],
    [{ propertyNames: { minLength: 5 } }, { ab: 1 }, 'INVALID'],
    [{ minProperties: 2 }, { a: 1 }, 'INVALID'],
    [{ maxProperties: 1 }, { a: 1, b: 2 }, 'INVALID'],
    [{ items: { type: 'integer' } }, ['1'], 'INVALID'],
    [{ minItems: 2 }, [1], 'INVALID'],
    [{ maxItems: 1 }, [1, 2], 'INVALID'],
    [{ uniqueItems: true }, [1, 1], 'INVALID'],
    [{ maximum: 5 }, 6, 'INVALID'],
    [{ minimum: 5 }, 4, 'INVALID'],
    [{ exclusiveMinimum: 5 }, 5, 'INVALID'],
    [{ exclusiveMaximum: 5 }, 5, 'INVALID'],
    [{ minLength: 2 }, 'a', 'INVALID'],
    [{ maxLength: 2 }, 'abc', 'INVALID'],
    [{ pattern: '^ok$' }, 'bad', 'INVALID'],
    [{ allOf: [{ type: 'string' }, { minLength: 3 }] }, 'ab', 'INVALID'],
    [{ anyOf: [{ type: 'number' }, { const: 'yes' }] }, 'no', 'INVALID'],
    [
      {
        oneOf: [{ type: 'string', minLength: 3 }, { type: 'string' }],
      },
      'abcd',
      'INVALID',
    ],
    [{ not: { type: 'string' } }, 'text', 'INVALID'],
    [{ if: { const: 1 }, else: { const: 2 } }, 3, 'INVALID'],
  ];

  for (const [schema, data, expectedState] of fixtures) {
    assertState(validate(schema, data), expectedState, false);
  }

  assertState(validate(true, 42), 'VALID', true);
  assertState(validate({ allOf: [{}, {}] }, 'anything'), 'VALID', true);
  assertState(
    validate(
      { oneOf: [{ type: 'string', minLength: 3 }, { type: 'string' }] },
      'ab',
    ),
    'VALID',
    true,
  );
});

test('JSON Schema malformed constraints and unsupported keywords fail closed', () => {
  const malformed = [
    { type: 'string', minLength: '5' },
    { type: 'string', maxLength: -1 },
    { type: 'number', minimum: '5' },
    { type: 'number', multipleOf: 0 },
    { type: 'string', pattern: '[' },
    { type: 'object', required: 'id' },
    { type: 'object', required: ['id', 'id'] },
    { type: 'object', properties: [] },
    { type: 'array', items: 3 },
    { type: 'unknown' },
    { enum: [] },
    { uniqueItems: 'true' },
    { $schema: 7, type: 'number' },
  ];
  for (const schema of malformed) {
    assertState(validate(schema, 'a'), 'INVALID SCHEMA');
  }

  const unsupported = [
    { format: 'email' },
    { unevaluatedProperties: false },
    { $id: 'https://example.invalid/root.json', type: 'string' },
    { 'x-custom-assertion': true },
    { dependentRequired: { a: ['b'] } },
    { minContains: 2, contains: { type: 'integer' } },
  ];
  for (const schema of unsupported) {
    assertState(validate(schema, 'not-an-email'), 'UNSUPPORTED SCHEMA');
  }

  const nestedError = validate(
    { type: 'object', properties: { id: { type: 'bogus' } } },
    {},
  );
  assertState(nestedError, 'INVALID SCHEMA');
  assert.match(nestedError.errors[0].message, /#\/properties\/id\/type/);

  const malformedJson = validateSchemaText('{"type":', 'a');
  assertState(malformedJson, 'INVALID SCHEMA');
  assertState(validateSchemaText('42', 42), 'INVALID SCHEMA');
  assertState(validateSchemaText('null', null), 'INVALID SCHEMA');
});

test('JSON Schema reference cycles and resource limits return EXECUTION ERROR', () => {
  assertState(validate({ $ref: '#' }, { a: 1 }), 'EXECUTION ERROR');
  assertState(
    validate(
      {
        definitions: {
          a: { $ref: '#/definitions/b' },
          b: { $ref: '#/definitions/a' },
        },
        $ref: '#/definitions/a',
      },
      {},
    ),
    'EXECUTION ERROR',
  );

  const oversized = JSON.stringify('a'.repeat(100001));
  assertState(
    JSON.parse(jsonSchemaTool.run(oversized, 'Validate', '{"type":"string"}')),
    'EXECUTION ERROR',
  );
  assertState(
    validate(
      { type: 'array', uniqueItems: true },
      Array.from({ length: 2001 }, () => 1),
    ),
    'EXECUTION ERROR',
  );

  let deep = { type: 'object' };
  for (let index = 0; index < 70; index += 1) {
    deep = { type: 'object', properties: { child: deep } };
  }
  assertState(validate(deep, {}), 'EXECUTION ERROR');
});

test('JSON Schema numeric and Unicode semantics are deterministic', () => {
  assertState(
    validate({ type: 'number', multipleOf: 0.1 }, 0.3),
    'VALID',
    true,
  );
  assertState(validate({ type: 'number', multipleOf: 0.1 }, 0.35), 'INVALID');
  assertState(validate({ type: 'integer', multipleOf: 0.1 }, 3), 'VALID', true);
  assertState(validate({ type: 'string', minLength: 2 }, '😀'), 'INVALID');
  assertState(validate({ type: 'string', maxLength: 1 }, '😀'), 'VALID', true);
  assertState(validate({ type: 'string', minLength: 1 }, '😀'), 'VALID', true);
});

test('JSON Schema handles prototype-pollution property names without mutation', () => {
  const schema = {
    type: 'object',
    properties: {
      constructor: { type: 'string' },
      prototype: { type: 'string' },
      __proto__: {
        type: 'object',
        properties: { polluted: { type: 'boolean' } },
      },
    },
    required: ['constructor', '__proto__'],
  };
  const data =
    '{"constructor":"safe","prototype":"ok","__proto__":{"polluted":false}}';
  const report = JSON.parse(
    jsonSchemaTool.run(data, 'Validate', JSON.stringify(schema)),
  );
  assertState(report, 'VALID', true);
  assert.equal(Object.prototype.polluted, undefined);
  assert.equal(typeof Object.prototype.constructor, 'function');
});

test('JSON Schema pattern execution fails closed instead of reporting VALID', () => {
  // Catastrophic nested-quantifier patterns are rejected as UNSUPPORTED SCHEMA
  // before any regex runs, so they can never block or return VALID.
  assertState(
    validate({ type: 'string', pattern: '(a+)+$' }, 'a'.repeat(30) + '!'),
    'UNSUPPORTED SCHEMA',
  );
  // Over-length pattern is rejected fail-closed.
  assertState(
    validate({ type: 'string', pattern: 'a'.repeat(201) }, 'a'),
    'UNSUPPORTED SCHEMA',
  );
  // Pattern input beyond the code-unit limit returns EXECUTION ERROR, never VALID,
  // even when the pattern would otherwise match.
  assertState(
    validate({ type: 'string', pattern: '^a+$' }, 'a'.repeat(20001)),
    'EXECUTION ERROR',
  );
  // A genuine, bounded match still returns VALID.
  assertState(
    validate({ type: 'string', pattern: '^a+$' }, 'aaa'),
    'VALID',
    true,
  );
});
