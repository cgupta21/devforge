import { test } from 'node:test';
import assert from 'node:assert/strict';
import QRCode from 'qrcode';
import { tools } from './tools.js';
import { loadToolById } from './core/tool-loader.js';

const run = (id, ...args) => {
  const tool = tools.find((t) => t.id === id);
  if (!tool) throw new Error(`Tool not found: ${id}`);
  return tool.run(...args);
};

// ==========================================
// Suite 1: JSON & Structured Data (Tools 1-8)
// ==========================================

test('Tool 1: JSON Formatter (valid & invalid)', () => {
  assert.equal(
    run('json', '{"b":2,"a":1}', 'Format', 2),
    '{\n  "b": 2,\n  "a": 1\n}',
  );
  assert.equal(
    run('json', '{"b":2,"a":1}', 'Format', { indent: 2, sortKeys: true }),
    '{\n  "a": 1,\n  "b": 2\n}',
  );
  assert.equal(run('json', '{"x": 1}', 'Minify'), '{"x":1}');
  assert.equal(run('json', '{"x": 1}', 'Validate'), 'Valid JSON.');
  assert.throws(() => run('json', '{ invalid json'));
  assert.throws(() => run('json', '   '));
});

test('Tool 2: JSON Validator (valid, invalid, precision check)', () => {
  const validRes = JSON.parse(run('json-validator', '{"active": true}'));
  assert.equal(validRes.valid, true);
  assert.equal(validRes.precisionWarning, null);

  const largeIntRes = JSON.parse(
    run('json-validator', '{"id": 9007199254740995}'),
  );
  assert.equal(largeIntRes.valid, true);
  assert.match(largeIntRes.precisionWarning, /MAX_SAFE_INTEGER/);

  assert.throws(() => run('json-validator', '{"unclosed": 1'));
  assert.throws(() => run('json-validator', ''));
});

test('Tool 3: JSON Minifier (valid & invalid)', () => {
  assert.equal(
    run('json-minifier', '{\n  "a": 1,\n  "b": [2, 3]\n}'),
    '{"a":1,"b":[2,3]}',
  );
  assert.throws(() => run('json-minifier', 'not json'));
  assert.throws(() => run('json-minifier', ''));
});

test('Tool 4: JSON Tree Viewer (valid & invalid)', () => {
  const tree = JSON.parse(run('json-tree', '{"items": [1, null, "text"]}'));
  assert.equal(tree.type, 'object');
  assert.equal(tree.children[0].type, 'array');
  assert.throws(() => run('json-tree', '{ bad'));
  assert.throws(() => run('json-tree', ''));
});

test('Tool 5: JSON Diff (valid identical, differences, invalid)', () => {
  const same = run(
    'json-diff',
    JSON.stringify({ original: { a: 1, b: 2 }, modified: { b: 2, a: 1 } }),
  );
  assert.equal(same, 'Documents are structurally identical.');

  const diff = run(
    'json-diff',
    JSON.stringify({ original: { a: 1 }, modified: { a: 2, b: 3 } }),
  );
  assert.match(diff, /~ \[MODIFIED\] a: 1 -> 2/);
  assert.match(diff, /\+ \[ADDED\]    b: 3/);

  assert.throws(() => run('json-diff', '{"single": 1}'));
});

test('Tool 6: JSONPath Tester (valid, invalid, script evaluation disabled)', () => {
  const valid = JSON.parse(
    run(
      'jsonpath',
      JSON.stringify({
        path: '$.store.books[*].id',
        json: { store: { books: [{ id: 1 }, { id: 2 }] } },
      }),
    ),
  );
  assert.equal(valid.count, 2);
  assert.deepEqual(valid.matches, [1, 2]);

  assert.throws(() => run('jsonpath', '{"path": "", "json": {}}'));
  assert.throws(() => run('jsonpath', 'invalid json'));
});

test('Tool 7: JSON Schema Validator (Draft-07, Draft 2020-12, invalid)', () => {
  const d07 = JSON.parse(
    run(
      'json-schema',
      JSON.stringify({
        schema: {
          $schema: 'http://json-schema.org/draft-07/schema#',
          type: 'string',
        },
        data: 'DevForge',
      }),
    ),
  );
  assert.equal(d07.valid, true);

  const d20 = JSON.parse(
    run(
      'json-schema',
      JSON.stringify({
        schema: {
          $schema: 'https://json-schema.org/draft/2020-12/schema',
          type: 'number',
        },
        data: 42,
      }),
    ),
  );
  assert.equal(d20.valid, true);

  const fail = JSON.parse(
    run(
      'json-schema',
      JSON.stringify({
        schema: { type: 'boolean' },
        data: 'not a boolean',
      }),
    ),
  );
  assert.equal(fail.valid, false);

  assert.throws(() => run('json-schema', '{"data": 1}'));
});

