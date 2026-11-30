/**
 * JSON Schema Validator Tool
 *
 * A single, shared, interpretation-based validator used by Node and the
 * browser. Ajv's runtime compiler needs new Function and is incompatible with
 * the production CSP, so DevForge uses an explicit fail-closed subset instead.
 * Unsupported or malformed schema capabilities return a machine-readable
 * result state and can never produce a misleading VALID report.
 */

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const isSchema = (value) =>
  value === true || value === false || isObject(value);

const LIMITS = Object.freeze({
  maxInputChars: 100000,
  maxSteps: 50000,
  maxDepth: 64,
  maxErrors: 200,
  maxPatternChars: 200,
  maxPatternInputChars: 20000,
  maxUniqueItems: 2000,
  maxRefDepth: 64,
});

const DIALECTS = Object.freeze({
  'http://json-schema.org/draft-07/schema#': {
    id: 'draft-07',
    label: 'JSON Schema Draft-07 (default)',
    refSiblings: false,
  },
  'https://json-schema.org/draft-07/schema#': {
    id: 'draft-07',
    label: 'JSON Schema Draft-07 (default)',
    refSiblings: false,
  },
  'https://json-schema.org/draft/2020-12/schema': {
    id: 'draft-2020-12',
    label: 'JSON Schema Draft 2020-12',
    refSiblings: true,
  },
  'http://json-schema.org/draft/2020-12/schema': {
    id: 'draft-2020-12',
    label: 'JSON Schema Draft 2020-12',
    refSiblings: true,
  },
});

const UNSUPPORTED_DIALECTS = new Set([
  'https://json-schema.org/draft/2019-09/schema',
  'http://json-schema.org/draft/2019-09/schema',
  'http://json-schema.org/draft-06/schema#',
  'http://json-schema.org/draft-04/schema#',
]);

const DEFAULT_DIALECT = DIALECTS['http://json-schema.org/draft-07/schema#'];

const BASE_KEYWORDS = new Set([
  '$schema',
  '$ref',
  'title',
  'description',
  '$comment',
  'examples',
  'default',
  'readOnly',
  'writeOnly',
  'deprecated',
  'definitions',
  '$defs',
  'type',
  'enum',
  'const',
  'properties',
  'required',
  'additionalProperties',
  'patternProperties',
  'propertyNames',
  'minProperties',
  'maxProperties',
  'items',
  'minItems',
  'maxItems',
  'uniqueItems',
  'contains',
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
  'if',
  'then',
  'else',
]);

const DIALECT_KEYWORDS = Object.freeze({
  'draft-07': new Set(['additionalItems']),
  'draft-2020-12': new Set(['prefixItems']),
});

const UNKNOWN_UNSUPPORTED_KEYWORDS = new Set([
  '$id',
  'format',
  'additionalItems',
  'prefixItems',
  'unevaluatedItems',
  'unevaluatedProperties',
  'dependentRequired',
  'dependentSchemas',
  'dependencies',
  'minContains',
  'maxContains',
  'contentEncoding',
  'contentMediaType',
  'contentSchema',
  '$dynamicRef',
  '$dynamicAnchor',
  '$recursiveRef',
  '$recursiveAnchor',
  '$anchor',
  '$vocabulary',
]);

const VALID_TYPES = new Set([
  'null',
  'boolean',
  'object',
  'array',
  'number',
  'string',
  'integer',
]);

const STATE_TEXT = Object.freeze({
  VALID: 'Document is valid against schema.',
  INVALID: 'Document is invalid against schema.',
  'INVALID SCHEMA': 'Schema is malformed.',
  'UNSUPPORTED SCHEMA': 'Schema uses unsupported capabilities.',
  'EXECUTION ERROR': 'Validation could not complete safely.',
});

const SCHEMA_ERROR_KEYWORDS = Object.freeze({
  'INVALID SCHEMA': 'schema',
  'UNSUPPORTED SCHEMA': 'unsupported',
  'EXECUTION ERROR': 'execution',
});

class SchemaResultError extends Error {
  constructor(state, message) {
    super(message);
    this.name = 'SchemaResultError';
    this.state = state;
  }
}

function invalidSchema(path, message) {
  throw new SchemaResultError('INVALID SCHEMA', `${path}: ${message}`);
}

function unsupportedSchema(path, message) {
  throw new SchemaResultError('UNSUPPORTED SCHEMA', `${path}: ${message}`);
}

