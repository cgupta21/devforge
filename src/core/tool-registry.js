/**
 * DevForge Central Tool Registry
 * Single source of truth for all 50 developer utilities, routing, search, and execution.
 */

// JSON Suite
import { jsonFormatterTool } from '../tools/json/formatter.js';
import { jsonValidatorTool } from '../tools/json/validator.js';
import { jsonMinifierTool } from '../tools/json/minifier.js';
import { jsonTreeTool } from '../tools/json/tree-viewer.js';
import { jsonDiffTool } from '../tools/json/diff.js';
import { jsonPathTool } from '../tools/json/jsonpath.js';
import { jsonSchemaTool } from '../tools/json/schema-validator.js';
import { jsonToTsTool } from '../tools/json/typescript.js';

// Conversion Suite
import { jsonToCsvTool } from '../tools/conversion/json-to-csv.js';
import { csvToJsonTool } from '../tools/conversion/csv-to-json.js';
import { jsonToYamlTool } from '../tools/conversion/json-to-yaml.js';
import { yamlToJsonTool } from '../tools/conversion/yaml-to-json.js';
import { jsonToXmlTool } from '../tools/conversion/json-to-xml.js';
import { xmlToJsonTool } from '../tools/conversion/xml-to-json.js';
import { numberBaseTool } from '../tools/conversion/number-base.js';

// CSV & YAML Utilities
import { csvViewerTool } from '../tools/csv/viewer.js';
import { yamlFormatterTool } from '../tools/yaml/formatter.js';

// Encoding Suite
import { base64Tool } from '../tools/legacy/base64.js';
import { urlTool } from '../tools/legacy/url.js';
import { htmlTool } from '../tools/encoding/html.js';
import { unicodeTool } from '../tools/encoding/unicode.js';
import { hexTool } from '../tools/encoding/hex.js';
import { binaryTool } from '../tools/encoding/binary.js';
import { asciiTool } from '../tools/encoding/ascii.js';
import { base32Tool } from '../tools/encoding/base32.js';
import { base58Tool } from '../tools/encoding/base58.js';
import { base64UrlTool } from '../tools/encoding/base64url.js';
import { utf8InspectorTool } from '../tools/encoding/utf8-inspector.js';

// Networking Suite
import { urlParserTool } from '../tools/networking/url-parser.js';
import { queryStringTool } from '../tools/networking/query-string.js';

// Security Suite
import { hashTool } from '../tools/legacy/hash.js';
import { multiHashTool } from '../tools/security/multi-hash.js';
import { fileChecksumTool } from '../tools/security/file-checksum.js';
import { hmacGeneratorTool } from '../tools/security/hmac-generator.js';
import { hmacVerifierTool } from '../tools/security/hmac-verifier.js';
import { jwtDecoderTool } from '../tools/security/jwt-decoder.js';
import { jwtVerifierTool } from '../tools/security/jwt-verifier.js';
import { aesEncryptTool } from '../tools/security/aes-encrypt.js';
import { aesDecryptTool } from '../tools/security/aes-decrypt.js';
import { passwordStrengthTool } from '../tools/security/password-strength.js';
import { rsaKeygenTool } from '../tools/security/rsa-keygen.js';
import { rsaSignatureTool } from '../tools/security/rsa-signature.js';

// Generators Suite
import { uuidTool } from '../tools/legacy/uuid.js';
import { passwordGeneratorTool } from '../tools/generators/password.js';
import { randomTokenTool } from '../tools/generators/token.js';
import { nanoIdTool } from '../tools/generators/nanoid.js';
import { secureRandomTool } from '../tools/generators/secure-random.js';
import { loremIpsumTool } from '../tools/generators/lorem-ipsum.js';

// Formatters Suite
import { htmlFormatterTool } from '../tools/formatters/html.js';
import { cssFormatterTool } from '../tools/formatters/css.js';
import { jsFormatterTool } from '../tools/formatters/javascript.js';
import { tsFormatterTool } from '../tools/formatters/typescript.js';
import { sqlFormatterTool } from '../tools/formatters/sql.js';
import { markdownFormatterTool } from '../tools/formatters/markdown.js';

