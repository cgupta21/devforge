/**
 * JSON to XML Conversion Tool
 * Serializes JSON into well-formed XML with configurable root, declaration,
 * indentation, and tag-name validation.
 */

import { XMLBuilder } from 'fast-xml-parser';

export function sanitizeXmlTagName(name) {
  // Ensure valid XML element name (starts with letter or underscore, alphanumeric + _ - .)
  const clean = String(name)
    .replace(/^[^a-zA-Z_]+/, '_')
    .replace(/[^a-zA-Z0-9_\-.]/g, '_');
  return clean || 'item';
}

const isValidXmlAttributeName = (name) =>
  /^[a-zA-Z_:][a-zA-Z0-9_.:-]*$/.test(name);

// The root is sanitized by sanitizeXmlTagName; nested keys also need the same
// treatment or an input such as {"foo><bar":"x"} emits malformed XML.
function normalizeXmlTree(value) {
  // fast-xml-parser omits empty arrays; use a self-closing element so the
  // key remains present in the output.
  if (Array.isArray(value)) {
    return value.length ? value.map(normalizeXmlTree) : null;
  }
  if (value === null || typeof value !== 'object') return value;

  const result = {};
  for (const [key, child] of Object.entries(value)) {
    let safeKey;
    if (key === '#text') {
      safeKey = key;
    } else if (key.startsWith('@_')) {
      const attributeName = key.slice(2);
      safeKey = isValidXmlAttributeName(attributeName)
        ? key
        : `@_${sanitizeXmlTagName(attributeName)}`;
    } else {
      safeKey = sanitizeXmlTagName(key);
    }
    Object.defineProperty(result, safeKey, {
      value: normalizeXmlTree(child),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return result;
}

export const jsonToXmlTool = {
  id: 'json-to-xml',
  name: 'JSON to XML',
  category: 'Data Conversion',
  symbol: '➔XML',
  desc: 'Convert JSON structures to valid, indented XML with custom root elements.',
  actions: ['Convert'],
  example: JSON.stringify(
    {
      book: [
        { id: 1, title: 'Clean Architecture', author: 'Robert C. Martin' },
        { id: 2, title: 'Design Patterns', author: 'GoF' },
      ],
    },
    null,
    2,
  ),
  options: [
    {
      id: 'rootElement',
      label: 'Root Element',
      type: 'text',
      default: 'root',
    },
    {
      id: 'declaration',
      label: 'Include XML Declaration',
      type: 'checkbox',
      default: true,
    },
    {
      id: 'indent',
      label: 'Indent',
      type: 'select',
      choices: ['2', '4', 'Compact'],
      default: '2',
    },
  ],
  run: (input, action, options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter JSON to convert.');
    }

    const rawParsed = JSON.parse(input);
    const isRootArray = Array.isArray(rawParsed);
    const parsed = normalizeXmlTree(rawParsed);
    const rootTag = sanitizeXmlTagName(options.rootElement || 'root');

    // A document must have one root element. Arrays, including an array stored
    // under the root key, are wrapped in repeated child elements.
    let xmlObj;
    const rootKeys =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? Object.keys(parsed)
        : [];
    const singleRootKey =
      rootKeys.length === 1 && rootKeys[0] === rootTag ? rootTag : null;
    const singleRootArray =
      singleRootKey !== null && Array.isArray(rawParsed[rootTag]);
    if (isRootArray) {
      xmlObj = { [rootTag]: { item: parsed } };
    } else if (singleRootKey && !singleRootArray) {
      xmlObj = parsed;
    } else if (singleRootKey) {
      xmlObj = { [rootTag]: { item: parsed[rootTag] } };
    } else {
      xmlObj = { [rootTag]: parsed };
    }

    const format = options.indent !== 'Compact';
    const indentBy = options.indent === '4' ? '    ' : '  ';

    const builder = new XMLBuilder({
      format,
      indentBy,
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      suppressEmptyNode: false,
    });

    const xmlBody = builder.build(xmlObj);
    const declaration =
      options.declaration !== false
        ? '<?xml version="1.0" encoding="UTF-8"?>\n'
        : '';

    return `${declaration}${xmlBody}`;
  },
};
