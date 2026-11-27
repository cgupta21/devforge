/**
 * JSON Schema Validator Tool
 * Uses Ajv (supporting JSON Schema Draft-07) and Ajv2020 (supporting Draft 2020-12)
 * to compile and validate documents locally with zero remote network requests.
 */

import Ajv from 'ajv';
import Ajv2020 from 'ajv/dist/2020.js';

export const jsonSchemaTool = {
  id: 'json-schema',
  name: 'JSON Schema Validator',
  category: 'JSON',
  symbol: '⊨',
  desc: 'Validate JSON documents against JSON Schema specifications locally with Ajv (Draft-07 & 2020-12).',
  actions: ['Validate'],
  example: JSON.stringify(
    {
      schema: {
        $schema: 'http://json-schema.org/draft-07/schema#',
        type: 'object',
        properties: {
          id: { type: 'integer', minimum: 1 },
          username: { type: 'string', minLength: 3 },
          roles: { type: 'array', items: { type: 'string' } },
        },
        required: ['id', 'username'],
      },
      data: {
        id: 101,
        username: 'devforge_user',
        roles: ['admin', 'developer'],
      },
    },
    null,
    2,
  ),
  run: (input, action, secondarySchema) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter data and schema.');
    }

    let data = null;
    let schema = null;

    if (secondarySchema) {
      data = JSON.parse(input);
      schema = JSON.parse(secondarySchema);
    } else {
      const parsed = JSON.parse(input);
      if (
        parsed &&
        typeof parsed === 'object' &&
        'schema' in parsed &&
        'data' in parsed
      ) {
        schema = parsed.schema;
        data = parsed.data;
      } else {
        throw new Error(
          'Provide both schema and data (e.g. JSON with { "schema": {...}, "data": {...} } keys).',
        );
      }
    }

    if (!schema || typeof schema !== 'object') {
      throw new Error('Invalid JSON Schema: Schema must be an object.');
    }

    // Detect draft version
    const schemaDraft =
      typeof schema === 'object' && schema?.$schema ? schema.$schema : '';
    const is2020 =
      schemaDraft.includes('2020-12') || schemaDraft.includes('2019-09');

    const AjvClass = is2020 ? Ajv2020 : Ajv;
    const ajv = new AjvClass({
      allErrors: true,
      strict: false,
      loadSchema: undefined, // Disallow network fetching
    });

    let validateFn = null;
    try {
      validateFn = ajv.compile(schema);
    } catch (err) {
      throw new Error(`Schema Compilation Error: ${err.message}`);
    }

    const valid = validateFn(data);

    if (valid) {
      return JSON.stringify(
        {
          valid: true,
          status: 'Document is valid against schema.',
          draft: is2020
            ? 'JSON Schema Draft 2020-12'
            : 'JSON Schema Draft-07 (default)',
        },
        null,
        2,
      );
    }

    const errors = (validateFn.errors || []).map((err) => ({
      instancePath: err.instancePath || '/',
      keyword: err.keyword,
      message: err.message,
      params: err.params,
    }));

    return JSON.stringify(
      {
        valid: false,
        draft: is2020
          ? 'JSON Schema Draft 2020-12'
          : 'JSON Schema Draft-07 (default)',
        errorCount: errors.length,
        errors,
      },
      null,
      2,
    );
  },
};