// Minifiers Suite
import { htmlMinifierTool } from '../tools/minifiers/html.js';
import { cssMinifierTool } from '../tools/minifiers/css.js';
import { jsMinifierTool } from '../tools/minifiers/javascript.js';

// Text Suite
import { textDiffTool } from '../tools/text/diff.js';
import { textStatsTool } from '../tools/text/stats.js';
import { caseConverterTool } from '../tools/text/case-converter.js';
import { duplicateLinesTool } from '../tools/text/duplicate-lines.js';
import { lineSorterTool } from '../tools/text/line-sorter.js';
import { findReplaceTool } from '../tools/text/find-replace.js';
import { whitespaceCleanerTool } from '../tools/text/whitespace-cleaner.js';

// Preview Suite
import { markdownPreviewTool } from '../tools/preview/markdown.js';
import { htmlPreviewTool } from '../tools/preview/html.js';

// Analysis Suite
import { codeStatsTool } from '../tools/analysis/code-stats.js';

// CSS & Design Suite (Phase 6)
import { colorConverterTool } from '../tools/color/color-converter.js';
import { cssGradientTool } from '../tools/css/css-gradient.js';
import { cssBoxShadowTool } from '../tools/css/box-shadow.js';
import { borderRadiusTool } from '../tools/css/border-radius.js';
import { flexboxPlaygroundTool } from '../tools/css/flexbox-playground.js';
import { cssGridTool } from '../tools/css/css-grid.js';
import { cubicBezierTool } from '../tools/css/cubic-bezier.js';
import { cssTransformTool } from '../tools/css/css-transform.js';
import { cssFilterTool } from '../tools/css/css-filter.js';
import { colorPaletteTool } from '../tools/color/color-palette.js';
import { contrastCheckerTool } from '../tools/accessibility/contrast-checker.js';
import { cssUnitConverterTool } from '../tools/css/css-unit-converter.js';
import { svgOptimizerTool } from '../tools/svg/svg-optimizer.js';
import { svgPreviewTool } from '../tools/svg/svg-preview.js';
import { cssAnimationTool } from '../tools/css/css-animation.js';

// Phase 7 Suite: Advanced Networking, Testing, DateTime, QR & DevOps (15 tools)
import { httpRequestTool } from '../tools/networking/http-request-builder.js';
import { curlConverterTool } from '../tools/networking/curl-converter.js';
import { httpStatusTool } from '../tools/networking/http-status-reference.js';
import { httpHeaderInspectorTool } from '../tools/networking/http-header-inspector.js';
import { userAgentParserTool } from '../tools/networking/user-agent-parser.js';
import { mimeInspectorTool } from '../tools/testing/mime-inspector.js';
import { ipCidrTool } from '../tools/networking/ip-cidr-calculator.js';
import { cronBuilderTool } from '../tools/datetime/cron-builder.js';
import { dateTimeConverterTool } from '../tools/datetime/datetime-converter.js';
import { dateDifferenceTool } from '../tools/datetime/date-difference.js';
import { mockDataTool } from '../tools/testing/mock-data-generator.js';
import { qrGeneratorTool } from '../tools/qr/qr-generator.js';
import { qrReaderTool } from '../tools/qr/qr-reader.js';
import { envEditorTool } from '../tools/devops/env-editor.js';
import { gitCommandTool } from '../tools/devops/git-command-builder.js';

// Text, Date & Testing Utilities
import { textTool } from '../tools/legacy/text.js';
import { timestampTool } from '../tools/legacy/timestamp.js';
import { regexTool } from '../tools/legacy/regex.js';