function executionError(message) {
  throw new SchemaResultError('EXECUTION ERROR', message);
}

function childPath(parent, key) {
  const escaped = String(key).replace(/~/g, '~0').replace(/\//g, '~1');
  return `${parent}/${escaped}`;
}

function validationError(instancePath, keyword, message, params = {}) {
  return { instancePath, keyword, message, params };
}

function addErrors(errors, more) {
  errors.push(...more);
  if (errors.length > LIMITS.maxErrors) {
    executionError(`Validation exceeded the ${LIMITS.maxErrors}-error limit.`);
  }
}

function jsonType(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function matchesType(value, expected) {
  if (Array.isArray(expected)) {
    return expected.some((type) => matchesType(value, type));
  }
  if (expected === 'integer') return Number.isInteger(value);
  if (expected === 'number') return typeof value === 'number';
  return jsonType(value) === expected;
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

function assertStep(ctx) {
  ctx.steps += 1;
  if (ctx.steps > LIMITS.maxSteps) {
    executionError(`Validation exceeded the ${LIMITS.maxSteps}-step limit.`);
  }
}

function assertString(schema, key, path) {
  if (typeof schema[key] !== 'string') {
    invalidSchema(path, `"${key}" must be a string.`);
  }
  return schema[key];
}

function assertBoolean(schema, key, path) {
  if (typeof schema[key] !== 'boolean') {
    invalidSchema(path, `"${key}" must be a boolean.`);
  }
}

function assertNumber(schema, key, path) {
  if (typeof schema[key] !== 'number' || !Number.isFinite(schema[key])) {
    invalidSchema(path, `"${key}" must be a finite number.`);
  }
}

function assertNonNegativeInteger(value, label, path) {
  if (!Number.isInteger(value) || value < 0) {
    invalidSchema(path, `"${label}" must be a non-negative integer.`);
  }
}

function assertUniqueStrings(value, label, path) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    invalidSchema(path, `"${label}" must be an array of strings.`);
  }
  if (new Set(value).size !== value.length) {
    invalidSchema(path, `"${label}" must contain unique strings.`);
  }
}

function toDecimalString(value) {
  let text = String(value);
  if (!text.includes('e') && !text.includes('E')) return text;
  const [mantissa, exponentText] = text.toLowerCase().split('e');
  const exponent = Number(exponentText);
  const negative = mantissa.startsWith('-');
  const unsigned = mantissa.replace('-', '');
  const [integer, fraction = ''] = unsigned.split('.');
  const digits = integer + fraction;
  const point = integer.length + exponent;
  let result;
  if (point <= 0) {
    result = `0.${'0'.repeat(-point)}${digits}`;
  } else if (point >= digits.length) {
    result = `${digits}${'0'.repeat(point - digits.length)}`;
  } else {
    result = `${digits.slice(0, point)}.${digits.slice(point)}`;
  }
  return negative && !result.startsWith('0') ? `-${result}` : result;
}

function decimalParts(value) {
  const text = toDecimalString(value).replace('-', '');
  const [integer, fraction = ''] = text.split('.');
  const mantissa = BigInt((integer + fraction).replace(/^0+/, '') || '0');
  return { mantissa, exponent: fraction.length };
}

function isDecimalMultiple(value, divisor) {
  const dividend = decimalParts(value);
  const factor = decimalParts(divisor);
  const scale = Math.max(dividend.exponent, factor.exponent);
  const scaledDividend =
    dividend.mantissa * 10n ** BigInt(scale - dividend.exponent);
  const scaledFactor = factor.mantissa * 10n ** BigInt(scale - factor.exponent);
  return scaledFactor !== 0n && scaledDividend % scaledFactor === 0n;
}

function compilePattern(pattern, path) {
  assertString({ pattern }, 'pattern', path);
  if (pattern.length > LIMITS.maxPatternChars) {
    unsupportedSchema(
      path,
      `Pattern is longer than ${LIMITS.maxPatternChars} characters.`,
    );
  }
  if (/\(\?<=|\(\?<!/.test(pattern)) {
    unsupportedSchema(path, 'Lookbehind patterns are not supported.');
  }
  if (/\\[pP]\{/.test(pattern)) {
    unsupportedSchema(path, 'Unicode property escapes are not supported.');
  }
  if (/\([^)]*[+*][^)]*\)\s*[+*{]/.test(pattern)) {
    unsupportedSchema(
      path,
      'Potentially catastrophic nested quantifiers are not supported.',
    );
  }
  try {
    return new RegExp(pattern);
  } catch (error) {
    invalidSchema(path, `Invalid regular expression: ${error.message}`);
  }
}

function pointerTokens(ref, path) {
  if (typeof ref !== 'string') {
    invalidSchema(path, '"$ref" must be a string.');
  }
  if (!ref.startsWith('#')) {
    unsupportedSchema(
      path,
      'Only local "#" JSON Pointer references are supported; remote references are never fetched.',
    );
  }
  if (ref === '#') return [];
  if (!ref.startsWith('#/')) {
    invalidSchema(path, '"$ref" must be "#" or a local "#/" JSON Pointer.');
  }
  const tokens = ref.slice(2).split('/');
  for (const token of tokens) {
    if (/~(?![01])/.test(token)) {
      invalidSchema(path, '"$ref" contains an invalid "~" escape.');
    }
  }
  return tokens;
}

function decodeToken(token) {
  return token.replace(/~1/g, '/').replace(/~0/g, '~');
}

function resolveLocalRef(ref, ctx, path) {
  const tokens = pointerTokens(ref, path);
  let current = ctx.root;
  for (const token of tokens) {
    if (Array.isArray(current)) {
      if (!/^(0|[1-9]\d*)$/.test(token)) {
        invalidSchema(path, '"$ref" contains an invalid array index.');
      }
      const index = Number(token);
      if (index >= current.length) {
        invalidSchema(path, `Unresolved local reference "${ref}".`);
      }
      current = current[index];
    } else if (isObject(current)) {
      const key = decodeToken(token);
      if (!hasOwn(current, key)) {
        invalidSchema(path, `Unresolved local reference "${ref}".`);
      }
      current = current[key];
    } else {
      invalidSchema(path, `Unresolved local reference "${ref}".`);
    }
  }
  if (!isSchema(current)) {
    invalidSchema(path, `Local reference "${ref}" does not target a schema.`);
  }
  return current;
}

function assertSchemaMap(schema, key, dialect, ctx, path) {
  const value = schema[key];
  const mapPath = childPath(path, key);
  if (!isObject(value)) {
    invalidSchema(mapPath, `"${key}" must be an object.`);
  }
  for (const [name, child] of Object.entries(value)) {
    assertSchemaNode(child, dialect, ctx, childPath(mapPath, name));
  }
}

function assertSchemaArray(schema, key, dialect, ctx, path) {
  if (!Array.isArray(schema[key])) {
    invalidSchema(childPath(path, key), `"${key}" must be an array.`);
  }
  const arrayPath = childPath(path, key);
  schema[key].forEach((child, index) => {
    assertSchemaNode(child, dialect, ctx, childPath(arrayPath, index));
  });
}

function assertSchemaValue(schema, key, dialect, ctx, path) {
  assertSchemaNode(schema[key], dialect, ctx, childPath(path, key));
}

function resolveDialect(schema) {
  if (schema === true || schema === false) return DEFAULT_DIALECT;
  if (!hasOwn(schema, '$schema')) return DEFAULT_DIALECT;
  const identifier = schema.$schema;
  if (typeof identifier !== 'string') {
    throw new SchemaResultError(
      'INVALID SCHEMA',
      '#/$schema: "$schema" must be a string.',
    );
  }
  if (DIALECTS[identifier]) return DIALECTS[identifier];
  if (UNSUPPORTED_DIALECTS.has(identifier)) {
    throw new SchemaResultError(
      'UNSUPPORTED SCHEMA',
      `#/$schema: Dialect "${identifier}" is not supported.`,
    );
  }
  throw new SchemaResultError(
    'UNSUPPORTED SCHEMA',
    `#/$schema: Unknown dialect "${identifier}".`,
  );
}

function assertSchemaNode(schema, dialect, ctx, path) {
  assertStep(ctx);
  if (ctx.depth >= LIMITS.maxDepth) {
    executionError(`Schema exceeded the ${LIMITS.maxDepth}-level depth limit.`);
  }
  if (schema === true || schema === false) return;
  if (!isObject(schema)) {
    invalidSchema(path, 'Schema must be an object or a boolean.');
  }

  const dialectKeywords = DIALECT_KEYWORDS[dialect.id];
  for (const key of Object.keys(schema)) {
    if (BASE_KEYWORDS.has(key) || dialectKeywords.has(key)) continue;
    if (UNKNOWN_UNSUPPORTED_KEYWORDS.has(key)) {
      unsupportedSchema(
        childPath(path, key),
        `Keyword "${key}" is not supported by the DevForge ${dialect.label} subset.`,
      );
    }
    unsupportedSchema(
      childPath(path, key),
      `Unknown keyword "${key}" is rejected by the fail-closed validator.`,
    );
  }

  ctx.depth += 1;
  try {
    if (hasOwn(schema, '$schema')) {
      const nested = resolveDialect(schema);
      if (nested.id !== dialect.id) {
        unsupportedSchema(
          childPath(path, '$schema'),
          'Nested dialect changes are not supported.',
        );
      }
    }
    if (hasOwn(schema, 'title'))
      assertString(schema, 'title', childPath(path, 'title'));
    if (hasOwn(schema, 'description')) {
      assertString(schema, 'description', childPath(path, 'description'));
    }
    if (hasOwn(schema, '$comment')) {
      assertString(schema, '$comment', childPath(path, '$comment'));
    }
    for (const key of ['readOnly', 'writeOnly', 'deprecated']) {
      if (hasOwn(schema, key)) assertBoolean(schema, key, childPath(path, key));
    }
    for (const key of ['examples', 'default']) {
      if (hasOwn(schema, key)) assertStep(ctx);
    }

    if (hasOwn(schema, '$ref')) {
      assertString(schema, '$ref', childPath(path, '$ref'));
      resolveLocalRef(schema.$ref, ctx, childPath(path, '$ref'));
    }

    if (hasOwn(schema, 'type')) {
      const expected = schema.type;
      if (typeof expected === 'string') {
        if (!VALID_TYPES.has(expected)) {
          invalidSchema(childPath(path, 'type'), `Unknown type "${expected}".`);
        }
      } else if (Array.isArray(expected)) {
        if (expected.length === 0) {
          invalidSchema(childPath(path, 'type'), '"type" must not be empty.');
        }
        for (const type of expected) {
          if (typeof type !== 'string' || !VALID_TYPES.has(type)) {
            invalidSchema(
              childPath(path, 'type'),
              `"type" contains an invalid type: ${String(type)}.`,
            );
          }
        }
        if (new Set(expected).size !== expected.length) {
          invalidSchema(
            childPath(path, 'type'),
            '"type" must contain unique values.',
          );
        }
      } else {
        invalidSchema(
          childPath(path, 'type'),
          '"type" must be a string or array.',
        );
      }
    }

    if (hasOwn(schema, 'enum')) {
      if (!Array.isArray(schema.enum) || schema.enum.length === 0) {
        invalidSchema(
          childPath(path, 'enum'),
          '"enum" must be a non-empty array.',
        );
      }
    }

    for (const key of [
      'minProperties',
      'maxProperties',
      'minItems',
      'maxItems',
      'minLength',
      'maxLength',
    ]) {
      if (hasOwn(schema, key)) {
        assertNonNegativeInteger(schema[key], key, childPath(path, key));
      }
    }

    for (const key of [
      'minimum',
      'maximum',
      'exclusiveMinimum',
      'exclusiveMaximum',
    ]) {
      if (hasOwn(schema, key)) assertNumber(schema, key, childPath(path, key));
    }
    if (hasOwn(schema, 'multipleOf')) {
      assertNumber(schema, 'multipleOf', childPath(path, 'multipleOf'));
      if (schema.multipleOf <= 0) {
        invalidSchema(
          childPath(path, 'multipleOf'),
          '"multipleOf" must be greater than 0.',
        );
      }
    }

    if (hasOwn(schema, 'pattern')) {
      compilePattern(schema.pattern, childPath(path, 'pattern'));
    }
    if (hasOwn(schema, 'uniqueItems')) {
      assertBoolean(schema, 'uniqueItems', childPath(path, 'uniqueItems'));
    }
    if (hasOwn(schema, 'required')) {
      assertUniqueStrings(
        schema.required,
        'required',
        childPath(path, 'required'),
      );
    }

    for (const key of [
      'properties',
      'patternProperties',
      'definitions',
      '$defs',
    ]) {
      if (hasOwn(schema, key)) {
        assertSchemaMap(schema, key, dialect, ctx, path);
      }
    }
    if (hasOwn(schema, 'patternProperties')) {
      for (const key of Object.keys(schema.patternProperties)) {
        compilePattern(
          key,
          childPath(childPath(path, 'patternProperties'), key),
        );
      }
    }
    for (const key of [
      'additionalProperties',
      'propertyNames',
      'contains',
      'not',
      'if',
      'then',
      'else',
    ]) {
      if (hasOwn(schema, key))
        assertSchemaValue(schema, key, dialect, ctx, path);
    }
    if (hasOwn(schema, 'additionalItems') && dialect.id === 'draft-07') {
      assertSchemaValue(schema, 'additionalItems', dialect, ctx, path);
    }
    if (hasOwn(schema, 'prefixItems') && dialect.id === 'draft-2020-12') {
      assertSchemaArray(schema, 'prefixItems', dialect, ctx, path);
    }
    if (hasOwn(schema, 'items')) {
      if (dialect.id === 'draft-07' && Array.isArray(schema.items)) {
        assertSchemaArray(schema, 'items', dialect, ctx, path);
      } else {
        assertSchemaValue(schema, 'items', dialect, ctx, path);
      }
    }
    for (const key of ['allOf', 'anyOf', 'oneOf']) {
      if (hasOwn(schema, key))
        assertSchemaArray(schema, key, dialect, ctx, path);
    }
  } finally {
    ctx.depth -= 1;
  }
}

function validateSchemaNode(schema, data, ctx, instancePath, schemaPath) {
  assertStep(ctx);
  if (ctx.depth >= LIMITS.maxDepth) {
    executionError(
      `Validation exceeded the ${LIMITS.maxDepth}-level depth limit.`,
    );
  }
  if (schema === true) return [];
  if (schema === false) {
    return [validationError(instancePath, 'false schema', 'must not be valid')];
  }

  ctx.depth += 1;
  try {
    const errors = [];

    if (hasOwn(schema, '$ref')) {
      const target = resolveLocalRef(
        schema.$ref,
        ctx,
        childPath(schemaPath, '$ref'),
      );
      const cycleKey = `${schema.$ref}@${instancePath}`;
      if (ctx.refStack.has(cycleKey)) {
        executionError(
          `Recursive reference did not terminate at ${instancePath || '/'}.`,
        );
      }
      if (ctx.refStack.size >= LIMITS.maxRefDepth) {
        executionError(`Reference depth exceeded ${LIMITS.maxRefDepth}.`);
      }
      ctx.refStack.add(cycleKey);
      try {
        addErrors(
          errors,
          validateSchemaNode(target, data, ctx, instancePath, schema.$ref),
        );
      } finally {
        ctx.refStack.delete(cycleKey);
      }
      if (!ctx.dialect.refSiblings) return errors;
    }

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
        validationError(instancePath, 'const', 'must be equal to constant', {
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
          { allowedValues: schema.enum },
        ),
      );
    }

    if (isObject(data)) {
      const dataKeys = Object.keys(data);
      const properties = hasOwn(schema, 'properties') ? schema.properties : {};
      const patterns = [];
      if (hasOwn(schema, 'patternProperties')) {
        for (const [pattern, subschema] of Object.entries(
          schema.patternProperties,
        )) {
          patterns.push([
            compilePattern(pattern, childPath(schemaPath, 'patternProperties')),
            subschema,
          ]);
        }
      }

      if (
        hasOwn(schema, 'minProperties') &&
        dataKeys.length < schema.minProperties
      ) {
        errors.push(
          validationError(
            instancePath,
            'minProperties',
            `must NOT have fewer than ${schema.minProperties} properties`,
            { limit: schema.minProperties },
          ),
        );
      }
      if (
        hasOwn(schema, 'maxProperties') &&
        dataKeys.length > schema.maxProperties
      ) {
        errors.push(
          validationError(
            instancePath,
            'maxProperties',
            `must NOT have more than ${schema.maxProperties} properties`,
            { limit: schema.maxProperties },
          ),
        );
      }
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
      for (const [key, subschema] of Object.entries(properties)) {
        if (hasOwn(data, key)) {
          addErrors(
            errors,
            validateSchemaNode(
              subschema,
              data[key],
              ctx,
              childPath(instancePath, key),
              childPath(childPath(schemaPath, 'properties'), key),
            ),
          );
        }
      }
      for (const [pattern, subschema] of patterns) {
        for (const key of dataKeys) {
          if (pattern.test(key)) {
            addErrors(
              errors,
              validateSchemaNode(
                subschema,
                data[key],
                ctx,
                childPath(instancePath, key),
                childPath(schemaPath, 'patternProperties'),
              ),
            );
          }
        }
      }
      if (hasOwn(schema, 'propertyNames')) {
        for (const key of dataKeys) {
          const nameErrors = validateSchemaNode(
            schema.propertyNames,
            key,
            ctx,
            instancePath,
            childPath(schemaPath, 'propertyNames'),
          );
          if (nameErrors.length > 0) {
            errors.push(
              validationError(
                instancePath,
                'propertyNames',
                `property name '${key}' must be valid`,
                { propertyName: key, failure: nameErrors[0].keyword },
              ),
            );
          }
        }
      }
      if (hasOwn(schema, 'additionalProperties')) {
        const additional = schema.additionalProperties;
        for (const key of dataKeys) {
          if (hasOwn(properties, key)) continue;
          if (patterns.some(([pattern]) => pattern.test(key))) continue;
          if (additional === false) {
            errors.push(
              validationError(
                instancePath,
                'additionalProperties',
                'must NOT have additional properties',
                { additionalProperty: key },
              ),
            );
          } else if (isSchema(additional)) {
            addErrors(
              errors,
              validateSchemaNode(
                additional,
                data[key],
                ctx,
                childPath(instancePath, key),
                childPath(schemaPath, 'additionalProperties'),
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
            { limit: schema.minItems },
          ),
        );
      }
      if (hasOwn(schema, 'maxItems') && data.length > schema.maxItems) {
        errors.push(
          validationError(
            instancePath,
            'maxItems',
            `must NOT have more than ${schema.maxItems} items`,
            { limit: schema.maxItems },
          ),
        );
      }
      if (schema.uniqueItems === true) {
        if (data.length > LIMITS.maxUniqueItems) {
          executionError(
            `uniqueItems is limited to ${LIMITS.maxUniqueItems} items.`,
          );
        }
        for (let index = 0; index < data.length; index += 1) {
          for (let other = index + 1; other < data.length; other += 1) {
            if (deepEqual(data[index], data[other])) {
              errors.push(
                validationError(
                  instancePath,
                  'uniqueItems',
                  'must NOT have duplicate items',
                  { duplicateIndex: other },
                ),
              );
              break;
            }
          }
        }
      }

      let prefixLength = 0;
      if (ctx.dialect.id === 'draft-07' && Array.isArray(schema.items)) {
        prefixLength = schema.items.length;
        schema.items.forEach((itemSchema, index) => {
          if (index < data.length) {
            addErrors(
              errors,
              validateSchemaNode(
                itemSchema,
                data[index],
                ctx,
                childPath(instancePath, index),
                childPath(childPath(schemaPath, 'items'), index),
              ),
            );
          }
        });
        if (data.length > prefixLength && hasOwn(schema, 'additionalItems')) {
          if (schema.additionalItems === false) {
            for (let index = prefixLength; index < data.length; index += 1) {
              errors.push(
                validationError(
                  childPath(instancePath, index),
                  'additionalItems',
                  'must NOT have additional items',
                  { additionalItem: index },
                ),
              );
            }
          } else {
            for (let index = prefixLength; index < data.length; index += 1) {
              addErrors(
                errors,
                validateSchemaNode(
                  schema.additionalItems,
                  data[index],
                  ctx,
                  childPath(instancePath, index),
                  childPath(schemaPath, 'additionalItems'),
                ),
              );
            }
          }
        }
      } else if (ctx.dialect.id === 'draft-2020-12') {
        if (Array.isArray(schema.prefixItems)) {
          prefixLength = schema.prefixItems.length;
          schema.prefixItems.forEach((itemSchema, index) => {
            if (index < data.length) {
              addErrors(
                errors,
                validateSchemaNode(
                  itemSchema,
                  data[index],
                  ctx,
                  childPath(instancePath, index),
                  childPath(childPath(schemaPath, 'prefixItems'), index),
                ),
              );
            }
          });
        }
        if (hasOwn(schema, 'items') && isSchema(schema.items)) {
          for (let index = prefixLength; index < data.length; index += 1) {
            addErrors(
              errors,
              validateSchemaNode(
                schema.items,
                data[index],
                ctx,
                childPath(instancePath, index),
                childPath(schemaPath, 'items'),
              ),
            );
          }
        }
      } else if (hasOwn(schema, 'items') && isSchema(schema.items)) {
        for (let index = 0; index < data.length; index += 1) {
          addErrors(
            errors,
            validateSchemaNode(
              schema.items,
              data[index],
              ctx,
              childPath(instancePath, index),
              childPath(schemaPath, 'items'),
            ),
          );
        }
      }

      if (hasOwn(schema, 'contains')) {
        let matches = 0;
        for (let index = 0; index < data.length; index += 1) {
          if (
            validateSchemaNode(
              schema.contains,
              data[index],
              ctx,
              childPath(instancePath, index),
              childPath(schemaPath, 'contains'),
            ).length === 0
          ) {
            matches += 1;
          }
        }
        if (matches === 0) {
          errors.push(
            validationError(
              instancePath,
              'contains',
              'must contain at least one valid item',
              { minContains: 1 },
            ),
          );
        }
      }
    }

    if (typeof data === 'string') {
      const length = Array.from(data).length;
      if (hasOwn(schema, 'minLength') && length < schema.minLength) {
        errors.push(
          validationError(
            instancePath,
            'minLength',
            `must NOT have fewer than ${schema.minLength} characters`,
            { limit: schema.minLength },
          ),
        );
      }
      if (hasOwn(schema, 'maxLength') && length > schema.maxLength) {
        errors.push(
          validationError(
            instancePath,
            'maxLength',
            `must NOT have more than ${schema.maxLength} characters`,
            { limit: schema.maxLength },
          ),
        );
      }
      if (hasOwn(schema, 'pattern')) {
        if (data.length > LIMITS.maxPatternInputChars) {
          executionError(
            `Pattern matching is limited to ${LIMITS.maxPatternInputChars} UTF-16 code units.`,
          );
        }
        const pattern = compilePattern(
          schema.pattern,
          childPath(schemaPath, 'pattern'),
        );
        if (!pattern.test(data)) {
          errors.push(
            validationError(
              instancePath,
              'pattern',
              `must match pattern "${schema.pattern}"`,
              { pattern: schema.pattern },
            ),
          );
        }
      }
    }

    if (typeof data === 'number') {
      if (hasOwn(schema, 'minimum') && !(data >= schema.minimum)) {
        errors.push(
          validationError(
            instancePath,
            'minimum',
            `must be >= ${schema.minimum}`,
            { comparison: '>=', limit: schema.minimum },
          ),
        );
      }
      if (hasOwn(schema, 'maximum') && !(data <= schema.maximum)) {
        errors.push(
          validationError(
            instancePath,
            'maximum',
            `must be <= ${schema.maximum}`,
            { comparison: '<=', limit: schema.maximum },
          ),
        );
      }
      if (
        hasOwn(schema, 'exclusiveMinimum') &&
        !(data > schema.exclusiveMinimum)
      ) {
        errors.push(
          validationError(
            instancePath,
            'exclusiveMinimum',
            `must be > ${schema.exclusiveMinimum}`,
            { comparison: '>', limit: schema.exclusiveMinimum },
          ),
        );
      }
      if (
        hasOwn(schema, 'exclusiveMaximum') &&
        !(data < schema.exclusiveMaximum)
      ) {
        errors.push(
          validationError(
            instancePath,
            'exclusiveMaximum',
            `must be < ${schema.exclusiveMaximum}`,
            { comparison: '<', limit: schema.exclusiveMaximum },
          ),
        );
      }
      if (
        hasOwn(schema, 'multipleOf') &&
        !isDecimalMultiple(data, schema.multipleOf)
      ) {
        errors.push(
          validationError(
            instancePath,
            'multipleOf',
            `must be multiple of ${schema.multipleOf}`,
            { multipleOf: schema.multipleOf },
          ),
        );
      }
    }

    if (hasOwn(schema, 'allOf')) {
      for (const branch of schema.allOf) {
        addErrors(
          errors,
          validateSchemaNode(
            branch,
            data,
            ctx,
            instancePath,
            childPath(schemaPath, 'allOf'),
          ),
        );
      }
    }
    for (const keyword of ['anyOf', 'oneOf']) {
      if (!hasOwn(schema, keyword)) continue;
      const branchErrors = [];
      let validBranches = 0;
      for (const branch of schema[keyword]) {
        const branchResult = validateSchemaNode(
          branch,
          data,
          ctx,
          instancePath,
          childPath(schemaPath, keyword),
        );
        if (branchResult.length === 0) validBranches += 1;
        else branchErrors.push(branchResult.slice(0, 5));
      }
      const passes =
        keyword === 'anyOf' ? validBranches > 0 : validBranches === 1;
      if (!passes) {
        errors.push(
          validationError(
            instancePath,
            keyword,
            keyword === 'anyOf'
              ? 'must match at least one schema in anyOf'
              : 'must match exactly one schema in oneOf',
            { validBranches, branchErrors },
          ),
        );
      }
    }
    if (hasOwn(schema, 'not')) {
      const branchErrors = validateSchemaNode(
        schema.not,
        data,
        ctx,
        instancePath,
        childPath(schemaPath, 'not'),
      );
      if (branchErrors.length === 0) {
        errors.push(
          validationError(instancePath, 'not', 'must NOT match schema'),
        );
      }
    }
    if (hasOwn(schema, 'if')) {
      const conditionErrors = validateSchemaNode(
        schema.if,
        data,
        ctx,
        instancePath,
        childPath(schemaPath, 'if'),
      );
      const keyword = conditionErrors.length === 0 ? 'then' : 'else';
      if (hasOwn(schema, keyword)) {
        addErrors(
          errors,
          validateSchemaNode(
            schema[keyword],
            data,
            ctx,
            instancePath,
            childPath(schemaPath, keyword),
          ),
        );
      }
    }

    return errors;
  } finally {
    ctx.depth -= 1;
  }
}

function report(state, draft, options = {}) {
  const result = {
    state,
    valid: state === 'VALID',
    status: STATE_TEXT[state],
    draft,
  };
  if (state === 'VALID') return JSON.stringify(result, null, 2);
  const errors = options.errors || [
    validationError(
      '',
      SCHEMA_ERROR_KEYWORDS[state],
      options.message || STATE_TEXT[state],
    ),
  ];
  result.errorCount = errors.length;
  result.errors = errors;
  if (state === 'UNSUPPORTED SCHEMA') {
    result.capabilities = {
      policy: 'fail-closed subset',
      supportedDialects: [
        'JSON Schema Draft-07 (default)',
        'JSON Schema Draft 2020-12',
      ],
    };
  }
  return JSON.stringify(result, null, 2);
}

export const jsonSchemaTool = {
  id: 'json-schema',
  name: 'JSON Schema Validator',
  category: 'JSON',
  symbol: '⊨',
  desc: 'Validate JSON documents with a CSP-safe, fail-closed Draft-07 / Draft 2020-12 subset.',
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

    let data;
    let schema;
    let schemaText;
    if (secondarySchema) {
      data = JSON.parse(input);
      try {
        schema = JSON.parse(secondarySchema);
      } catch (error) {
        return report('INVALID SCHEMA', 'JSON Schema Draft-07 (default)', {
          message: `Schema JSON could not be parsed: ${error.message}`,
        });
      }
      schemaText = secondarySchema;
    } else {
      const parsed = JSON.parse(input);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !hasOwn(parsed, 'schema') ||
        !hasOwn(parsed, 'data')
      ) {
        throw new Error(
          'Provide both schema and data (e.g. JSON with { "schema": {...}, "data": {...} } keys).',
        );
      }
      schema = parsed.schema;
      data = parsed.data;
      schemaText = JSON.stringify(schema);
    }

    if (
      input.length > LIMITS.maxInputChars ||
      schemaText.length > LIMITS.maxInputChars
    ) {
      return report('EXECUTION ERROR', 'JSON Schema Draft-07 (default)', {
        message: `Input is limited to ${LIMITS.maxInputChars} characters.`,
      });
    }

    if (!isSchema(schema)) {
      return report('INVALID SCHEMA', 'JSON Schema Draft-07 (default)', {
        message: 'Schema must be a JSON object or a boolean.',
      });
    }

    let dialect;
    let draft;
    try {
      dialect = resolveDialect(schema);
      draft = dialect.label;
    } catch (error) {
      if (error instanceof SchemaResultError) {
        return report(error.state, 'JSON Schema Draft-07 (default)', {
          message: error.message,
        });
      }
      throw error;
    }

    const ctx = {
      root: schema,
      dialect,
      steps: 0,
      depth: 0,
      refStack: new Set(),
    };

    try {
      assertSchemaNode(schema, dialect, ctx, '#');
      ctx.depth = 0;
      const errors = validateSchemaNode(schema, data, ctx, '', '#');
      if (errors.length === 0) return report('VALID', draft);
      return report('INVALID', draft, { errors });
    } catch (error) {
      if (error instanceof SchemaResultError) {
        return report(error.state, draft, { message: error.message });
      }
      return report('EXECUTION ERROR', draft, {
        message: error.message || 'Unexpected validation failure.',
      });
    }
  },
};
