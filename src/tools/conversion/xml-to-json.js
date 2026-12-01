/**
 * XML to JSON Conversion Tool
 * Parses XML into JSON with attribute preservation, DTD entity rejection,
 * and clear mapping rules.
 */

import { XMLParser, XMLValidator } from 'fast-xml-parser';

const XML_PREDEFINED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

export const xmlToJsonTool = {
  id: 'xml-to-json',
  name: 'XML to JSON',
  category: 'Data Conversion',
  symbol: 'XML➔',
  desc: 'Parse XML documents into structured JSON with attribute and text preservation.',
  actions: ['Convert'],
  example: `<?xml version="1.0" encoding="UTF-8"?>\n<catalog>\n  <tool id="1">\n    <name>DevForge</name>\n    <active>true</active>\n  </tool>\n  <tool id="2">\n    <name>Anvil</name>\n    <active>false</active>\n  </tool>\n</catalog>`,
  options: [
    {
      id: 'preserveAttributes',
      label: 'Preserve Attributes (prefix @_)',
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
      throw new Error('Input is empty. Enter XML to convert.');
    }

    // Security check: reject DTD / DOCTYPE and external entity declarations (XXE mitigation)
    if (/<!DOCTYPE/i.test(input) || /<!ENTITY/i.test(input)) {
      throw new Error(
        'XML DTD and ENTITY definitions are rejected for security reasons.',
      );
    }

    // fast-xml-parser is deliberately permissive; validate explicitly so
    // mismatched tags cannot be reported as a successful conversion.
    const validation = XMLValidator.validate(input);
    if (validation !== true) {
      throw new Error(
        `XML Parsing Error: ${validation.err.msg} (line ${validation.err.line}, column ${validation.err.col})`,
      );
    }

    const parser = new XMLParser({
      ignoreAttributes: options.preserveAttributes === false,
      attributeNamePrefix: '@_',
      textNodeName: '#text',
      parseTagValue: true,
      parseAttributeValue: true,
      numberParseOptions: {
        hex: true,
        leadingZeros: false,
        eNotation: true,
      },
      trimValues: true,
      // Decode only the five predefined XML entities and numeric character
      // references. DOCTYPE/ENTITY are rejected above, so this does not enable
      // DTD/entity expansion. HTML entities such as &nbsp; remain literal.
      processEntities: true,
      htmlEntities: XML_PREDEFINED_ENTITIES,
    });

    let result;
    try {
      result = parser.parse(input);
    } catch (err) {
      throw new Error(`XML Parsing Error: ${err.message}`);
    }

    const space =
      options.indent === '4' ? 4 : options.indent === 'Compact' ? 0 : 2;
    return JSON.stringify(result, null, space);
  },
};
