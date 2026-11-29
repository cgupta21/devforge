/**
 * JSON Schema Validator Tool
 * Uses Ajv (supporting JSON Schema Draft-07) and Ajv2020 (supporting Draft 2020-12)
 * to compile and validate documents locally with zero remote network requests.
 */

import Ajv from 'ajv';
import Ajv2020 from 'ajv/dist/2020.js';

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const SUPPORTED_KEYWORDS = new Set([
  '$schema',
  '$id',
  'title',
  'description',
  'examples',
  'default',
  'definitions',
  '$defs',
  'type',
  'enum',
  'const',
  'properties',
  'required',
  'items',
  'prefixItems',
  'minItems',
  'maxItems',
  'uniqueItems',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'minLength',
  'maxLength',
  'pattern',
  'allOf',
  'anyOf',
  'oneOf',
  'not',
]);

function childPath(parent, key) {
  const escaped = String(key).replace(/~/g, '~0').replace(/\//g, '~1');
  return `${parent}/${escaped}`;
}

function deepEqual(left, right) {
  if (left === right) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((item, index) => deepEqual(item, right[index]))
    );
  }
  if (isObject(left) && isObject(right)) {
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    return (
      leftKeys.length === rightKeys.length &&
      leftKeys.every(
        (key) => hasOwn(right, key) && deepEqual(left[key], right[key]),
      )
    );
  }
  return false;
}