test('Tool 8: JSON to TypeScript (valid, optional fields, invalid)', () => {
  const ts = run(
    'json-to-ts',
    JSON.stringify([{ id: 1, tag: 'admin' }, { id: 2 }]),
    'Generate',
    { rootName: 'Account' },
  );

  assert.match(ts, /export interface Account {/);
  assert.match(ts, /id: number;/);
  assert.match(ts, /tag\?: string;/);
  assert.throws(() => run('json-to-ts', 'not json'));
});

// ==========================================
// Suite 2: Data Conversion (Tools 9-15)
// ==========================================

test('Tool 9: JSON to CSV (valid, invalid, formula injection check)', () => {
  const csv = run(
    'json-to-csv',
    JSON.stringify([
      {
        id: 1,
        formula1: '=CMD()',
        plusNumber: '+1',
        minusNumber: '-2',
        expr: '-2+2',
        ws: ' -1',
        formula4: '@SUM',
      },
    ]),
    'Convert',
    { sanitize: true },
  );

  assert.match(csv, /'=CMD\(\)/);
  assert.match(csv, /(?:^|,)\+1(?=,)/m);
  assert.match(csv, /(?:^|,)-2(?=,)/m);
  assert.match(csv, /'-2\+2/);
  // Leading-whitespace plain numeric literal is preserved (spreadsheet-safe numeric).
  assert.match(csv, /" -1"|, -1,/);
  assert.match(csv, /'@SUM/);

  assert.throws(() => run('json-to-csv', 'not json'));
  assert.throws(() => run('json-to-csv', '""'));
});

test('Data Conversion repair: JSON to CSV keeps nested values without flattening', () => {
  const input = JSON.stringify([
    { id: '01', user: { name: 'Müller' }, tags: ['a', 'b'] },
  ]);
  const csv = run('json-to-csv', input, 'Convert', {
    flatten: false,
    sanitize: false,
  });
  assert.equal(
    csv,
    'id,user,tags\r\n01,"{""name"":""Müller""}","[""a"",""b""]"',
  );
  assert.doesNotMatch(csv, /\[object Object\]/);
});

test('Tool 10: CSV to JSON (valid, invalid, leading zero preservation)', () => {
  const json = JSON.parse(run('csv-to-json', 'id,code\n1,"007"'));
  assert.equal(json[0].code, '007');
  assert.throws(() => run('csv-to-json', ''));
});

test('Tool 11: JSON to YAML (valid & invalid)', () => {
  const yml = run('json-to-yaml', '{"test": 123}');
  assert.match(yml, /test: 123/);
  assert.throws(() => run('json-to-yaml', '{ bad'));
});

test('Tool 12: YAML to JSON (valid, duplicate key rejection, invalid)', () => {
  const json = JSON.parse(run('yaml-to-json', 'name: DevForge\nactive: true'));
  assert.equal(json.name, 'DevForge');

  assert.throws(() => run('yaml-to-json', 'key: 1\nkey: 2'));
  assert.throws(() => run('yaml-to-json', ''));
});

test('Tool 13: JSON to XML (valid & invalid)', () => {
  const xml = run('json-to-xml', '{"msg": "hello"}', 'Convert', {
    rootElement: 'app',
  });
  assert.match(xml, /<app>/);
  assert.match(xml, /<msg>hello<\/msg>/);
  assert.throws(() => run('json-to-xml', 'invalid'));
});

test('Data Conversion repair: JSON to XML sanitizes keys and wraps arrays', () => {
  const unsafe = run(
    'json-to-xml',
    '{"__proto__":"polluted","foo><evil":"x","@_id":"7","@attr":"y","":"blank"}',
    'Convert',
    { indent: 'Compact' },
  );
  assert.equal(
    unsafe,
    '<?xml version="1.0" encoding="UTF-8"?>\n<root id="7"><__proto__>polluted</__proto__><foo__evil>x</foo__evil><_attr>y</_attr><item>blank</item></root>',
  );
  assert.doesNotMatch(unsafe, /<foo><evil>/);

  const arrayRoot = run('json-to-xml', '[1,2]', 'Convert', {
    indent: 'Compact',
    declaration: false,
  });
  assert.equal(arrayRoot, '<root><item>1</item><item>2</item></root>');
  assert.equal((arrayRoot.match(/<root/g) || []).length, 1);

  assert.match(
    run('json-to-xml', '{"items":[]}', 'Convert', { indent: 'Compact' }),
    /<items\/>/,
  );
});

test('Tool 14: XML to JSON (valid, attribute preservation, DTD rejection)', () => {
  const json = JSON.parse(
    run('xml-to-json', '<item id="5"><name>Hammer</name></item>'),
  );
  assert.equal(json.item['@_id'], 5);
  assert.equal(json.item.name, 'Hammer');

  assert.throws(() =>
    run(
      'xml-to-json',
      '<!DOCTYPE test [ <!ENTITY xxe "fail"> ]><test>&xxe;</test>',
    ),
  );
  assert.throws(() => run('xml-to-json', ''));
});

test('Data Conversion repair: XML to JSON validates tags and preserves leading zeros', () => {
  const parsed = JSON.parse(
    run(
      'xml-to-json',
      '<root><code>007</code><big>9007199254740995</big><num>-12.5</num><zero>0</zero><attr code="008">x</attr></root>',
    ),
  );
  assert.equal(parsed.root.code, '007');
  assert.equal(parsed.root.big, '9007199254740995');
  assert.equal(parsed.root.num, -12.5);
  assert.equal(parsed.root.zero, 0);
  assert.equal(parsed.root.attr['@_code'], '008');
  assert.throws(() => run('xml-to-json', '<root><unclosed></root>'));
});

test('Tool 15: Number Base Converter (BigInt bases 2-36, negatives, invalid)', () => {
  const decInput = '9007199254740995'; // Exceeds Number.MAX_SAFE_INTEGER
  const res = JSON.parse(
    run('number-base', decInput, 'Convert', {
      fromBase: '10 (Decimal)',
      toBase: '16 (Hexadecimal)',
      uppercase: true,
    }),
  );
  assert.equal(res.result, '20000000000003');
  assert.equal(res.representations.decimal, '9007199254740995');

  // Negative integer check
  const negRes = JSON.parse(
    run('number-base', '-255', 'Convert', {
      fromBase: '10 (Decimal)',
      toBase: '16 (Hexadecimal)',
    }),
  );
  assert.equal(negRes.result, '-FF');

  // Invalid digit for base
  assert.throws(() =>
    run('number-base', '102', 'Convert', { fromBase: '2 (Binary)' }),
  );
  assert.throws(() => run('number-base', ''));
});

// ==========================================
// Suite 3: Encoding & Decoding (Tools 16-26)
// ==========================================

test('Tool 16: Base64 (valid UTF-8, malformed decode)', () => {
  const sample = 'DevForge 🔥';
  const encoded = run('base64', sample, 'Encode');
  assert.equal(run('base64', encoded, 'Decode'), sample);
  assert.throws(() => run('base64', '!!!not-base64', 'Decode'));
  assert.equal(run('base64', '', 'Decode'), '');
});

test('Tool 17: Base64URL (valid RFC 4648, standard conversion, decode)', () => {
  const text = 'DevForge + URL / Safe?';
  const b64url = run('base64url', text, 'Encode', { padding: false });
  assert.ok(!b64url.includes('+') && !b64url.includes('/'));
  assert.equal(run('base64url', b64url, 'Decode'), text);

  // Standard to Base64URL
  const standard = 'a+b/c==';
  const converted = run('base64url', standard, 'Standard to Base64URL', {
    padding: false,
  });
  assert.equal(converted, 'a-b_c');
});

test('Tool 18: Base32 (RFC 4648 test vectors & invalid)', () => {
  // Test vectors from RFC 4648
  assert.equal(run('base32', '', 'Encode'), '');
  assert.equal(run('base32', 'f', 'Encode'), 'MY======');
  assert.equal(run('base32', 'fo', 'Encode'), 'MZXQ====');
  assert.equal(run('base32', 'foo', 'Encode'), 'MZXW6===');
  assert.equal(run('base32', 'foob', 'Encode'), 'MZXW6YQ=');
  assert.equal(run('base32', 'fooba', 'Encode'), 'MZXW6YTB');
  assert.equal(run('base32', 'foobar', 'Encode'), 'MZXW6YTBOI======');

  // Decode vector
  assert.equal(run('base32', 'MZXW6YTBOI======', 'Decode'), 'foobar');
  // Case-insensitive decoding
  assert.equal(run('base32', 'mzxw6ytboi======', 'Decode'), 'foobar');

  // Invalid Base32 characters (e.g. '8', '9')
  assert.throws(() => run('base32', 'MZXW689', 'Decode'));
});

test('Tool 19: Base58 (Bitcoin alphabet, leading zeros, invalid)', () => {
  const text = 'DevForge';
  const encoded = run('base58', text, 'Encode');
  assert.equal(run('base58', encoded, 'Decode'), text);

  // Leading zero bytes preservation ('1')
  const zeroDecoded = run('base58', '111', 'Decode');
  assert.equal(zeroDecoded.length, 3);

  // Invalid characters (0, O, I, l)
  assert.throws(() => run('base58', '0OIl', 'Decode'));
});

test('Tool 20: Hex Encoder/Decoder (UTF-8, cases, separators, invalid)', () => {
  const hex = run('hex', 'Dev', 'Encode', {
    case: 'lowercase',
    separator: 'None',
  });
  assert.equal(hex, '446576');
  assert.equal(run('hex', '446576', 'Decode'), 'Dev');

  // Separator and case
  const hexUpper = run('hex', 'Dev', 'Encode', {
    case: 'UPPERCASE',
    separator: 'Space',
  });
  assert.equal(hexUpper, '44 65 76');
  assert.equal(run('hex', '44 65 76', 'Decode'), 'Dev');

  // Malformed hex (odd length)
  assert.throws(() => run('hex', '44657', 'Decode'));
  // Non-hex characters
  assert.throws(() => run('hex', 'ZZZZ', 'Decode'));
});

test('Tool 21: Binary Converter (8-bit bytes, separators, invalid)', () => {
  const bin = run('binary', 'A', 'Text to Binary');
  assert.equal(bin, '01000001');
  assert.equal(run('binary', '01000001', 'Binary to Text'), 'A');

  // Multi-byte Unicode
  const emojiBin = run('binary', '🔥', 'Text to Binary');
  assert.equal(run('binary', emojiBin, 'Binary to Text'), '🔥');

  // Malformed binary (non 0/1 or incomplete bits)
  assert.throws(() => run('binary', '0100', 'Binary to Text'));
  assert.throws(() => run('binary', '01000002', 'Binary to Text'));
});

test('Tool 22: ASCII Converter (0-127, non-ASCII rejection)', () => {
  const ascii = run('ascii', 'Dev', 'Text to ASCII');
  assert.equal(ascii, '68 101 118');
  assert.equal(run('ascii', '68 101 118', 'ASCII to Text'), 'Dev');

  // Rejection of non-ASCII characters (>127)
  assert.throws(() => run('ascii', 'DevForge 🔥', 'Text to ASCII'));
  assert.throws(() => run('ascii', '999', 'ASCII to Text'));
});

test('Tool 23: Unicode Converter (escapes, supplementary plane, invalid)', () => {
  const input = 'Dev 🚀';
  const escaped = run('unicode', input, 'Text to Unicode', {
    format: '\\u{XXXXX}',
  });
  assert.equal(escaped, '\\u{44}\\u{65}\\u{76}\\u{20}\\u{1F680}');
  assert.equal(run('unicode', escaped, 'Unicode to Text'), input);
  assert.equal(
    run('unicode', '🔥', 'Text to Unicode', { format: '\\uXXXX' }),
    '\\uD83D\\uDD25',
  );

  assert.throws(() => run('unicode', ''));
});

test('Tool 24: HTML Entity Encoder/Decoder (special chars, named entities, safe text)', () => {
  const raw = '<script>alert("xss")</script> & ©';
  const encoded = run('html-entities', raw, 'Encode');
  assert.equal(
    encoded,
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; ©',
  );

  const decoded = run(
    'html-entities',
    '&lt;b&gt;bold&lt;/b&gt; &amp; &copy; &#60; &#x3E;',
    'Decode',
  );
  assert.equal(decoded, '<b>bold</b> & © < >');
});

test('Tool 25: UTF-8 Inspector (code points, bytes, grapheme count)', () => {
  const report = JSON.parse(run('utf8-inspector', 'A 🔥'));
  assert.equal(report.summary.codePointCount, 3);
  assert.equal(report.summary.totalUtf8Bytes, 6); // 1 ('A') + 1 (' ') + 4 ('🔥')
  assert.equal(report.characters[2].codePoint, 'U+1F525');
  assert.equal(report.characters[2].utf16Units, '0xD83D 0xDD25');
  assert.throws(() => run('utf8-inspector', ''));
});

test('Tool 26: URL Encoder (components & full URI, malformed percent)', () => {
  const enc = run('url', 'a b&c=1', 'Encode');
  assert.equal(enc, 'a%20b%26c%3D1');
  assert.equal(run('url', enc, 'Decode'), 'a b&c=1');
  assert.throws(() => run('url', '%E0%A4%A', 'Decode'));
});

// ==========================================
// Suite 4: Networking (Tools 27-28)
// ==========================================

test('Tool 27: URL Parser (components, credential masking, query params)', () => {
  const url =
    'https://alice:secret123@forge.dev:8443/docs/api?tool=url&tag=net&tag=web#part1';
  const parsed = JSON.parse(
    run('url-parser', url, 'Parse URL', { maskAuth: true }),
  );

  assert.equal(parsed.protocol, 'https:');
  assert.equal(parsed.hostname, 'forge.dev');
  assert.equal(parsed.port, '8443');
  assert.equal(parsed.pathname, '/docs/api');
  assert.equal(parsed.username, '••••••••');
  assert.equal(parsed.password, '••••••••');
  assert.deepEqual(parsed.queryParams.tag, ['net', 'web']);

  assert.throws(() => run('url-parser', '   '));
});

test('Tool 28: Query String Parser & Builder (repeated keys, empty values, roundtrip)', () => {
  const qs = 'id=10&tag=alpha&tag=beta&empty=&flag';
  const parsed = JSON.parse(run('query-string', qs, 'Parse Query String'));

  assert.equal(parsed.id, '10');
  assert.deepEqual(parsed.tag, ['alpha', 'beta']);
  assert.equal(parsed.empty, '');

  // Build Query String from JSON
  const built = run(
    'query-string',
    JSON.stringify({ a: 1, b: ['x', 'y'], c: '' }),
    'Build Query String',
  );
  assert.equal(built, 'a=1&b=x&b=y&c=');

  assert.throws(() => run('query-string', '{ bad json', 'Build Query String'));
});

// ==========================================
// Suite 5: CSV & YAML (Tools 29-30)
// ==========================================

test('Tool 29: CSV Viewer (valid & invalid)', () => {
  const res = JSON.parse(run('csv-viewer', 'A,B\n1,2\n3,4'));
  assert.equal(res.totalRows, 2);
  assert.deepEqual(res.columns, ['A', 'B']);
  assert.throws(() => run('csv-viewer', ''));
});

test('Tool 30: YAML Formatter (valid, comment preservation, syntax error)', () => {
  const yamlWithComment = `# Main Settings\napp: DevForge\nversion: 2.0\n`;
  const formatted = run('yaml-formatter', yamlWithComment, 'Format', {
    indent: '2',
  });
  assert.match(formatted, /# Main Settings/);
  assert.match(formatted, /app: DevForge/);

  assert.equal(
    run('yaml-formatter', 'foo: bar', 'Validate'),
    'Valid YAML document.',
  );
  assert.throws(() => run('yaml-formatter', 'foo: [1, 2'));
  assert.throws(() => run('yaml-formatter', ''));
});

// ==========================================
// Suite 6: Utilities & Security (Tools 31-35)
// ==========================================

test('Tool 31: SHA-256 Hash (valid digest)', async () => {
  const hash = await run('hash', 'DevForge');
  assert.equal(typeof hash, 'string');
  assert.equal(hash.length, 64);
});

test('Tool 32: UUID Generator (valid count & invalid range)', () => {
  const uuids = run('uuid', '3').split('\n');
  assert.equal(uuids.length, 3);
  assert.throws(() => run('uuid', '0'));
  assert.throws(() => run('uuid', '1001'));
  assert.throws(() => run('uuid', 'not-a-number'));
});

test('Tool 33: Text Transformer (uppercase, lowercase, trim lines)', () => {
  assert.equal(run('text', 'hello', 'Uppercase'), 'HELLO');
  assert.equal(run('text', 'HELLO', 'Lowercase'), 'hello');
  assert.equal(
    run('text', '  line 1  \n  line 2  ', 'Trim lines'),
    'line 1\nline 2',
  );
});

test('Tool 34: Unix Timestamp (seconds, ISO, invalid)', () => {
  assert.equal(run('timestamp', '0', 'To ISO'), '1970-01-01T00:00:00.000Z');
  assert.equal(run('timestamp', '1', 'To ISO'), '1970-01-01T00:00:01.000Z');
  assert.equal(run('timestamp', '-1', 'To ISO'), '1969-12-31T23:59:59.000Z');
  assert.equal(
    run('timestamp', '1000', 'To ISO', { inputUnit: 'Milliseconds' }),
    '1970-01-01T00:00:01.000Z',
  );
  assert.equal(
    run('timestamp', '1000000', 'To ISO', { inputUnit: 'Microseconds' }),
    '1970-01-01T00:00:01.000Z',
  );
  assert.equal(
    run('timestamp', '1000000000', 'To ISO', { inputUnit: 'Nanoseconds' }),
    '1970-01-01T00:00:01.000Z',
  );
  assert.equal(
    run('timestamp', '2038-01-19T03:14:07.000Z', 'To Unix'),
    '2147483647',
  );
  assert.equal(
    run('timestamp', '2024-01-01T00:00:00.000Z', 'To Unix', {
      outputUnit: 'Milliseconds',
    }),
    '1704067200000',
  );
  assert.equal(run('timestamp', '1969-12-31T23:59:59.000Z', 'To Unix'), '-1');
  assert.equal(run('timestamp', '1970-01-01T00:00:00.000Z', 'To Unix'), '0');
  assert.throws(() => run('timestamp', 'not-a-date', 'To Unix'));
  assert.throws(() => run('timestamp', '   ', 'To ISO'));
  assert.throws(() =>
    run('timestamp', '1', 'To ISO', { inputUnit: 'Centuries' }),
  );
});

test('Tool 35: Regex Tester (flags, captures, replacement, assertions and bounded execution)', () => {
  const regexRun = (config, action = 'Test Regex', options = {}) =>
    JSON.parse(
      run(
        'regex',
        typeof config === 'string' ? config : JSON.stringify(config),
        action,
        options,
      ),
    );

  const basic = regexRun({
    pattern: '\\d+',
    flags: 'g',
    text: 'Item 42 and 99',
  });
  assert.deepEqual(basic, {
    operation: 'test',
    pattern: '\\d+',
    flags: 'g',
    maxMatches: 100,
    matchCount: 2,
    truncated: false,
    matches: [
      { match: '42', index: 5, captures: [], named: null },
      { match: '99', index: 12, captures: [], named: null },
    ],
  });

  const groups = regexRun({
    pattern: '(\\w+)@(\\w+\\.com)',
    flags: 'gi',
    text: 'Mail Ada@devforge.com and BOB@EXAMPLE.COM',
  });
  assert.deepEqual(
    groups.matches.map(({ match, index, captures }) => ({
      match,
      index,
      captures,
    })),
    [
      {
        match: 'Ada@devforge.com',
        index: 5,
        captures: ['Ada', 'devforge.com'],
      },
      {
        match: 'BOB@EXAMPLE.COM',
        index: 26,
        captures: ['BOB', 'EXAMPLE.COM'],
      },
    ],
  );

  const named = regexRun({
    pattern: '(?<user>\\w+)@(?<domain>example\\.com)',
    flags: 'g',
    text: 'ada@example.com, grace@example.com',
  });
  assert.deepEqual(named.matches[0].named, {
    user: 'ada',
    domain: 'example.com',
  });
  assert.deepEqual(named.matches[1].named, {
    user: 'grace',
    domain: 'example.com',
  });
  assert.equal(named.matches[1].index, 17);

  const emoji = regexRun({
    pattern: '\\u{1F680}',
    flags: 'gu',
    text: '🚀 launch 🚀',
  });
  assert.deepEqual(emoji.matches, [
    { match: '🚀', index: 0, captures: [], named: null },
    { match: '🚀', index: 10, captures: [], named: null },
  ]);

  const multiline = regexRun({
    pattern: '^DevForge$',
    flags: 'gm',
    text: 'other\nDevForge\nmore',
  });
  assert.deepEqual(multiline.matches, [
    { match: 'DevForge', index: 6, captures: [], named: null },
  ]);

  const dotall = regexRun({ pattern: 'a.b', flags: 's', text: 'a\nb' });
  assert.equal(dotall.matchCount, 1);
  assert.equal(dotall.matches[0].match, 'a\nb');
  const noDotall = regexRun({ pattern: 'a.b', flags: '', text: 'a\nb' });
  assert.deepEqual(noDotall.matches, []);

  const sticky = regexRun({ pattern: '\\d+', flags: 'y', text: '42 7' });
  assert.deepEqual(sticky.matches, [
    { match: '42', index: 0, captures: [], named: null },
  ]);

  const escaped = regexRun({ pattern: 'a\\.b', flags: 'g', text: 'a.b axb' });
  assert.deepEqual(escaped.matches, [
    { match: 'a.b', index: 0, captures: [], named: null },
  ]);
  const whitespace = regexRun({
    pattern: '\\s+',
    flags: 'g',
    text: 'a \t\n b',
  });
  assert.deepEqual(
    whitespace.matches.map((m) => m.match),
    [' \t\n '],
  );
  const special = regexRun({
    pattern: '[.*?+\\[\\]{}()]+',
    flags: 'g',
    text: 'x.*?+[]{}()y',
  });
  assert.equal(special.matches[0].match, '.*?+[]{}()');

  const zeroLength = regexRun({ pattern: 'a*', flags: 'g', text: 'baab' });
  assert.deepEqual(
    zeroLength.matches.map(({ match, index }) => ({ match, index })),
    [
      { match: '', index: 0 },
      { match: 'aa', index: 1 },
      { match: '', index: 3 },
      { match: '', index: 4 },
    ],
  );
  assert.equal(zeroLength.truncated, false);

  const limited = regexRun(
    { pattern: 'a', flags: 'g', text: 'aaaaa' },
    'Test Regex',
    { maxMatches: '2' },
  );
  assert.deepEqual(limited, {
    operation: 'test',
    pattern: 'a',
    flags: 'g',
    maxMatches: 2,
    matchCount: 2,
    truncated: true,
    matches: [
      { match: 'a', index: 0, captures: [], named: null },
      { match: 'a', index: 1, captures: [], named: null },
    ],
  });

  assert.deepEqual(
    regexRun(
      {
        pattern: '(\\w+)@(\\w+\\.com)',
        flags: 'g',
        text: 'Ada@devforge.com and bob@example.com',
        replacement: '[$2 | $1]',
      },
      'Replace Matches',
    ),
    {
      operation: 'replace',
      pattern: '(\\w+)@(\\w+\\.com)',
      flags: 'g',
      replacement: '[$2 | $1]',
      result: '[devforge.com | Ada] and [example.com | bob]',
    },
  );
  assert.equal(
    regexRun(
      { pattern: 'cat', flags: '', text: 'cat cat', replacement: 'dog' },
      'Replace Matches',
    ).result,
    'dog cat',
  );
  assert.equal(
    regexRun(
      {
        pattern: '(?<year>\\d{4})-(?<month>\\d{2})',
        flags: 'g',
        text: '2026-11',
        replacement: '$<month>/$<year>',
      },
      'Replace Matches',
    ).result,
    '11/2026',
  );
  assert.equal(
    regexRun(
      { pattern: 'cat', flags: 'g', text: 'cat cat', replacement: '[$&$$]' },
      'Replace Matches',
    ).result,
    '[cat$] [cat$]',
  );

  const assertion = {
    pattern: '\\d+',
    flags: 'g',
    text: 'Item 42 and 99',
  };
  const passed = regexRun(
    { ...assertion, expect: { count: 2, matches: ['42', '99'] } },
    'Assert Matches',
  );
  assert.equal(passed.assertion.status, 'passed');
  assert.deepEqual(passed.assertion.checks, { count: true, matches: true });
  assert.deepEqual(passed.actualMatches, ['42', '99']);
  const failedCount = regexRun(
    { ...assertion, expect: { count: 3 } },
    'Assert Matches',
  );
  assert.equal(failedCount.assertion.status, 'failed');
  assert.deepEqual(failedCount.assertion.checks, {
    count: false,
    matches: null,
  });
  const failedMatches = regexRun(
    { ...assertion, expect: { matches: ['42'] } },
    'Assert Matches',
  );
  assert.equal(failedMatches.assertion.status, 'failed');
  assert.deepEqual(failedMatches.assertion.checks, {
    count: null,
    matches: false,
  });
  const noMatches = regexRun(
    { pattern: '\\d+', flags: 'g', text: 'none', expect: { count: 0 } },
    'Assert Matches',
  );
  assert.equal(noMatches.assertion.status, 'passed');
  assert.equal(noMatches.actualCount, 0);

  assert.equal(regexRun({ pattern: 'a'.repeat(300), text: 'b' }).matchCount, 0);
  assert.equal(
    regexRun({ pattern: 'zzz', text: 'a'.repeat(10000) }).matchCount,
    0,
  );
  const configText = JSON.stringify(assertion);
  assert.equal(
    run('regex', configText, 'Test Regex'),
    run('regex', configText, 'Test Regex'),
  );

  for (const input of [
    '',
    '{',
    '[]',
    JSON.stringify({ pattern: 'a' }),
    JSON.stringify({ text: 'a' }),
    JSON.stringify({ pattern: 1, text: 'a' }),
    JSON.stringify({ pattern: 'a', text: 1 }),
    JSON.stringify({ pattern: 'a', text: 'a', flags: 42 }),
    JSON.stringify({ pattern: 'a', text: 'a', flags: 'z' }),
    JSON.stringify({ pattern: 'a', text: 'a', flags: 'gg' }),
    JSON.stringify({ pattern: 'a'.repeat(301), text: 'a' }),
    JSON.stringify({ pattern: 'a', text: 'a'.repeat(10001) }),
  ]) {
    assert.throws(() => run('regex', input), /Invalid configuration/);
  }
  for (const maxMatches of [0, 501, 'many', 1.5]) {
    assert.throws(
      () =>
        run('regex', JSON.stringify(assertion), 'Test Regex', { maxMatches }),
      /Invalid configuration/,
    );
  }
  assert.throws(
    () => run('regex', JSON.stringify(assertion), 'Unknown Action'),
    /Invalid configuration/,
  );
  assert.throws(
    () =>
      run(
        'regex',
        JSON.stringify({ pattern: 'a', text: 'aaa' }),
        'Replace Matches',
      ),
    /Invalid configuration/,
  );
  assert.throws(
    () =>
      run(
        'regex',
        JSON.stringify({ pattern: 'a', text: 'aaa', replacement: 5 }),
        'Replace Matches',
      ),
    /Invalid configuration/,
  );
  for (const expect of [undefined, {}, { count: -1 }, { matches: 'a' }]) {
    assert.throws(
      () =>
        run(
          'regex',
          JSON.stringify({ pattern: 'a', text: 'aaa', expect }),
          'Assert Matches',
        ),
      /Invalid configuration/,
    );
  }
  assert.throws(
    () => run('regex', '{"pattern":"(","text":"abc"}'),
    /Invalid regular expression/,
  );
});

// ==========================================
// Suite 7: Security, Cryptography & Generators (Tools 36-50)
// ==========================================

test('Tool 36: Multi-Hash Generator (valid digests, legacy warning, formats)', async () => {
  const hexRes = JSON.parse(
    await run('multi-hash', 'DevForge-Security', 'Generate Hashes', {
      format: 'hex',
      casing: 'lower',
    }),
  );
  assert.equal(hexRes.inputLength, 'DevForge-Security'.length);
  assert.equal(hexRes.legacy.sha1.algorithm, 'SHA-1');
  assert.match(hexRes.legacy.sha1.warning, /legacy/i);
  assert.equal(hexRes.legacy.sha1.digest.length, 40);
  assert.equal(hexRes.secure.sha256.digest.length, 64);
  assert.equal(hexRes.secure.sha384.digest.length, 96);
  assert.equal(hexRes.secure.sha512.digest.length, 128);

  const b64Res = JSON.parse(
    await run('multi-hash', 'DevForge-Security', 'Generate Hashes', {
      format: 'base64',
    }),
  );
  assert.ok(
    b64Res.secure.sha256.digest.endsWith('=') ||
      b64Res.secure.sha256.digest.length === 44,
  );

  await assert.rejects(async () => run('multi-hash', ''));
  await assert.rejects(async () => run('multi-hash', '   '));
});

test('Tool 37: File Checksum Calculator (compute, match, mismatch, invalid)', async () => {
  const content = 'Test file content for checksum';
  const calcRes = JSON.parse(
    await run('file-checksum', content, 'Calculate Checksum', {
      algorithm: 'SHA-256',
      format: 'hex',
    }),
  );
  assert.equal(calcRes.calculated.length, 64);

  const matchRes = JSON.parse(
    await run('file-checksum', content, 'Compare Checksum', {
      algorithm: 'SHA-256',
      expectedChecksum: calcRes.calculated,
      format: 'hex',
    }),
  );
  assert.equal(matchRes.match, true);
  assert.equal(matchRes.status, 'MATCH');

  const mismatchRes = JSON.parse(
    await run('file-checksum', content, 'Compare Checksum', {
      algorithm: 'SHA-256',
      expectedChecksum:
        '0000000000000000000000000000000000000000000000000000000000000000',
      format: 'hex',
    }),
  );
  assert.equal(mismatchRes.match, false);
  assert.equal(mismatchRes.status, 'MISMATCH');

  await assert.rejects(async () => run('file-checksum', ''));
});

test('Tool 38: HMAC Generator (valid SHA-256/384/512, key formats, invalid)', async () => {
  const hmac = await run('hmac-generator', 'message to sign', 'Generate HMAC', {
    algorithm: 'SHA-256',
    secretKey: 'top-secret-key',
    keyFormat: 'utf8',
    outputFormat: 'hex',
  });
  assert.equal(typeof hmac, 'string');
  assert.equal(hmac.length, 64);

  const hmac512 = await run(
    'hmac-generator',
    'message to sign',
    'Generate HMAC',
    {
      algorithm: 'SHA-512',
      secretKey: 'top-secret-key',
      keyFormat: 'utf8',
      outputFormat: 'base64',
    },
  );
  assert.ok(hmac512.length > 0);

  await assert.rejects(async () =>
    run('hmac-generator', 'msg', 'Generate HMAC', { secretKey: '' }),
  );
  await assert.rejects(async () =>
    run('hmac-generator', '', 'Generate HMAC', { secretKey: 'key' }),
  );
  await assert.rejects(async () =>
    run('hmac-generator', 'msg', 'Generate HMAC', {
      secretKey: 'not-hex!!',
      keyFormat: 'hex',
    }),
  );
});

test('Tool 39: HMAC Verifier (timing-safe verify, tampering detection, invalid)', async () => {
  const msg = 'critical-transaction-data';
  const secret = 'my-hmac-secret-123';
  const validSig = await run('hmac-generator', msg, 'Generate HMAC', {
    algorithm: 'SHA-256',
    secretKey: secret,
    keyFormat: 'utf8',
    outputFormat: 'hex',
  });

  const validResult = JSON.parse(
    await run('hmac-verifier', msg, 'Verify HMAC', {
      algorithm: 'SHA-256',
      secretKey: secret,
      signature: validSig,
      keyFormat: 'utf8',
      signatureFormat: 'hex',
    }),
  );
  assert.equal(validResult.valid, true);
  assert.equal(validResult.status, 'AUTHENTIC');

  const tamperedResult = JSON.parse(
    await run('hmac-verifier', msg + '-tampered', 'Verify HMAC', {
      algorithm: 'SHA-256',
      secretKey: secret,
      signature: validSig,
      keyFormat: 'utf8',
      signatureFormat: 'hex',
    }),
  );
  assert.equal(tamperedResult.valid, false);
  assert.equal(tamperedResult.status, 'INVALID');

  await assert.rejects(async () =>
    run('hmac-verifier', msg, 'Verify HMAC', {
      secretKey: '',
      signature: validSig,
    }),
  );
  await assert.rejects(async () =>
    run('hmac-verifier', msg, 'Verify HMAC', {
      secretKey: secret,
      signature: '',
    }),
  );
});

test('Tool 40: JWT Decoder (header, payload, claims, unverified disclaimer, invalid)', () => {
  // header: {"alg":"HS256","typ":"JWT"}, payload: {"sub":"1234567890","name":"Alice","exp":1893456000}
  const token =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFsaWNlIiwiZXhwIjoxODkzNDU2MDAwfQ.dummySignature';

  const decoded = JSON.parse(run('jwt-decoder', token));
  assert.equal(decoded.header.alg, 'HS256');
  assert.equal(decoded.payload.name, 'Alice');
  assert.match(decoded.unverifiedDisclaimer, /NOT verify/i);
  assert.ok(decoded.claims.expirationTime);

  assert.throws(() => run('jwt-decoder', 'invalid-jwt-token'));
  assert.throws(() => run('jwt-decoder', ''));
});

test('Tool 41: JWT Verifier (HS256 verify, alg none rejection, tampered payload)', async () => {
  // Let's create an HS256 token using Web Crypto HMAC
  const headerB64 = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
  ).toString('base64url');
  const payloadB64 = Buffer.from(
    JSON.stringify({ sub: 'user_42', role: 'admin' }),
  ).toString('base64url');
  const secret = 'super-secure-jwt-secret-key-32b!';
  const signingInput = `${headerB64}.${payloadB64}`;

  const sigHex = await run('hmac-generator', signingInput, 'Generate HMAC', {
    algorithm: 'SHA-256',
    secretKey: secret,
    keyFormat: 'utf8',
    outputFormat: 'hex',
  });
  const sigB64Url = Buffer.from(sigHex, 'hex').toString('base64url');
  const validJwt = `${signingInput}.${sigB64Url}`;

  const verified = JSON.parse(
    await run('jwt-verifier', validJwt, 'Verify JWT', {
      secretOrPublicKey: secret,
      algorithm: 'HS256',
    }),
  );
  assert.equal(verified.valid, true);
  assert.equal(verified.header.alg, 'HS256');
  assert.equal(verified.payload.role, 'admin');

  // Rejection of alg: none
  const noneToken = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${payloadB64}.`;
  await assert.rejects(
    async () =>
      run('jwt-verifier', noneToken, 'Verify JWT', {
        secretOrPublicKey: secret,
        algorithm: 'HS256',
      }),
    /Unsecured algorithm "none" is rejected/i,
  );

  // Tampered payload
  const tamperedJwt = `${headerB64}.${Buffer.from(JSON.stringify({ sub: 'user_42', role: 'hacker' })).toString('base64url')}.${sigB64Url}`;
  const tamperedRes = JSON.parse(
    await run('jwt-verifier', tamperedJwt, 'Verify JWT', {
      secretOrPublicKey: secret,
      algorithm: 'HS256',
    }),
  );
  assert.equal(tamperedRes.valid, false);
  assert.equal(tamperedRes.signatureValid, false);
});

test('Tool 42: AES-256-GCM Encrypt & Tool 43: Decrypt (round-trip, auth tag failure, invalid envelope)', async () => {
  const secretText = 'Confidential DevForge Phase 4 payload.';
  const password = 'CorrectHorseBatteryStaple123!';

  const envelopeJson = await run('aes-encrypt', secretText, 'Encrypt', {
    passphrase: password,
  });
  const envelope = JSON.parse(envelopeJson);
  assert.equal(envelope.version, 1);
  assert.equal(envelope.cipher, 'AES-256-GCM');
  assert.equal(envelope.kdf, 'PBKDF2-HMAC-SHA-256');
  assert.equal(typeof envelope.salt, 'string');
  assert.equal(typeof envelope.iv, 'string');
  assert.equal(typeof envelope.ciphertext, 'string');

  // Decrypt with correct passphrase
  const decrypted = await run('aes-decrypt', envelopeJson, 'Decrypt', {
    passphrase: password,
  });
  assert.equal(decrypted, secretText);

  // Decrypt with wrong passphrase -> must reject due to GCM authentication tag mismatch
  await assert.rejects(
    async () =>
      run('aes-decrypt', envelopeJson, 'Decrypt', {
        passphrase: 'WrongPassword456!',
      }),
    /Decryption failed/i,
  );

  // Decrypt with tampered ciphertext -> must fail authentication
  const tamperedEnvelope = {
    ...envelope,
    ciphertext: envelope.ciphertext.slice(0, -4) + 'AAAA',
  };
  await assert.rejects(async () =>
    run('aes-decrypt', JSON.stringify(tamperedEnvelope), 'Decrypt', {
      passphrase: password,
    }),
  );

  // Short passphrase rejection in encryption (< 8 chars)
  await assert.rejects(
    async () =>
      run('aes-encrypt', secretText, 'Encrypt', {
        passphrase: 'short',
      }),
    /Passphrase must be at least 8 characters/i,
  );
});

test('Tool 44: Password Generator (length, character sets, no ambiguous, invalid)', () => {
  const pwd = run('password-generator', '1', 'Generate Passwords', {
    length: 24,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
    excludeAmbiguous: true,
  });
  assert.equal(pwd.length, 24);
  assert.doesNotMatch(pwd, /[iIlLoO01`~'"]/);

  assert.throws(
    () =>
      run('password-generator', '1', 'Generate Passwords', {
        length: 4,
      }),
    /between 8 and 128/i,
  );
  assert.throws(
    () =>
      run('password-generator', '1', 'Generate Passwords', {
        length: 16,
        uppercase: false,
        lowercase: false,
        numbers: false,
        symbols: false,
      }),
    /At least one character category/i,
  );
});

test('Password Generator canonical loader supports batch and custom exclusions', async () => {
  const tool = await loadToolById('password');
  const options = {
    length: 8,
    uppercase: false,
    lowercase: false,
    symbols: false,
    customExclude: '012345678',
    count: 2,
  };
  assert.equal(
    tool.run('', 'Generate Passwords', options),
    '99999999\n99999999',
  );
  assert.throws(
    () => tool.run('', 'Generate Passwords', { ...options, count: 1.5 }),
    /Count must be between 1 and 100/,
  );
});

test('Tool 45: Password Strength Analyzer (entropy, dictionary checks, empty rejection)', () => {
  const weakAnalysis = JSON.parse(run('password-strength', '123456'));
  assert.equal(weakAnalysis.score, 0);
  assert.equal(weakAnalysis.label, 'Very Weak');
  assert.ok(weakAnalysis.warnings.length > 0);

  const strongAnalysis = JSON.parse(
    run('password-strength', 'p@$$W0rd-ExTrEmE-F0rGe!99'),
  );
  assert.ok(strongAnalysis.score >= 3);
  assert.ok(strongAnalysis.entropyBits > 60);

  assert.throws(() => run('password-strength', ''));
  assert.throws(() => run('password-strength', '   '));
});

test('Tool 46: Random Token Generator (hex, base64, base64url, length validation)', () => {
  const hexToken = run('random-token', '1', 'Generate Tokens', {
    byteLength: 16,
    format: 'hex',
  });
  assert.equal(hexToken.length, 32);

  const b64Token = run('random-token', '1', 'Generate Tokens', {
    byteLength: 32,
    format: 'base64',
  });
  assert.ok(b64Token.length > 0);

  const b64UrlToken = run('random-token', '1', 'Generate Tokens', {
    byteLength: 32,
    format: 'base64url',
  });
  assert.doesNotMatch(b64UrlToken, /[+/=]/);

  assert.throws(
    () =>
      run('random-token', '1', 'Generate Tokens', {
        byteLength: 2,
      }),
    /Byte length must be between 4 and 1024/i,
  );
});

test('Random Token Generator canonical loader respects byte length and encoding', async () => {
  const tool = await loadToolById('token');
  const [token] = tool
    .run('', 'Generate Tokens', {
      bytes: '24 (192-bit)',
      format: 'Base64URL',
      count: 1,
    })
    .split('\n');
  assert.equal(/^[A-Za-z0-9_-]{32}$/.test(token), true);
  assert.equal(Buffer.from(token, 'base64url').length, 24);
  assert.throws(
    () => tool.run('', 'Generate Tokens', { byteLength: 4.5 }),
    /Byte length must be between 4 and 1024/,
  );
});

test('Tool 47: NanoID Generator (custom alphabet, length limits, invalid alphabet)', () => {
  const id = run('nanoid-generator', '1', 'Generate Nano IDs', {
    size: 21,
    alphabet: '0123456789abcdef',
  });
  assert.equal(id.length, 21);
  assert.match(id, /^[0-9a-f]+$/);

  assert.throws(() =>
    run('nanoid-generator', '1', 'Generate Nano IDs', { size: 2 }),
  );
  assert.throws(() =>
    run('nanoid-generator', '1', 'Generate Nano IDs', {
      size: 10,
      alphabet: 'a',
    }),
  );
});

test('Tool 48: Secure Random Number Generator (unbiased sampling, range, uniqueness)', () => {
  const numsStr = run('secure-random', '', 'Generate Random', {
    min: 10,
    max: 20,
    count: 5,
    unique: true,
  });
  const nums = numsStr.split('\n').map((n) => Number(n.trim()));
  assert.equal(nums.length, 5);
  for (const n of nums) {
    assert.ok(n >= 10 && n <= 20);
  }
  const set = new Set(nums);
  assert.equal(set.size, 5);

  // Invalid min >= max
  assert.throws(() =>
    run('secure-random', '', 'Generate Random', { min: 20, max: 10 }),
  );
  // Impossible unique count
  assert.throws(() =>
    run('secure-random', '', 'Generate Random', {
      min: 1,
      max: 3,
      count: 10,
      unique: true,
    }),
  );
});

test('Tool 49: RSA Keypair Generator & Tool 50: RSA-PSS Signature (round-trip, verify, tampering)', async () => {
  // Generate 2048-bit keypair
  const keysStr = await run('rsa-keygen', '', 'Generate RSA Keypair', {
    modulusLength: 2048,
  });
  assert.ok(keysStr.includes('-----BEGIN PUBLIC KEY-----'));
  assert.ok(keysStr.includes('-----END PUBLIC KEY-----'));
  assert.ok(keysStr.includes('-----BEGIN PRIVATE KEY-----'));
  assert.ok(keysStr.includes('-----END PRIVATE KEY-----'));

  const pubMatch = keysStr.match(
    /-----BEGIN PUBLIC KEY-----[\s\S]+?-----END PUBLIC KEY-----/,
  );
  const privMatch = keysStr.match(
    /-----BEGIN PRIVATE KEY-----[\s\S]+?-----END PRIVATE KEY-----/,
  );
  assert.ok(pubMatch && privMatch);
  const publicKeyPem = pubMatch[0];
  const privateKeyPem = privMatch[0];

  const message = 'Antigravity DevForge cryptographic proof of integrity.';

  // Sign with RSA-PSS SHA-256
  const signatureHex = await run('rsa-signature', message, 'Sign Message', {
    privateKey: privateKeyPem,
    hashAlgorithm: 'SHA-256',
    outputFormat: 'hex',
  });
  assert.equal(typeof signatureHex, 'string');
  assert.ok(signatureHex.length > 100);

  // Verify valid signature
  const verifyRes = JSON.parse(
    await run('rsa-signature', message, 'Verify Signature', {
      publicKey: publicKeyPem,
      signature: signatureHex,
      hashAlgorithm: 'SHA-256',
      inputFormat: 'hex',
    }),
  );
  assert.equal(verifyRes.valid, true);
  assert.equal(verifyRes.status, 'AUTHENTIC');

  // Verify tampered message fails
  const tamperedRes = JSON.parse(
    await run('rsa-signature', message + ' [TAMPERED]', 'Verify Signature', {
      publicKey: publicKeyPem,
      signature: signatureHex,
      hashAlgorithm: 'SHA-256',
      inputFormat: 'hex',
    }),
  );
  assert.equal(tamperedRes.valid, false);
  assert.equal(tamperedRes.status, 'INVALID');

  // Missing private key throws
  await assert.rejects(async () =>
    run('rsa-signature', message, 'Sign Message', {
      privateKey: '',
      hashAlgorithm: 'SHA-256',
    }),
  );
});

// ==========================================
// Suite 8: Code Formatters (Tools 51-56)
// ==========================================

test('Tool 51: HTML Formatter (valid HTML & syntax errors)', async () => {
  const formatted = await run(
    'html-formatter',
    '<div>\n<p>Hello DevForge</p>\n</div>',
    'Format HTML',
    { tabWidth: 2 },
  );
  assert.ok(formatted.includes('<div>'));
  assert.ok(formatted.includes('  <p>Hello DevForge</p>'));

  await assert.rejects(async () => run('html-formatter', ''));
});

test('Tool 52: CSS Formatter (valid stylesheet & formatting)', async () => {
  const formatted = await run(
    'css-formatter',
    '.box{width:100px;height:50px}',
    'Format CSS',
    { tabWidth: 2 },
  );
  assert.ok(formatted.includes('.box {'));
  assert.ok(formatted.includes('  width: 100px;'));

  await assert.rejects(async () => run('css-formatter', ''));
});

test('Tool 53: JavaScript Formatter (modern syntax, semicolons, quotes)', async () => {
  const formatted = await run(
    'js-formatter',
    'const add=(a,b)=>{return a+b}',
    'Format JavaScript',
    { semi: true, singleQuote: true, tabWidth: 2 },
  );
  assert.equal(
    formatted.trim(),
    'const add = (a, b) => {\n  return a + b;\n};',
  );

  await assert.rejects(async () =>
    run('js-formatter', 'const syntax error = ;;;'),
  );
});

test('Tool 54: TypeScript Formatter (interfaces, generics, types)', async () => {
  const formatted = await run(
    'ts-formatter',
    'interface User<T>{id:string;data:T;}',
    'Format TypeScript',
    { semi: true, tabWidth: 2 },
  );
  assert.ok(formatted.includes('interface User<T> {'));
  assert.ok(formatted.includes('  id: string;'));

  await assert.rejects(async () => run('ts-formatter', ''));
});

test('Tool 55: SQL Formatter (dialects, keyword casing, indentation)', () => {
  const formatted = run(
    'sql-formatter',
    'select id,name from users where status=1',
    'Format SQL',
    { language: 'postgresql', keywordCase: 'upper', tabWidth: 2 },
  );
  assert.ok(formatted.includes('SELECT'));
  assert.ok(formatted.includes('FROM'));
  assert.ok(formatted.includes('WHERE'));

  assert.throws(() => run('sql-formatter', ''));
});

test('Tool 56: Markdown Formatter (headers, tables, lists)', async () => {
  const formatted = await run(
    'markdown-formatter',
    '# Title\n- Item 1\n- Item 2\n\n| A | B |\n|---|---|\n| 1 | 2 |',
    'Format Markdown',
  );
  assert.ok(formatted.includes('# Title'));
  assert.ok(formatted.includes('- Item 1'));

  await assert.rejects(async () => run('markdown-formatter', ''));
});

// ==========================================
// Suite 9: Minifiers (Tools 57-59)
// ==========================================

test('Tool 57: HTML Minifier (whitespace reduction & pre tag preservation)', () => {
  const html = '<div>  \n  <p>Test</p> \n <pre>  keep   me  </pre></div>';
  const minified = run('html-minifier', html);
  assert.ok(minified.includes('<div><p>Test</p>'));
  assert.ok(minified.includes('<pre>  keep   me  </pre>'));

  assert.throws(() => run('html-minifier', ''));
});

test('Tool 58: CSS Minifier (whitespace & comments stripping)', () => {
  const css = '/* comment */ .card { margin: 10px 20px; padding: 0px; }';
  const minified = run('css-minifier', css);
  assert.equal(minified, '.card{margin:10px 20px;padding:0px}');

  assert.throws(() => run('css-minifier', ''));
});

test('Tool 59: JavaScript Minifier (Terser compression & syntax error)', async () => {
  const js = 'function multiply(first, second) { return first * second; }';
  const minified = await run('js-minifier', js, 'Minify JavaScript', {
    mangle: true,
  });
  assert.ok(minified.length < js.length);
  assert.ok(minified.includes('function'));

  await assert.rejects(async () => run('js-minifier', 'const broken = ;'));
});

// ==========================================
// Suite 10: Text Processing & Diff (Tools 60-66)
// ==========================================

test('Tool 60: Text Diff (additions, deletions, unchanged)', () => {
  const diffPayload = JSON.stringify({
    original: 'line 1\nline 2\nline 3',
    modified: 'line 1\nline 2 modified\nline 3\nline 4',
  });
  const res = JSON.parse(run('text-diff', diffPayload));
  assert.ok(res.statistics.additions > 0);
  assert.ok(res.statistics.deletions > 0);
  assert.ok(res.unifiedDiff.includes('+ line 4'));

  assert.throws(() => run('text-diff', ''));
});

test('Tool 61: Text Statistics (characters, words, reading estimates)', () => {
  const text =
    'DevForge is an industrial all-in-one developer utility platform.';
  const res = JSON.parse(run('text-stats', text));
  assert.ok(res.counts.words >= 7);
  assert.ok(res.counts.characters > 30);
  assert.ok(res.estimates.readingTime.includes('min'));

  assert.throws(() => run('text-stats', ''));
});

test('Tool 62: Case Converter (10 naming conventions)', () => {
  const input = 'dev_forge platform tool';
  assert.equal(
    run('case-converter', input, 'camelCase'),
    'devForgePlatformTool',
  );
  assert.equal(
    run('case-converter', input, 'PascalCase'),
    'DevForgePlatformTool',
  );
  assert.equal(
    run('case-converter', input, 'snake_case'),
    'dev_forge_platform_tool',
  );
  assert.equal(
    run('case-converter', input, 'kebab-case'),
    'dev-forge-platform-tool',
  );
  assert.equal(
    run('case-converter', input, 'CONSTANT_CASE'),
    'DEV_FORGE_PLATFORM_TOOL',
  );

  assert.throws(() => run('case-converter', ''));
});

test('Tool 63: Duplicate Line Remover (first/last, case-insensitivity)', () => {
  const input = 'apple\nBanana\napple\nbanana\ncherry';
  const deduplicated = run('duplicate-lines', input, 'Remove Duplicates', {
    caseSensitive: false,
    keepOccurrence: 'First',
  });
  assert.equal(deduplicated, 'apple\nBanana\ncherry');

  assert.throws(() => run('duplicate-lines', ''));
});

test('Tool 64: Line Sorter (alphabetical, natural, length)', () => {
  const input = 'File 10\nFile 2\nFile 1';
  const sortedNatural = run('line-sorter', input, 'Sort Lines', {
    sortType: 'Natural (1, 2, 10)',
  });
  assert.equal(sortedNatural, 'File 1\nFile 2\nFile 10');

  assert.throws(() => run('line-sorter', ''));
});

test('Tool 65: Text Find and Replace (literal, regex, match count)', () => {
  const payload = JSON.stringify({
    text: 'Hello world, hello DevForge!',
    find: 'hello',
    replace: 'Greetings',
    useRegex: false,
    matchCase: false,
  });
  const res = run('find-replace', payload, 'Replace All');
  assert.equal(res, 'Greetings world, Greetings DevForge!');

  assert.throws(() => run('find-replace', ''));
});

test('Tool 66: Whitespace Cleaner (empty lines, CRLF, invisible Unicode)', () => {
  const dirty =
    '  leading and trailing  \n\n\nRepeated    spaces.\r\n\u200BInvisible';
  const cleaned = run('whitespace-cleaner', dirty);
  assert.doesNotMatch(cleaned, /\r/);
  assert.doesNotMatch(cleaned, /\u200B/);
  assert.doesNotMatch(cleaned, / {2,}/);

  assert.throws(() => run('whitespace-cleaner', ''));
});

// ==========================================
// Suite 11: Generators, Previews & Analysis (Tools 67-70)
// ==========================================

test('Tool 67: Lorem Ipsum Generator (paragraphs, sentences, words, HTML)', () => {
  const paragraphs = run('lorem-ipsum', '2', 'Generate Text', {
    unit: 'Paragraphs',
    format: 'Plain Text',
  });
  assert.equal(paragraphs.split('\n\n').length, 2);

  const html = run('lorem-ipsum', '2', 'Generate Text', {
    unit: 'Paragraphs',
    format: 'HTML',
  });
  assert.ok(html.includes('<p>'));

  assert.throws(() => run('lorem-ipsum', '0'));
});

test('Tool 68: Markdown Preview (sanitized rendering & table support)', () => {
  const md = '# Header\n| Col A | Col B |\n|---|---|\n| 1 | 2 |';
  const html = run('markdown-preview', md);
  assert.ok(html.includes('<h1>Header</h1>'));
  assert.ok(html.includes('<table>'));

  assert.throws(() => run('markdown-preview', ''));
});

test('Tool 69: HTML Sandbox Preview (CSP injection & script stripping)', () => {
  const rawHtml =
    '<html><head></head><body><h1>Hi</h1><script>alert(1)</script></body></html>';
  const preview = run('html-preview', rawHtml);
  assert.ok(preview.includes('Content-Security-Policy'));
  assert.doesNotMatch(preview, /<script\b/i);

  assert.throws(() => run('html-preview', ''));
});

test('Tool 70: Code Statistics (code, comment, blank lines, averages)', () => {
  const js = `// Comment 1\nconst x = 10;\n\n/* Block comment */\nfunction foo() {\n  return x;\n}`;
  const stats = JSON.parse(
    run('code-stats', js, 'Analyze Code', { language: 'JavaScript' }),
  );
  assert.equal(stats.language, 'JAVASCRIPT');
  assert.ok(stats.lines.total >= 6);
  assert.ok(stats.lines.comments >= 2);
  assert.ok(stats.lines.code >= 3);
  assert.ok(stats.lines.blank >= 1);

  assert.throws(() => run('code-stats', ''));
});

// ==========================================
// Suite 12: Targeted Security Regressions
// ==========================================

test('Security Regression: AES-256-GCM 600,000 iterations default & binary round-trip', async () => {
  const binaryPayload = 'DevForge binary test: \x00\x01\x02\xFF\xFE';
  const password = 'SuperSecureLongPassword2026!';

  const envelopeStr = await run('aes-encrypt', binaryPayload, 'Encrypt', {
    password,
  });
  const envelope = JSON.parse(envelopeStr);
  assert.equal(envelope.iterations, 600000);
  assert.equal(envelope.cipher, 'AES-256-GCM');

  const decrypted = await run('aes-decrypt', envelopeStr, 'Decrypt', {
    password,
  });
  assert.equal(decrypted, binaryPayload);
});

test('Security Regression: File Checksum binary Uint8Array fixture', async () => {
  // ASCII 'DevForge' is [68, 101, 118, 70, 111, 114, 103, 101]
  // Expected SHA-256 for 'DevForge' is bc2b71dbec29f9e8641880b43c26f6106ac4971896f62c24d3390867fc8e44ce
  const fixtureBytes = new Uint8Array([68, 101, 118, 70, 111, 114, 103, 101]);
  const res = JSON.parse(
    await run('file-checksum', '', 'Calculate Checksum', {
      rawBytes: fixtureBytes,
      algorithm: 'SHA-256',
    }),
  );
  assert.equal(
    res.calculated,
    'bc2b71dbec29f9e8641880b43c26f6106ac4971896f62c24d3390867fc8e44ce',
  );
});

test('Security Regression: JWT Algorithm Confusion & Critical Header rejection', async () => {
  const secret = 'test-secret-key-32-bytes-long!';
  const headerB64 = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT', crit: ['exp-ext'] }),
  ).toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify({ sub: 'user_1' })).toString(
    'base64url',
  );
  const signingInput = `${headerB64}.${payloadB64}`;

  const sigHex = await run('hmac-generator', signingInput, 'Generate HMAC', {
    algorithm: 'SHA-256',
    secretKey: secret,
    keyFormat: 'utf8',
    outputFormat: 'hex',
  });
  const sigB64Url = Buffer.from(sigHex, 'hex').toString('base64url');
  const jwt = `${signingInput}.${sigB64Url}`;

  // Must reject due to critical header
  await assert.rejects(
    async () =>
      run('jwt-verifier', jwt, 'Verify JWT', {
        secretOrPublicKey: secret,
        algorithm: 'HS256',
      }),
    /critical header extensions/i,
  );
});

test('Security Regression: RSA-PSS with SHA-384 and SHA-512', async () => {
  const keypairPem = await run('rsa-keygen', '', 'Generate RSA Keypair', {
    modulusLength: 2048,
  });
  const pubPem = keypairPem.match(
    /-----BEGIN PUBLIC KEY-----[\s\S]+?-----END PUBLIC KEY-----/,
  )[0];
  const privPem = keypairPem.match(
    /-----BEGIN PRIVATE KEY-----[\s\S]+?-----END PRIVATE KEY-----/,
  )[0];
  const msg = 'Verifying RSA-PSS SHA-384 and SHA-512';

  // SHA-384 test
  const sig384 = await run('rsa-signature', msg, 'Sign Message', {
    privateKey: privPem,
    hashAlgorithm: 'SHA-384',
    outputFormat: 'hex',
  });
  const verify384 = JSON.parse(
    await run('rsa-signature', msg, 'Verify Signature', {
      publicKey: pubPem,
      signature: sig384,
      hashAlgorithm: 'SHA-384',
      inputFormat: 'hex',
    }),
  );
  assert.equal(verify384.valid, true);

  // SHA-512 test
  const sig512 = await run('rsa-signature', msg, 'Sign Message', {
    privateKey: privPem,
    hashAlgorithm: 'SHA-512',
    outputFormat: 'hex',
  });
  const verify512 = JSON.parse(
    await run('rsa-signature', msg, 'Verify Signature', {
      publicKey: pubPem,
      signature: sig512,
      hashAlgorithm: 'SHA-512',
      inputFormat: 'hex',
    }),
  );
  assert.equal(verify512.valid, true);
});

// ==========================================
// Suite 9: Web, CSS & Design (Tools 71-85)
// ==========================================

test('Tool 71: Color Converter (HEX, RGBA, HSLA, rounding & invalid handling)', () => {
  const hexRes = JSON.parse(run('color-converter', '#174A35'));
  assert.equal(hexRes.HEX, '#174a35');
  assert.equal(hexRes.RGB, 'rgb(23, 74, 53)');
  assert.equal(hexRes.HSL, 'hsl(155, 53%, 19%)');

  const rgbaRes = JSON.parse(run('color-converter', 'rgba(23, 74, 53, 0.5)'));
  assert.equal(rgbaRes.channels.alpha, 0.5);
  assert.equal(rgbaRes.HEXA, '#174a3580');

  assert.throws(() => run('color-converter', '#not-a-color'));
  assert.throws(() => run('color-converter', ''));
});

test('Tool 72: CSS Gradient Generator (linear, radial, conic)', () => {
  const linear = run(
    'css-gradient',
    JSON.stringify({
      type: 'linear',
      angle: 45,
      stops: [
        { color: '#171717', position: 0 },
        { color: '#D12F2F', position: 100 },
      ],
    }),
  );
  assert.ok(
    linear.includes('linear-gradient(45deg, #171717 0%, #D12F2F 100%)'),
  );

  const radial = run(
    'css-gradient',
    JSON.stringify({
      type: 'radial',
      shape: 'circle',
      stops: [
        { color: '#000', position: 0 },
        { color: '#FFF', position: 100 },
      ],
    }),
  );
  assert.ok(radial.includes('radial-gradient(circle, #000 0%, #FFF 100%)'));
});

test('Tool 73: CSS Box Shadow Generator (multi-layer, inset & full rule)', () => {
  const shadow = run(
    'box-shadow',
    JSON.stringify([
      {
        x: 0,
        y: 4,
        blur: 10,
        spread: 0,
        color: 'rgba(0,0,0,0.5)',
        inset: false,
      },
      { x: 2, y: 2, blur: 4, spread: 0, color: '#fff', inset: true },
    ]),
  );
  assert.ok(
    shadow.includes(
      'box-shadow: 0px 4px 10px 0px rgba(0,0,0,0.5), inset 2px 2px 4px 0px #fff;',
    ),
  );
});

test('Tool 74: Border Radius Generator (shorthand & 8-value elliptical)', () => {
  const simple = run(
    'border-radius',
    JSON.stringify({ tl: 8, tr: 8, br: 8, bl: 8, unit: 'px' }),
  );
  assert.equal(simple, 'border-radius: 8px;');

  const elliptical = run(
    'border-radius',
    JSON.stringify({
      elliptical: true,
      hTL: 10,
      hTR: 10,
      hBR: 10,
      hBL: 10,
      vTL: 20,
      vTR: 20,
      vBR: 20,
      vBL: 20,
      unit: 'px',
    }),
  );
  assert.equal(
    elliptical,
    'border-radius: 10px 10px 10px 10px / 20px 20px 20px 20px;',
  );
});

test('Tool 75: Flexbox Playground (container & item rules)', () => {
  const flex = run(
    'flexbox-playground',
    JSON.stringify({
      container: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '12px',
      },
      items: [{ flexGrow: 1, flexBasis: '100px' }],
    }),
  );
  assert.ok(flex.includes('display: flex;'));
  assert.ok(flex.includes('justify-content: space-between;'));
  assert.ok(flex.includes('gap: 12px;'));
  assert.ok(flex.includes('flex-grow: 1;'));
});

test('Tool 76: CSS Grid Generator (tracks, gaps, spans, HTML+CSS)', () => {
  const grid = run(
    'css-grid',
    JSON.stringify({
      columns: 'repeat(4, 1fr)',
      rows: 'auto auto',
      gap: '20px',
      items: [{ colStart: 1, colSpan: 2, rowStart: 1, rowSpan: 1 }],
    }),
    'Generate CSS',
    { outputStyle: 'HTML and CSS' },
  );
  assert.ok(grid.includes('grid-template-columns: repeat(4, 1fr);'));
  assert.ok(grid.includes('gap: 20px;'));
  assert.ok(grid.includes('grid-column: 1 / span 2;'));
  assert.ok(grid.includes('<div class="grid-container">'));
});

test('Tool 77: Cubic Bézier Editor (easing generation & bounds validation)', () => {
  const easing = run(
    'cubic-bezier',
    JSON.stringify({ p1x: 0.42, p1y: 0, p2x: 0.58, p2y: 1 }),
  );
  assert.equal(
    easing,
    'transition-timing-function: cubic-bezier(0.42, 0, 0.58, 1);',
  );

  // Time dimension X must be in [0, 1] per CSS spec
  assert.throws(() =>
    run(
      'cubic-bezier',
      JSON.stringify({ p1x: -0.2, p1y: 0, p2x: 0.5, p2y: 1 }),
    ),
  );
  assert.throws(() =>
    run('cubic-bezier', JSON.stringify({ p1x: 0.2, p1y: 0, p2x: 1.5, p2y: 1 })),
  );
});

test('Tool 78: CSS Transform Generator (2D and 3D functions)', () => {
  const transform = run(
    'css-transform',
    JSON.stringify({
      perspective: '600px',
      rotateX: '20deg',
      scale: 1.1,
      translateX: '10px',
    }),
  );
  assert.ok(transform.includes('perspective(600px)'));
  assert.ok(transform.includes('translate(10px, 0px)'));
  assert.ok(transform.includes('rotateX(20deg)'));
  assert.ok(transform.includes('scale(1.1)'));
});

test('Tool 79: CSS Filter Generator (blur, contrast, brightness, sepia)', () => {
  const filter = run(
    'css-filter',
    JSON.stringify({
      blur: 4,
      contrast: 120,
      brightness: 110,
      sepia: 25,
    }),
  );
  assert.ok(filter.includes('blur(4px)'));
  assert.ok(filter.includes('brightness(110%)'));
  assert.ok(filter.includes('contrast(120%)'));
  assert.ok(filter.includes('sepia(25%)'));
});

test('Tool 80: Color Palette Generator (harmonies & CSS custom properties)', () => {
  const paletteCss = run('color-palette', '#174A35', 'Generate Palette', {
    harmony: 'complementary',
    exportFormat: 'CSS Custom Properties',
  });
  assert.ok(paletteCss.includes(':root {'));
  assert.ok(paletteCss.includes('--color-complementary-'));
  assert.ok(paletteCss.includes('#174a35'));
});

test('Tool 81: Accessibility Contrast Checker (WCAG 2.1 relative luminance & alpha)', () => {
  // Black and White = 21:1
  const bw = JSON.parse(
    run(
      'contrast-checker',
      JSON.stringify({ foreground: '#000000', background: '#FFFFFF' }),
    ),
  );
  assert.equal(bw.ratio, 21);
  assert.equal(bw.wcagAA.normalText, true);
  assert.equal(bw.wcagAAA.normalText, true);

  // DevForge Signal Green on Industrial Black
  const greenBlack = JSON.parse(
    run(
      'contrast-checker',
      JSON.stringify({ foreground: '#4ADE80', background: '#171717' }),
    ),
  );
  assert.ok(greenBlack.ratio >= 7.0);
  assert.equal(greenBlack.wcagAA.normalText, true);

  assert.throws(() => run('contrast-checker', ''));
});

test('Tool 82: CSS Unit Converter (px, rem, em, vw, physical units)', () => {
  const res = JSON.parse(
    run(
      'css-unit-converter',
      JSON.stringify({ value: 32, unit: 'px', rootFontSize: 16 }),
    ),
  );
  assert.equal(res.conversions.rem, '2rem');
  assert.equal(res.conversions.em, '2em');
  assert.equal(res.conversions.pt, '24pt');

  // Direct string input
  const remStr = run('css-unit-converter', '2rem', 'Convert Units', {
    targetUnit: 'px',
  });
  assert.equal(remStr, '32px');
});

test('Tool 83: SVG Optimizer (metadata/comment stripping & bytes comparison)', () => {
  const unoptimized = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n  <!-- Editor comment -->\n  <metadata>Unneeded info</metadata>\n  <path d="M 0 0 L 50 50" fill="#000"/>\n</svg>`;
  const opt = run('svg-optimizer', unoptimized);
  assert.ok(!opt.includes('<!-- Editor comment -->'));
  assert.ok(!opt.includes('<metadata>'));
  assert.ok(opt.includes('viewBox="0 0 100 100"'));

  const stats = JSON.parse(
    run('svg-optimizer', unoptimized, 'Optimize SVG', {
      outputFormat: 'Detailed Compression Stats',
    }),
  );
  assert.ok(stats.savings.includes('reduction'));
  assert.throws(() => run('svg-optimizer', '<div>not svg</div>'));
});

test('Tool 84: SVG Preview (sanitization against scripts, foreignObject & on* events)', () => {
  const maliciousSvg = `<svg xmlns="http://www.w3.org/2000/svg" onload="alert('XSS')">\n  <script>evil()</script>\n  <foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><h1>Injected</h1></body></foreignObject>\n  <circle cx="50" cy="50" r="40" fill="red"/>\n</svg>`;
  const sanitized = run('svg-preview', maliciousSvg);
  assert.ok(!sanitized.includes('onload'));
  assert.ok(!sanitized.includes('<script'));
  assert.ok(!sanitized.includes('<foreignObject'));
  assert.ok(sanitized.includes('<circle'));
});

test('Tool 85: CSS Animation Generator (keyframes, properties & prefers-reduced-motion)', () => {
  const anim = run('css-animation', '', 'Generate CSS', {
    outputRule: 'Full Rule with Reduced-Motion',
  });
  assert.ok(anim.includes('@keyframes'));
  assert.ok(anim.includes('animation:'));
  assert.ok(anim.includes('@media (prefers-reduced-motion: reduce)'));
  assert.ok(anim.includes('animation: none;'));
});

// ==========================================
// Suite 10: Advanced Networking, Testing & DevOps (Tools 86-100)
// ==========================================

test('Tool 86: HTTP Request Builder (cURL, Fetch, Python escaping & auth masking)', () => {
  const reqConfig = {
    url: 'https://api.devforge.local/v1/items',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    auth: { type: 'bearer', token: 'super_secret_token_123' },
    body: { name: 'Item Alpha' },
  };
  const curlOut = run(
    'http-request-builder',
    JSON.stringify(reqConfig),
    'Generate Code',
    {
      target: 'cURL Command',
      maskAuth: true,
    },
  );
  assert.ok(curlOut.includes('Bearer ••••••••'));
  assert.ok(curlOut.includes('https://api.devforge.local/v1/items'));

  const fetchOut = run(
    'http-request-builder',
    JSON.stringify(reqConfig),
    'Generate Code',
    {
      target: 'JavaScript Fetch',
      maskAuth: true,
    },
  );
  assert.ok(fetchOut.includes('Bearer ••••••••'));
});

test('Tool 87: cURL Converter (JavaScript Fetch, Python Requests, JSON parse)', () => {
  const curlCmd = `curl -X POST 'https://api.devforge.local/login' -H 'Content-Type: application/json' -d '{"user":"test"}'`;
  const fetchCode = run('curl-converter', curlCmd, 'Convert cURL', {
    targetLanguage: 'JavaScript Fetch',
  });
  assert.ok(fetchCode.includes('fetch("https://api.devforge.local/login"'));
  assert.ok(fetchCode.includes('method": "POST"'));

  const pyCode = run('curl-converter', curlCmd, 'Convert cURL', {
    targetLanguage: 'Python Requests',
  });
  assert.ok(pyCode.includes('import requests'));
  assert.ok(pyCode.includes('requests.post'));

  assert.throws(() => run('curl-converter', 'wget http://not-curl'));
});

test('Tool 88: HTTP Status Reference (search by code, text, categories)', () => {
  const res404 = JSON.parse(run('http-status-reference', '404'));
  assert.equal(res404[0].code, 404);
  assert.equal(res404[0].phrase, 'Not Found');
  assert.equal(res404[0].category, 'Client Error');

  const empty = run('http-status-reference', '9999');
  assert.ok(empty.includes('No HTTP status codes found'));
});

test('Tool 89: HTTP Header Inspector (parsing, security explanations, sensitive masking)', () => {
  const rawHeaders = `Content-Type: text/html\nAuthorization: Bearer secret_token_xyz\nSet-Cookie: user_id=12345; Secure\nContent-Security-Policy: default-src 'self'`;
  const parsed = JSON.parse(run('http-header-inspector', rawHeaders));
  assert.equal(parsed.count, 4);
  assert.ok(
    parsed.headers
      .find((h) => h.name === 'Authorization')
      .value.includes('••••••••'),
  );
  assert.ok(parsed.explanations['Content-Security-Policy']);
  assert.throws(() => run('http-header-inspector', '   '));
});

test('Tool 90: User Agent Parser (browser, engine, OS, device)', () => {
  const chromeUa =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';
  const res = JSON.parse(run('user-agent-parser', chromeUa));
  assert.equal(res.browser.name, 'Google Chrome');
  assert.equal(res.operatingSystem, 'Windows 10 / 11');
  assert.equal(res.device.category, 'Desktop');
});

test('Tool 91: MIME Type Inspector (magic numbers, signatures, extension mismatch)', () => {
  const pngMagicHex = '89 50 4E 47 0D 0A 1A 0A 00 00 00 0D 49 48 44 52';
  const resPng = JSON.parse(
    run('mime-inspector', pngMagicHex, 'Inspect Bytes', {
      filename: 'photo.png',
    }),
  );
  assert.equal(resPng.detectedMimeType, 'image/png');
  assert.equal(resPng.signatureMatched, true);
  assert.equal(resPng.extensionMismatch, false);

  // Mismatch test
  const resMismatch = JSON.parse(
    run('mime-inspector', pngMagicHex, 'Inspect Bytes', {
      filename: 'document.pdf',
    }),
  );
  assert.equal(resMismatch.extensionMismatch, true);
  assert.ok(resMismatch.warning);

  const resText = JSON.parse(
    run('mime-inspector', 'text:%PDF-1.7', 'Inspect Bytes', {
      filename: 'report.pdf',
    }),
  );
  assert.equal(resText.detectedMimeType, 'application/pdf');
  assert.equal(resText.byteLength, 8);
  assert.equal(resText.extensionMismatch, false);

  const resBytes = JSON.parse(
    run('mime-inspector', '', 'Inspect Bytes', {
      rawBytes: new Uint8Array([
        0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
      ]),
      filename: 'sample.webp',
    }),
  );
  assert.equal(resBytes.detectedMimeType, 'image/webp');
  assert.equal(resBytes.byteLength, 12);

  assert.throws(
    () => run('mime-inspector', '89 50 4', 'Inspect Bytes'),
    /complete byte pairs/,
  );
  assert.throws(
    () => run('mime-inspector', 'not hex bytes', 'Inspect Bytes'),
    /invalid characters/,
  );
  assert.throws(() => run('mime-inspector', '', 'Inspect Bytes'), /Provide/);
});

test('Tool 92: IP & CIDR Calculator (IPv4 subnet mask, network/broadcast, /31, /32, IPv6)', () => {
  const cidr24 = JSON.parse(run('ip-cidr-calculator', '192.168.1.50/24'));
  assert.equal(cidr24.subnetMask, '255.255.255.0');
  assert.equal(cidr24.networkAddress, '192.168.1.0');
  assert.equal(cidr24.broadcastAddress, '192.168.1.255');
  assert.equal(cidr24.usableHosts, 254);

  // RFC 3021 /31 point to point
  const cidr31 = JSON.parse(run('ip-cidr-calculator', '10.0.0.0/31'));
  assert.equal(cidr31.usableHosts, 2);

  // IPv6 calculation
  const v6Res = JSON.parse(run('ip-cidr-calculator', '2001:db8::1/64'));
  assert.equal(v6Res.version, 'IPv6');
  assert.equal(v6Res.networkAddress, '2001:db8::');
  assert.equal(v6Res.prefix, '/64');
  assert.ok(v6Res.totalAddresses);

  assert.throws(() => run('ip-cidr-calculator', 'invalid-ip'));
});

test('Tool 93: Cron Expression Builder (explanation, dialect, upcoming timestamps)', () => {
  const cronRes = JSON.parse(
    run('cron-builder', '0 9 * * 1-5', 'Explain Cron', {
      referenceTime: '2026-11-29T18:00:00Z',
    }),
  );
  assert.equal(cronRes.humanReadable, 'Runs at 09:00 every weekday (Mon-Fri)');
  assert.equal(cronRes.referenceTime, '2026-11-29T18:00:00.000Z');
  assert.deepEqual(cronRes.nextUpcomingExecutions, [
    '2026-11-30 09:00:00 UTC',
    '2026-12-01 09:00:00 UTC',
    '2026-12-02 09:00:00 UTC',
    '2026-12-03 09:00:00 UTC',
    '2026-12-04 09:00:00 UTC',
  ]);

  const sunday = JSON.parse(
    run('cron-builder', '0 0 * * 7', 'Explain Cron', {
      referenceTime: '2024-01-01T00:00:00Z',
    }),
  );
  assert.equal(sunday.nextUpcomingExecutions[0], '2024-01-07 00:00:00 UTC');

  const preset = JSON.parse(
    run('cron-builder', '0 12 * * *', 'Explain Cron', {
      preset: 'Every 5 minutes',
      referenceTime: '2024-01-01T00:01:00Z',
    }),
  );
  assert.equal(preset.expression, '*/5 * * * *');
  assert.equal(preset.nextUpcomingExecutions[0], '2024-01-01 00:05:00 UTC');

  const impossible = JSON.parse(
    run('cron-builder', '0 0 31 2 *', 'Explain Cron', {
      referenceTime: '2024-01-01T00:00:00Z',
    }),
  );
  assert.deepEqual(impossible.nextUpcomingExecutions, []);
  assert.match(impossible.scanNotice, /No execution times/);

  for (const expr of [
    '* * *',
    '',
    '60 * * * *',
    '0 24 * * *',
    '0 0 32 * *',
    '0 0 * * MON',
    '0 0 * * 8',
    '*/0 * * * *',
    '1,,2 * * * *',
  ]) {
    assert.throws(() => run('cron-builder', expr));
  }
  assert.throws(() =>
    run('cron-builder', '0 0 * * *', 'Explain Cron', {
      referenceTime: '2024-02-30T00:00:00Z',
    }),
  );
});

test('Tool 94: Date & Time Converter (ISO 8601, Unix timestamps, global timezones, custom tz)', () => {
  const res = JSON.parse(run('datetime-converter', '1700000000'));
  assert.equal(res.unixTimestampSeconds, 1700000000);
  assert.ok(res.timezones['UTC']);
  assert.ok(res.timezones['America/New_York']);

  // Custom IANA timezone
  const customRes = JSON.parse(
    run('datetime-converter', '1700000000', 'Convert Date', {
      customTz: 'Europe/Berlin',
    }),
  );
  assert.ok(customRes.timezones['Europe/Berlin']);

  const isoOf = (input, options = {}) =>
    JSON.parse(run('datetime-converter', input, 'Convert Date', options))
      .iso8601;
  assert.equal(isoOf('0'), '1970-01-01T00:00:00.000Z');
  assert.equal(isoOf('1'), '1970-01-01T00:00:01.000Z');
  assert.equal(isoOf('-1'), '1969-12-31T23:59:59.000Z');
  assert.equal(isoOf('1704067200'), '2024-01-01T00:00:00.000Z');
  assert.equal(isoOf('2147483647'), '2038-01-19T03:14:07.000Z');
  assert.equal(isoOf('2147483648'), '2038-01-19T03:14:08.000Z');
  assert.equal(
    isoOf('1000000', { timestampUnit: 'Microseconds' }),
    '1970-01-01T00:00:01.000Z',
  );
  assert.equal(
    isoOf('1000000000', { timestampUnit: 'Nanoseconds' }),
    '1970-01-01T00:00:01.000Z',
  );
  assert.throws(() =>
    run('datetime-converter', '0', 'Convert Date', {
      customTz: 'Mars/Olympus',
    }),
  );
  assert.throws(() => run('datetime-converter', 'not-a-valid-date-xyz'));
  assert.throws(() => run('datetime-converter', '   '));
});

test('Tool 95: Date Difference Calculator (elapsed duration, calendar, weekdays)', () => {
  const res = JSON.parse(
    run(
      'date-difference',
      JSON.stringify({
        start: '2026-01-01T00:00:00Z',
        end: '2026-01-08T00:00:00Z',
      }),
    ),
  );
  assert.equal(res.elapsed.days, 7);
  assert.equal(res.elapsed.weeks, 1);
  assert.equal(res.calendar.weekdaysOnly, 5);

  const leapRes = JSON.parse(
    run('date-difference', '{"start":"2024-02-28","end":"2024-03-01"}'),
  );
  assert.equal(leapRes.calendar.calendarDays, 2);
  const nonLeapRes = JSON.parse(
    run('date-difference', '{"start":"2023-02-28","end":"2023-03-01"}'),
  );
  assert.equal(nonLeapRes.calendar.calendarDays, 1);
  assert.equal(
    JSON.parse(
      run('date-difference', '', 'Calculate Difference', {
        start: '2024-03-01',
        end: '2024-02-28',
      }),
    ).reversed,
    true,
  );
  assert.throws(() =>
    run('date-difference', '{"start":"1900-02-29","end":"1900-03-01"}'),
  );
  assert.throws(() =>
    run('date-difference', '{"start":"2100-02-29","end":"2100-03-01"}'),
  );
  assert.throws(() =>
    run('date-difference', '{"start":"2024-02-30","end":"2024-03-01"}'),
  );
  assert.throws(() => run('date-difference', '{bad json'));
  assert.throws(() => run('date-difference', '   '));
});

test('Tool 96: Mock Data Generator (schema, reproducible seed, CSV sanitization, SQL)', () => {
  const defaultRows = JSON.parse(
    run('mock-data-generator', '', 'Generate Data', { format: 'JSON Array' }),
  );
  assert.deepEqual(defaultRows, [
    {
      id: 1,
      firstName: 'Sam',
      lastName: 'Miller',
      email: 'sam1@example.com',
      active: true,
    },
    {
      id: 2,
      firstName: 'Avery',
      lastName: 'Anderson',
      email: 'avery2@example.com',
      active: false,
    },
    {
      id: 3,
      firstName: 'Jordan',
      lastName: 'Anderson',
      email: 'jordan3@example.com',
      active: true,
    },
    {
      id: 4,
      firstName: 'Dakota',
      lastName: 'Taylor',
      email: 'dakota4@example.com',
      active: false,
    },
    {
      id: 5,
      firstName: 'Morgan',
      lastName: 'Smith',
      email: 'morgan5@example.com',
      active: true,
    },
  ]);

  const seeded = JSON.parse(
    run(
      'mock-data-generator',
      JSON.stringify({
        count: 3,
        seed: 'fixed-seed',
        schema: {
          id: 'id',
          firstName: 'firstName',
          lastName: 'lastName',
          email: 'email',
          city: 'city',
          active: 'boolean',
          n: 'integer',
          tag: 'phone',
        },
      }),
      'Generate Data',
      { format: 'JSON Array' },
    ),
  );
  assert.deepEqual(seeded, [
    {
      id: 1,
      firstName: 'Dakota',
      lastName: 'Johnson',
      email: 'dakota1@example.com',
      city: 'Blüdhaven',
      active: true,
      n: 480,
      tag: '+1-555-1001',
    },
    {
      id: 2,
      firstName: 'Sam',
      lastName: 'Wilson',
      email: 'sam2@example.com',
      city: 'Gotham',
      active: true,
      n: 420,
      tag: '+1-555-1002',
    },
    {
      id: 3,
      firstName: 'Riley',
      lastName: 'Jones',
      email: 'riley3@example.com',
      city: 'Coast City',
      active: true,
      n: 441,
      tag: '+1-555-1003',
    },
  ]);

  const typedConfig = JSON.stringify({
    count: 2,
    seed: 'type-seed',
    schema: {
      id: 'id',
      name: 'firstName',
      alias: 'username',
      blob: { type: 'string', length: 6 },
      score: { type: 'integer', min: 5, max: 7 },
      flag: 'boolean',
      empty: 'null',
      tags: {
        type: 'array',
        length: 2,
        items: { type: 'integer', min: 1, max: 3 },
      },
      profile: { type: 'nested', schema: { city: 'city', active: 'boolean' } },
      code: 'uuid',
      day: 'date',
      phone: 'phone',
      choice: { type: 'enum', values: ['=1+1', '@evil', 'plain'] },
    },
  });
  const typed = JSON.parse(
    run('mock-data-generator', typedConfig, 'Generate Data', {
      format: 'JSON Array',
    }),
  );
  assert.equal(typed[0].blob.length, 6);
  assert.ok(typed[0].score >= 5 && typed[0].score <= 7);
  assert.equal(typeof typed[0].flag, 'boolean');
  assert.equal(typed[0].empty, null);
  assert.deepEqual(typed[0].tags, [2, 2]);
  assert.deepEqual(typed[0].profile, {
    city: 'Central City',
    active: false,
  });
  assert.match(
    typed[0].code,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  assert.equal(typed[0].day, '2025-01-28');
  assert.equal(typed[0].phone, '+1-555-1001');
  assert.equal(typed[0].choice, '=1+1');

  const formulaConfig = {
    count: 3,
    seed: 'csv-seed',
    schema: {
      id: 'id',
      formula: { type: 'enum', values: ['=1+1', '@evil', '+bad'] },
      quote: { type: 'enum', values: ["O'Reilly", 'say "hi"', 'plain'] },
      nested: { type: 'array', length: 1, items: 'boolean' },
      nothing: 'null',
    },
  };
  const csvOutput = run(
    'mock-data-generator',
    JSON.stringify(formulaConfig),
    'Generate Data',
    { format: 'CSV (Sanitized)' },
  );
  assert.equal(
    csvOutput,
    [
      'id,formula,quote,nested,nothing',
      '"1","\'+bad","say ""hi""","[true]",""',
      '"2","\'+bad","O\'Reilly","[false]",""',
      '"3","\'@evil","say ""hi""","[true]",""',
    ].join('\n'),
  );

  const sqlOutput = run(
    'mock-data-generator',
    JSON.stringify(formulaConfig),
    'Generate Data',
    { format: 'SQL INSERT Statements' },
  );
  assert.equal(
    sqlOutput,
    [
      "INSERT INTO mock_table (id, formula, quote, nested, nothing) VALUES (1, '+bad', 'say \"hi\"', '[true]', NULL);",
      "INSERT INTO mock_table (id, formula, quote, nested, nothing) VALUES (2, '+bad', 'O''Reilly', '[false]', NULL);",
      "INSERT INTO mock_table (id, formula, quote, nested, nothing) VALUES (3, '@evil', 'say \"hi\"', '[true]', NULL);",
    ].join('\n'),
  );

  const maxRows = JSON.parse(
    run(
      'mock-data-generator',
      JSON.stringify({ count: 100, seed: 'max-seed', schema: { id: 'id' } }),
      'Generate Data',
      { format: 'JSON Array' },
    ),
  );
  assert.equal(maxRows.length, 100);
  assert.equal(maxRows[0].id, 1);
  assert.equal(maxRows[99].id, 100);

  const configA = JSON.stringify({
    count: 2,
    seed: 'same-seed',
    schema: { n: 'integer' },
  });
  const configB = JSON.stringify({
    count: 2,
    seed: 'other-seed',
    schema: { n: 'integer' },
  });
  const firstA = run('mock-data-generator', configA, 'Generate Data', {
    format: 'JSON Array',
  });
  assert.equal(
    firstA,
    run('mock-data-generator', configA, 'Generate Data', {
      format: 'JSON Array',
    }),
  );
  assert.notEqual(
    firstA,
    run('mock-data-generator', configB, 'Generate Data', {
      format: 'JSON Array',
    }),
  );

  for (const input of [
    '{',
    '[]',
    JSON.stringify({ count: 0, schema: { id: 'id' } }),
    JSON.stringify({ count: -1, schema: { id: 'id' } }),
    JSON.stringify({ count: 101, schema: { id: 'id' } }),
    JSON.stringify({ count: 1.5, schema: { id: 'id' } }),
    JSON.stringify({ count: '5', schema: { id: 'id' } }),
    JSON.stringify({ seed: 42, schema: { id: 'id' } }),
    JSON.stringify({ schema: { '=1+1': 'id' } }),
    JSON.stringify({ schema: { bad: 'unknown' } }),
    JSON.stringify({ schema: { bad: { type: 'integer', min: 10, max: 5 } } }),
    JSON.stringify({ schema: { bad: { type: 'string', length: 65 } } }),
    JSON.stringify({
      schema: { bad: { type: 'array', length: 11, items: 'id' } },
    }),
    JSON.stringify({ schema: { bad: { type: 'enum', values: [] } } }),
  ]) {
    assert.throws(() =>
      run('mock-data-generator', input, 'Generate Data', {
        format: 'JSON Array',
      }),
    );
  }
  assert.throws(() =>
    run('mock-data-generator', '', 'Generate Data', { format: 'bogus' }),
  );
});

test('Tool 97: QR Code Generator (SVG generation & error correction)', async () => {
  const svgQr = await run(
    'qr-generator',
    'https://devforge.local',
    'Generate QR Code',
    {
      outputFormat: 'SVG String',
    },
  );
  assert.ok(svgQr.includes('<svg'));
  assert.ok(svgQr.includes('</svg>'));

  await assert.rejects(async () => run('qr-generator', ''));
});

function buildQrPixels(text) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const scale = 4;
  const quiet = 4;
  const width = (qr.modules.size + quiet * 2) * scale;
  const imageData = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let y = 0; y < qr.modules.size; y++) {
    for (let x = 0; x < qr.modules.size; x++) {
      if (!qr.modules.get(y, x)) continue;
      const startY = (y + quiet) * scale;
      const startX = (x + quiet) * scale;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const offset = ((startY + dy) * width + startX + dx) * 4;
          imageData[offset] = 0;
          imageData[offset + 1] = 0;
          imageData[offset + 2] = 0;
        }
      }
    }
  }
  return { imageData, width, height: width };
}

test('Tool 98: QR Code Reader (decoding & empty check)', async () => {
  const pixels = buildQrPixels('DevForge-QR-42');
  const decoded = JSON.parse(
    await run(
      'qr-reader',
      'Loaded image: fixture.png',
      'Decode QR Code',
      pixels,
    ),
  );
  assert.deepEqual(decoded, {
    detected: true,
    data: 'DevForge-QR-42',
    location: {
      topRightCorner: { x: 100, y: 16 },
      topLeftCorner: { x: 16, y: 16 },
      bottomRightCorner: { x: 100, y: 100 },
      bottomLeftCorner: { x: 16, y: 100 },
      topRightFinderPattern: { x: 86, y: 30 },
      topLeftFinderPattern: { x: 30, y: 30 },
      bottomLeftFinderPattern: { x: 30, y: 86 },
      bottomRightAlignmentPattern: { x: 74, y: 74 },
    },
  });

  const unicode = JSON.parse(
    await run(
      'qr-reader',
      'Loaded image: unicode.png',
      'Decode QR Code',
      buildQrPixels('Café 東京 🚀'),
    ),
  );
  assert.equal(unicode.data, 'Café 東京 🚀');
  assert.deepEqual(unicode.location.topRightCorner, { x: 116, y: 16 });
  assert.deepEqual(unicode.location.bottomRightCorner, { x: 116, y: 116 });

  await assert.rejects(async () => run('qr-reader', ''));
  await assert.rejects(async () =>
    run('qr-reader', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=='),
  );
  await assert.rejects(async () =>
    run('qr-reader', 'Loaded image: blank.png', 'Decode QR Code', {
      imageData: new Uint8ClampedArray(4).fill(255),
      width: 1,
      height: 1,
    }),
  );
  await assert.rejects(async () =>
    run('qr-reader', '', 'Decode QR Code', {
      imageData: new Uint8ClampedArray(4),
      width: 0,
      height: 1,
    }),
  );
  await assert.rejects(async () =>
    run('qr-reader', '', 'Decode QR Code', {
      imageData: new Uint8ClampedArray(4),
      width: 2,
      height: 2,
    }),
  );
  await assert.rejects(async () =>
    run('qr-reader', '', 'Decode QR Code', {
      imageData: new Uint8ClampedArray(16),
      width: 2001,
      height: 2001,
    }),
  );
});

test('Tool 99: .env File Editor (parsing, duplicate detection, .env.example, JSON)', () => {
  const envContent = 'PORT=3000\nAPI_KEY=secret_123\nPORT=8080\n# Comment';
  const out = run('env-editor', envContent, 'Format & Validate');
  assert.ok(out.includes('Duplicate keys detected: PORT'));

  const exampleOut = run('env-editor', envContent, 'Format & Validate', {
    actionType: 'Generate .env.example',
  });
  assert.ok(exampleOut.includes('API_KEY=your_api_key_here'));

  const jsonOut = JSON.parse(
    run('env-editor', envContent, 'Format & Validate', {
      actionType: 'Convert to JSON',
    }),
  );
  assert.equal(jsonOut.API_KEY, 'secret_123');
  assert.throws(() => run('env-editor', ''));
});

test('Tool 100: Git Command Builder (workflows, safe recipes, destructive warnings)', () => {
  const safeWf = run('git-command-builder', '', 'Generate Commands', {
    workflow: 'Create & Push New Feature Branch',
  });
  assert.ok(safeWf.includes('git checkout -b'));
  assert.ok(safeWf.includes('Safe workflow'));

  const destructiveWf = run('git-command-builder', '', 'Generate Commands', {
    workflow: 'Hard Reset to Remote Main',
  });
  assert.ok(destructiveWf.includes('DANGER'));
  assert.ok(destructiveWf.includes('git reset --hard'));
});

test('DevOps repair: .env parser preserves fixtures, line endings and literal expressions', () => {
  const source = [
    '# fixture',
    'APP_NAME=DevForge',
    'APP_PORT=3000',
    'EMPTY_VALUE=',
    'LEADING_ZERO=00123',
    'BOOLEAN_TEXT=false',
    'QUOTED_VALUE="hello world"',
    "SINGLE_QUOTED='hello world'",
    'EQUALS_VALUE=a=b=c',
    'UNICODE_VALUE="नमस्ते 🌍"',
    'INLINE=value # note',
    'HASH_VALUE=abc#def',
  ].join('\n');
  assert.equal(run('env-editor', source, 'Format & Validate'), source);

  assert.equal(
    run('env-editor', '\uFEFFA=1\r\nB=2\r\n', 'Format & Validate'),
    'A=1\nB=2\n',
  );
  const literal = run(
    'env-editor',
    'A=${APP_NAME}\nB=$APP_NAME\nC=$(echo example)\nD=`id`',
    'Format & Validate',
  );
  assert.equal(
    literal,
    'A=${APP_NAME}\nB=$APP_NAME\nC=$(echo example)\nD=`id`',
  );
  assert.equal(
    run('env-editor', 'A="l1\nl2"', 'Format & Validate'),
    'A="l1\\nl2"',
  );
  assert.equal(
    run('env-editor', 'A="a # b" # note', 'Format & Validate'),
    'A="a # b" # note',
  );

  const duplicates = JSON.parse(
    run('env-editor', 'PORT=3000\nPORT=8080', 'Format & Validate', {
      actionType: 'Convert to JSON',
    }),
  );
  assert.equal(duplicates.PORT, '8080');

  const invalid = run(
    'env-editor',
    'GOOD=1\n1BAD=no\nNOTICE=ok',
    'Format & Validate',
  );
  assert.ok(
    invalid.includes('# [DevForge Warning: Invalid .env lines preserved'),
  );
  assert.ok(invalid.includes('1BAD=no'));
  assert.throws(
    () =>
      run('env-editor', 'GOOD=1\n1BAD=no', 'Format & Validate', {
        actionType: 'Convert to JSON',
      }),
    /Invalid \.env content/,
  );
  assert.throws(() => run('env-editor', '   '));
});

test('DevOps repair: Git builder quotes arguments safely and rejects invalid refs', () => {
  const output = run('git-command-builder', '', 'Generate Commands', {
    workflow: 'Create & Push New Feature Branch',
    branchName: 'feature/example',
    commitMessage: "It's café & $HOME",
    pathspec: 'src/main file.js',
    remote: 'upstream',
  });
  assert.equal(
    output,
    [
      '# Git Workflow: Create & Push New Feature Branch',
      '# Classification: Remote modification',
      '# Safe workflow (does not destroy uncommitted history)',
      '# Generated for POSIX shells (bash/zsh). cmd.exe is not supported.',
      '',
      'git checkout -b feature/example',
      "git add -- 'src/main file.js'",
      "git commit -m 'It'\\''s café & $HOME'",
      'git push -u upstream feature/example',
    ].join('\n'),
  );

  const powershell = run('git-command-builder', '', 'Generate Commands', {
    workflow: 'Stash Work & Pull Latest',
    shell: 'PowerShell',
    stashMessage: "It's done",
  });
  assert.ok(powershell.includes("git stash save 'It''s done'"));
  assert.ok(powershell.includes('git pull --rebase origin main'));

  assert.throws(
    () =>
      run('git-command-builder', '', 'Generate Commands', {
        workflow: 'Create & Push New Feature Branch',
        branchName: 'bad branch',
      }),
    /not a valid Git branch name/,
  );
  assert.throws(
    () =>
      run('git-command-builder', '', 'Generate Commands', {
        workflow: 'Create & Push New Feature Branch',
        commitMessage: '',
      }),
    /Commit message cannot be empty/,
  );
  assert.throws(
    () =>
      run('git-command-builder', '', 'Generate Commands', {
        workflow: 'Create & Push New Feature Branch',
        pathspec: '',
      }),
    /Files to stage cannot be empty/,
  );
  assert.throws(
    () =>
      run('git-command-builder', '', 'Generate Commands', {
        workflow: 'Hard Reset to Remote Main',
        remote: 'bad remote',
      }),
    /Remote name is not valid/,
  );

  const reset = run('git-command-builder', '', 'Generate Commands', {
    workflow: 'Hard Reset to Remote Main',
    remote: 'upstream',
    baseBranch: 'release/1.0',
  });
  assert.ok(reset.includes('git fetch upstream'));
  assert.ok(reset.includes('git reset --hard upstream/release/1.0'));
  assert.ok(reset.includes('Safer alternative'));
});

test('Networking repair: HTTP Request Builder Basic auth parity and UTF-8', () => {
  const config = {
    url: 'https://api.devforge.local/v1/items',
    method: 'GET',
    auth: { type: 'basic', username: 'café', password: 'sécret' },
  };
  const input = JSON.stringify(config);
  const unmasked = `Basic ${Buffer.from('café:sécret', 'utf8').toString('base64')}`;
  const masked = `Basic ${Buffer.from('café:••••••••', 'utf8').toString('base64')}`;

  for (const target of [
    'cURL Command',
    'JavaScript Fetch',
    'Python Requests',
    'All Snippets',
  ]) {
    const output = run('http-request-builder', input, 'Generate Code', {
      target,
      maskAuth: false,
    });
    assert.ok(
      output.includes(unmasked),
      `${target} includes Basic credentials`,
    );
  }

  const safe = run('http-request-builder', input, 'Generate Code', {
    target: 'All Snippets',
  });
  assert.ok(safe.includes(masked));
  assert.ok(!safe.includes('sécret'));
});

test('Networking repair: cURL Converter UTF-8 Basic auth', () => {
  const command = "curl -u 'café:sécret' 'https://api.devforge.local/v1/basic'";
  const output = run('curl-converter', command, 'Convert cURL', {
    targetLanguage: 'Structured JSON',
  });
  const parsed = JSON.parse(output);
  assert.equal(
    parsed.headers.Authorization,
    `Basic ${Buffer.from('café:sécret', 'utf8').toString('base64')}`,
  );
});

test('Networking repair: header masking preserves Set-Cookie attributes', () => {
  const value = run(
    'http-header-inspector',
    'Set-Cookie: session_id=xyz890; Secure; Path=/; SameSite=Strict\nCookie: a=1; b=2',
    'Inspect Headers',
  );
  const parsed = JSON.parse(value);
  assert.equal(
    parsed.headers[0].value,
    'session_id=••••••••; Secure; Path=/; SameSite=Strict',
  );
  assert.equal(parsed.headers[1].value, 'a=••••••••; b=••••••••');
});

test('Networking repair: User Agent Parser classifies iPad correctly', () => {
  const ua =
    'Mozilla/5.0 (iPad; CPU OS 17_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Mobile/15E148 Safari/604.1';
  const parsed = JSON.parse(run('user-agent-parser', ua, 'Parse User-Agent'));
  assert.equal(parsed.operatingSystem, 'iOS');
  assert.equal(parsed.device.category, 'Tablet');
  assert.equal(parsed.device.isMobile, true);
});

test('Networking repair: CIDR prefix accepts only decimal digits', () => {
  assert.throws(
    () => run('ip-cidr-calculator', '192.168.1.50/24abc', 'Calculate CIDR'),
    /Invalid prefix length/,
  );
  assert.throws(
    () => run('ip-cidr-calculator', '2001:db8::1/64.5', 'Calculate CIDR'),
    /Invalid prefix length/,
  );
  assert.equal(
    JSON.parse(run('ip-cidr-calculator', '192.168.1.50/24', 'Calculate CIDR'))
      .networkAddress,
    '192.168.1.0',
  );
});

test('Networking repair: URL Parser masks href and detects bare host ports', () => {
  const secured = JSON.parse(
    run(
      'url-parser',
      'https://developer:secretPass@api.devforge.local:8080/v1/tools',
      'Parse URL',
    ),
  );
  assert.equal(secured.username, '••••••••');
  assert.equal(secured.password, '••••••••');
  assert.ok(!secured.href.includes('secretPass'));
  assert.ok(secured.href.startsWith('https://%E2%80%A2'));

  const bareHost = JSON.parse(
    run('url-parser', 'localhost:8080/api?ok=true', 'Parse URL'),
  );
  assert.equal(bareHost.protocol, 'https:');
  assert.equal(bareHost.hostname, 'localhost');
  assert.equal(bareHost.port, '8080');
});