export const allTools = [
  // Phase 7 Suite (15 tools)
  httpRequestTool,
  curlConverterTool,
  httpStatusTool,
  httpHeaderInspectorTool,
  userAgentParserTool,
  mimeInspectorTool,
  ipCidrTool,
  cronBuilderTool,
  dateTimeConverterTool,
  dateDifferenceTool,
  mockDataTool,
  qrGeneratorTool,
  qrReaderTool,
  envEditorTool,
  gitCommandTool,

  // CSS & Design Suite (Phase 6 - 15 tools)
  colorConverterTool,
  cssGradientTool,
  cssBoxShadowTool,
  borderRadiusTool,
  flexboxPlaygroundTool,
  cssGridTool,
  cubicBezierTool,
  cssTransformTool,
  cssFilterTool,
  colorPaletteTool,
  contrastCheckerTool,
  cssUnitConverterTool,
  svgOptimizerTool,
  svgPreviewTool,
  cssAnimationTool,

  // Formatters Suite (6 tools)
  htmlFormatterTool,
  cssFormatterTool,
  jsFormatterTool,
  tsFormatterTool,
  sqlFormatterTool,
  markdownFormatterTool,

  // Minifiers Suite (3 tools)
  htmlMinifierTool,
  cssMinifierTool,
  jsMinifierTool,

  // Text Suite (8 tools)
  textDiffTool,
  textStatsTool,
  caseConverterTool,
  duplicateLinesTool,
  lineSorterTool,
  findReplaceTool,
  whitespaceCleanerTool,
  textTool,

  // Preview Suite (2 tools)
  markdownPreviewTool,
  htmlPreviewTool,

  // Analysis Suite (1 tool)
  codeStatsTool,

  // JSON Suite (8 tools)
  jsonFormatterTool,
  jsonValidatorTool,
  jsonMinifierTool,
  jsonTreeTool,
  jsonDiffTool,
  jsonPathTool,
  jsonSchemaTool,
  jsonToTsTool,

  // Conversion Suite (7 tools)
  jsonToCsvTool,
  csvToJsonTool,
  jsonToYamlTool,
  yamlToJsonTool,
  jsonToXmlTool,
  xmlToJsonTool,
  numberBaseTool,

  // Encoding Suite (11 tools)
  base64Tool,
  base64UrlTool,
  base32Tool,
  base58Tool,
  hexTool,
  binaryTool,
  asciiTool,
  unicodeTool,
  htmlTool,
  utf8InspectorTool,
  urlTool,

  // Networking Suite (2 tools)
  urlParserTool,
  queryStringTool,

  // CSV & YAML (2 tools)
  csvViewerTool,
  yamlFormatterTool,

  // Security Suite (12 tools)
  multiHashTool,
  fileChecksumTool,
  hmacGeneratorTool,
  hmacVerifierTool,
  jwtDecoderTool,
  jwtVerifierTool,
  aesEncryptTool,
  aesDecryptTool,
  passwordStrengthTool,
  rsaKeygenTool,
  rsaSignatureTool,
  hashTool,

  // Generators Suite (6 tools)
  passwordGeneratorTool,
  randomTokenTool,
  nanoIdTool,
  secureRandomTool,
  loremIpsumTool,
  uuidTool,

  // Utilities (2 tools)
  timestampTool,
  regexTool,
];

export function findToolById(id) {
  return allTools.find((t) => t.id === id);
}

export function getCategories() {
  const customOrder = [
    'All tools',
    'Favorites',
    'Recent',
    'CSS',
    'Design',
    'Accessibility',
    'SVG',
    'Formatters',
    'Minifiers',
    'Text',
    'Preview',
    'Analysis',
    'Security',
    'Generators',
    'JSON',
    'Encoding',
    'Networking',
    'Data Conversion',
    'CSV',
    'YAML',
    'Date & time',
    'Testing',
    'DevOps',
  ];
  const found = new Set(allTools.map((t) => t.category));
  const result = customOrder.filter(
    (c) => ['All tools', 'Favorites', 'Recent'].includes(c) || found.has(c),
  );
  for (const cat of found) {
    if (!result.includes(cat)) result.push(cat);
  }
  return result;
}
