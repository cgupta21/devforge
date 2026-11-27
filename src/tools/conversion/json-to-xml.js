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

    const parsed = JSON.parse(input);
    const rootTag = sanitizeXmlTagName(options.rootElement || 'root');

    // Wrap in rootTag unless the parsed object already has rootTag as its single root key
    let xmlObj;
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      !Array.isArray(parsed) &&
      Object.keys(parsed).length === 1 &&
      Object.keys(parsed)[0] === rootTag
    ) {
      xmlObj = parsed;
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