function jsonType(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function matchesType(value, expected) {
  const types = Array.isArray(expected) ? expected : [expected];
  return types.some(
    (type) =>
      type === jsonType(value) ||
      (type === 'integer' && Number.isInteger(value)) ||
      (type === 'number' && typeof value === 'number'),
  );
}

function validationError(instancePath, keyword, message, params = {}) {
  return { instancePath, keyword, message, params };
}

function assertSupportedSchema(schema) {
  if (schema === true || schema === false) return;
  if (!isObject(schema)) {
    throw new Error('Schema must be an object.');
  }
  if (hasOwn(schema, '$ref')) {
    throw new Error('Remote or unsupported $ref is not available.');
  }
  for (const key of Object.keys(schema)) {
    if (!SUPPORTED_KEYWORDS.has(key)) {
      throw new Error(`Unsupported schema keyword "${key}".`);
    }
  }
  for (const key of ['properties', 'definitions', '$defs']) {
    if (hasOwn(schema, key)) {
      if (!isObject(schema[key])) {
        throw new Error(`"${key}" must be an object.`);
      }
      for (const value of Object.values(schema[key])) {
        assertSupportedSchema(value);
      }
    }
  }
  for (const key of ['items', 'additionalItems', 'not']) {
    if (hasOwn(schema, key)) assertSupportedSchema(schema[key]);
  }
  for (const key of ['prefixItems', 'allOf', 'anyOf', 'oneOf']) {
    if (hasOwn(schema, key)) {
      if (!Array.isArray(schema[key])) {
        throw new Error(`"${key}" must be an array.`);
      }
      for (const value of schema[key]) assertSupportedSchema(value);
    }
  }
}

function validateWithoutEval(schema, data, instancePath = '') {
  if (schema === true) return [];
  if (schema === false) {
    return [validationError(instancePath, 'false schema', 'must not be valid')];
  }

  const errors = [];
  if (hasOwn(schema, 'type') && !matchesType(data, schema.type)) {
    const expected = Array.isArray(schema.type)
      ? schema.type.join(', ')
      : schema.type;
    errors.push(
      validationError(instancePath, 'type', `must be ${expected}`, {
        type: schema.type,
      }),
    );
  }
  if (hasOwn(schema, 'const') && !deepEqual(data, schema.const)) {
    errors.push(
      validationError(instancePath, 'const', `must be equal to constant`, {
        allowedValue: schema.const,
      }),
    );
  }
  if (
    hasOwn(schema, 'enum') &&
    !schema.enum.some((candidate) => deepEqual(data, candidate))
  ) {
    errors.push(
      validationError(
        instancePath,
        'enum',
        'must be equal to one of the allowed values',
        {
          allowedValues: schema.enum,
        },
      ),
    );
  }

  if (isObject(data)) {
    if (hasOwn(schema, 'required')) {
      for (const key of schema.required) {
        if (!hasOwn(data, key)) {
          errors.push(
            validationError(
              instancePath,
              'required',
              `must have required property '${key}'`,
              { missingProperty: key },
            ),
          );
        }
      }
    }
    if (hasOwn(schema, 'properties')) {
      for (const key of Object.keys(schema.properties)) {
        if (hasOwn(data, key)) {
          errors.push(
            ...validateWithoutEval(
              schema.properties[key],
              data[key],
              childPath(instancePath, key),
            ),
          );
        }
      }
    }
  }

  if (Array.isArray(data)) {
    if (hasOwn(schema, 'minItems') && data.length < schema.minItems) {
      errors.push(
        validationError(
          instancePath,
          'minItems',
          `must NOT have fewer than ${schema.minItems} items`,
          {
            limit: schema.minItems,
          },
        ),
      );
    }
    if (hasOwn(schema, 'maxItems') && data.length > schema.maxItems) {
      errors.push(
        validationError(
          instancePath,
          'maxItems',
          `must NOT have more than ${schema.maxItems} items`,
          {
            limit: schema.maxItems,
          },
        ),
      );
    }
    if (
      hasOwn(schema, 'uniqueItems') &&
      schema.uniqueItems &&
      data.some((item, index) =>
        data.some(
          (other, otherIndex) => otherIndex > index && deepEqual(item, other),
        ),
      )
    ) {
      errors.push(
        validationError(
          instancePath,
          'uniqueItems',
          'must NOT have duplicate items',
        ),
      );
    }
    if (hasOwn(schema, 'prefixItems')) {
      schema.prefixItems.forEach((itemSchema, index) => {
        if (index < data.length) {
          errors.push(
            ...validateWithoutEval(
              itemSchema,
              data[index],
              childPath(instancePath, index),
            ),
          );
        }
      });
    }
    if (hasOwn(schema, 'items')) {
      if (Array.isArray(schema.items)) {
        schema.items.forEach((itemSchema, index) => {
          if (index < data.length) {
            errors.push(
              ...validateWithoutEval(
                itemSchema,
                data[index],
                childPath(instancePath, index),
              ),
            );
          }
        });
      } else {
        data.forEach((item, index) => {
          errors.push(
            ...validateWithoutEval(
              schema.items,
              item,
              childPath(instancePath, index),
            ),
          );
        });
      }
    }
  }

  if (typeof data === 'string') {
    if (hasOwn(schema, 'minLength') && data.length < schema.minLength) {
      errors.push(
        validationError(
          instancePath,
          'minLength',
          `must NOT have fewer than ${schema.minLength} characters`,
          { limit: schema.minLength },
        ),
      );
    }
    if (hasOwn(schema, 'maxLength') && data.length > schema.maxLength) {
      errors.push(
        validationError(
          instancePath,
          'maxLength',
          `must NOT have more than ${schema.maxLength} characters`,
          { limit: schema.maxLength },
        ),
      );
    }
    if (hasOwn(schema, 'pattern') && !new RegExp(schema.pattern).test(data)) {
      errors.push(
        validationError(
          instancePath,
          'pattern',
          `must match pattern "${schema.pattern}"`,
          {
            pattern: schema.pattern,
          },
        ),
      );
    }
  }

  if (typeof data === 'number') {
    const numericChecks = [
      ['minimum', (limit) => data >= limit, '>=', 'must be >='],
      ['maximum', (limit) => data <= limit, '<=', 'must be <='],
    ];
    for (const [keyword, passes, comparison, message] of numericChecks) {
      if (hasOwn(schema, keyword) && !passes(schema[keyword])) {
        errors.push(
          validationError(
            instancePath,
            keyword,
            `${message} ${schema[keyword]}`,
            {
              comparison,
              limit: schema[keyword],
            },
          ),
        );
      }
    }
    if (hasOwn(schema, 'exclusiveMinimum')) {
      const limit =
        schema.exclusiveMinimum === true && hasOwn(schema, 'minimum')
          ? schema.minimum
          : schema.exclusiveMinimum;
      if (typeof limit === 'number' && !(data > limit)) {
        errors.push(
          validationError(
            instancePath,
            'exclusiveMinimum',
            `must be > ${limit}`,
            {
              comparison: '>',
              limit,
            },
          ),
        );
      }
    }
    if (hasOwn(schema, 'exclusiveMaximum')) {
      const limit =
        schema.exclusiveMaximum === true && hasOwn(schema, 'maximum')
          ? schema.maximum
          : schema.exclusiveMaximum;
      if (typeof limit === 'number' && !(data < limit)) {
        errors.push(
          validationError(
            instancePath,
            'exclusiveMaximum',
            `must be < ${limit}`,
            {
              comparison: '<',
              limit,
            },
          ),
        );
      }
    }
    if (
      hasOwn(schema, 'multipleOf') &&
      schema.multipleOf > 0 &&
      Math.abs(
        data / schema.multipleOf - Math.round(data / schema.multipleOf),
      ) > 1e-9
    ) {
      errors.push(
        validationError(
          instancePath,
          'multipleOf',
          `must be multiple of ${schema.multipleOf}`,
          {
            multipleOf: schema.multipleOf,
          },
        ),
      );
    }
  }

  for (const keyword of ['allOf', 'anyOf', 'oneOf']) {
    if (!hasOwn(schema, keyword)) continue;
    const branches = schema[keyword];
    if (keyword === 'allOf') {
      for (const branch of branches) {
        errors.push(...validateWithoutEval(branch, data, instancePath));
      }
    } else {
      const validBranches = branches.filter(
        (branch) =>
          validateWithoutEval(branch, data, instancePath).length === 0,
      ).length;
      const passes =
        keyword === 'anyOf' ? validBranches > 0 : validBranches === 1;
      if (!passes) {
        errors.push(
          validationError(
            instancePath,
            keyword,
            `must match a schema in ${keyword}`,
          ),
        );
      }
    }
  }
  if (hasOwn(schema, 'not')) {
    if (validateWithoutEval(schema.not, data, instancePath).length === 0) {
      errors.push(
        validationError(instancePath, 'not', 'must NOT match schema'),
      );
    }
  }

  return errors;
}

const usesEvalCompiler =
  typeof process !== 'undefined' &&
  typeof process.versions?.node === 'string' &&
  typeof window === 'undefined';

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
        hasOwn(parsed, 'schema') &&
        hasOwn(parsed, 'data')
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
    const draft = is2020
      ? 'JSON Schema Draft 2020-12'
      : 'JSON Schema Draft-07 (default)';
    const successReport = JSON.stringify(
      {
        valid: true,
        status: 'Document is valid against schema.',
        draft,
      },
      null,
      2,
    );

    let errors;
    if (usesEvalCompiler) {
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

      if (validateFn(data)) return successReport;
      errors = (validateFn.errors || []).map((err) => ({
        instancePath: err.instancePath || '/',
        keyword: err.keyword,
        message: err.message,
        params: err.params,
      }));
    } else {
      // The production CSP forbids eval, which Ajv needs to compile schemas.
      try {
        assertSupportedSchema(schema);
      } catch (err) {
        throw new Error(`Schema Compilation Error: ${err.message}`);
      }
      errors = validateWithoutEval(schema, data);
      if (errors.length === 0) return successReport;
    }

    return JSON.stringify(
      {
        valid: false,
        draft,
        errorCount: errors.length,
        errors,
      },
      null,
      2,
    );
  },
};
