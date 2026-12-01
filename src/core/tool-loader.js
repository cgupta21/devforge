/**
 * DevForge Dynamic Tool Loader Map
 * Maps each tool identifier to a dynamic import() promise.
 * Enables Rollup/Vite code-splitting so heavy modules (formatters, parsers, QR, minifiers)
 * are loaded strictly on demand rather than on the initial homepage bundle.
 */

export const toolLoaders = {
  // Phase 7 Suite
  'http-request-builder': () =>
    import('../tools/networking/http-request-builder.js').then(
      (m) => m.httpRequestTool,
    ),
  'curl-converter': () =>
    import('../tools/networking/curl-converter.js').then(
      (m) => m.curlConverterTool,
    ),
  'http-status-reference': () =>
    import('../tools/networking/http-status-reference.js').then(
      (m) => m.httpStatusTool,
    ),
  'http-header-inspector': () =>
    import('../tools/networking/http-header-inspector.js').then(
      (m) => m.httpHeaderInspectorTool,
    ),
  'user-agent-parser': () =>
    import('../tools/networking/user-agent-parser.js').then(
      (m) => m.userAgentParserTool,
    ),
  'mime-inspector': () =>
    import('../tools/testing/mime-inspector.js').then(
      (m) => m.mimeInspectorTool,
    ),
  'ip-cidr-calculator': () =>
    import('../tools/networking/ip-cidr-calculator.js').then(
      (m) => m.ipCidrTool,
    ),
  'cron-builder': () =>
    import('../tools/datetime/cron-builder.js').then((m) => m.cronBuilderTool),
  'datetime-converter': () =>
    import('../tools/datetime/datetime-converter.js').then(
      (m) => m.dateTimeConverterTool,
    ),
  'date-difference': () =>
    import('../tools/datetime/date-difference.js').then(
      (m) => m.dateDifferenceTool,
    ),
  'mock-data-generator': () =>
    import('../tools/testing/mock-data-generator.js').then(
      (m) => m.mockDataTool,
    ),
  'qr-generator': () =>
    import('../tools/qr/qr-generator.js').then((m) => m.qrGeneratorTool),
  'qr-reader': () =>
    import('../tools/qr/qr-reader.js').then((m) => m.qrReaderTool),
  'env-editor': () =>
    import('../tools/devops/env-editor.js').then((m) => m.envEditorTool),
  'git-command-builder': () =>
    import('../tools/devops/git-command-builder.js').then(
      (m) => m.gitCommandTool,
    ),

  // Phase 6 Suite
  'color-converter': () =>
    import('../tools/color/color-converter.js').then(
      (m) => m.colorConverterTool,
    ),
  'css-gradient': () =>
    import('../tools/css/css-gradient.js').then((m) => m.cssGradientTool),
  'box-shadow': () =>
    import('../tools/css/box-shadow.js').then((m) => m.cssBoxShadowTool),
  'border-radius': () =>
    import('../tools/css/border-radius.js').then((m) => m.borderRadiusTool),
  'flexbox-playground': () =>
    import('../tools/css/flexbox-playground.js').then(
      (m) => m.flexboxPlaygroundTool,
    ),
  'css-grid': () =>
    import('../tools/css/css-grid.js').then((m) => m.cssGridTool),
  'cubic-bezier': () =>
    import('../tools/css/cubic-bezier.js').then((m) => m.cubicBezierTool),
  'css-transform': () =>
    import('../tools/css/css-transform.js').then((m) => m.cssTransformTool),
  'css-filter': () =>
    import('../tools/css/css-filter.js').then((m) => m.cssFilterTool),
  'color-palette': () =>
    import('../tools/color/color-palette.js').then((m) => m.colorPaletteTool),
  'contrast-checker': () =>
    import('../tools/accessibility/contrast-checker.js').then(
      (m) => m.contrastCheckerTool,
    ),
  'css-unit-converter': () =>
    import('../tools/css/css-unit-converter.js').then(
      (m) => m.cssUnitConverterTool,
    ),
  'svg-optimizer': () =>
    import('../tools/svg/svg-optimizer.js').then((m) => m.svgOptimizerTool),
  'svg-preview': () =>
    import('../tools/svg/svg-preview.js').then((m) => m.svgPreviewTool),
  'css-animation': () =>
    import('../tools/css/css-animation.js').then((m) => m.cssAnimationTool),

  // Phase 5 Formatters
  'html-formatter': () =>
    import('../tools/formatters/html.js').then((m) => m.htmlFormatterTool),
  'css-formatter': () =>
    import('../tools/formatters/css.js').then((m) => m.cssFormatterTool),
  'js-formatter': () =>
    import('../tools/formatters/javascript.js').then((m) => m.jsFormatterTool),
  'ts-formatter': () =>
    import('../tools/formatters/typescript.js').then((m) => m.tsFormatterTool),
  'sql-formatter': () =>
    import('../tools/formatters/sql.js').then((m) => m.sqlFormatterTool),
  'markdown-formatter': () =>
    import('../tools/formatters/markdown.js').then(
      (m) => m.markdownFormatterTool,
    ),

  // Phase 5 Minifiers
  'html-minifier': () =>
    import('../tools/minifiers/html.js').then((m) => m.htmlMinifierTool),
  'css-minifier': () =>
    import('../tools/minifiers/css.js').then((m) => m.cssMinifierTool),
  'js-minifier': () =>
    import('../tools/minifiers/javascript.js').then((m) => m.jsMinifierTool),

  // Phase 5 Text Suite
  'text-diff': () =>
    import('../tools/text/diff.js').then((m) => m.textDiffTool),
  'text-stats': () =>
    import('../tools/text/stats.js').then((m) => m.textStatsTool),
  'case-converter': () =>
    import('../tools/text/case-converter.js').then((m) => m.caseConverterTool),
  'duplicate-lines': () =>
    import('../tools/text/duplicate-lines.js').then(
      (m) => m.duplicateLinesTool,
    ),
  'line-sorter': () =>
    import('../tools/text/line-sorter.js').then((m) => m.lineSorterTool),
  'find-replace': () =>
    import('../tools/text/find-replace.js').then((m) => m.findReplaceTool),
  'whitespace-cleaner': () =>
    import('../tools/text/whitespace-cleaner.js').then(
      (m) => m.whitespaceCleanerTool,
    ),

  // Phase 5 Previews & Analysis
  'markdown-preview': () =>
    import('../tools/preview/markdown.js').then((m) => m.markdownPreviewTool),
  'html-preview': () =>
    import('../tools/preview/html.js').then((m) => m.htmlPreviewTool),
  'code-stats': () =>
    import('../tools/analysis/code-stats.js').then((m) => m.codeStatsTool),

  // JSON Suite
  json: () =>
    import('../tools/json/formatter.js').then((m) => m.jsonFormatterTool),
  'json-validator': () =>
    import('../tools/json/validator.js').then((m) => m.jsonValidatorTool),
  'json-minifier': () =>
    import('../tools/json/minifier.js').then((m) => m.jsonMinifierTool),
  'json-tree': () =>
    import('../tools/json/tree-viewer.js').then((m) => m.jsonTreeTool),
  'json-diff': () =>
    import('../tools/json/diff.js').then((m) => m.jsonDiffTool),
  jsonpath: () =>
    import('../tools/json/jsonpath.js').then((m) => m.jsonPathTool),
  'json-schema': () =>
    import('../tools/json/schema-validator.js').then((m) => m.jsonSchemaTool),
  'json-to-ts': () =>
    import('../tools/json/typescript.js').then((m) => m.jsonToTsTool),

  // Conversion Suite
  'json-to-csv': () =>
    import('../tools/conversion/json-to-csv.js').then((m) => m.jsonToCsvTool),
  'csv-to-json': () =>
    import('../tools/conversion/csv-to-json.js').then((m) => m.csvToJsonTool),
  'json-to-yaml': () =>
    import('../tools/conversion/json-to-yaml.js').then((m) => m.jsonToYamlTool),
  'yaml-to-json': () =>
    import('../tools/conversion/yaml-to-json.js').then((m) => m.yamlToJsonTool),
  'json-to-xml': () =>
    import('../tools/conversion/json-to-xml.js').then((m) => m.jsonToXmlTool),
  'xml-to-json': () =>
    import('../tools/conversion/xml-to-json.js').then((m) => m.xmlToJsonTool),
  'number-base': () =>
    import('../tools/conversion/number-base.js').then((m) => m.numberBaseTool),

  // CSV & YAML
  'csv-viewer': () =>
    import('../tools/csv/viewer.js').then((m) => m.csvViewerTool),
  'yaml-formatter': () =>
    import('../tools/yaml/formatter.js').then((m) => m.yamlFormatterTool),

  // Encoding Suite
  base64: () => import('../tools/legacy/base64.js').then((m) => m.base64Tool),
  base64url: () =>
    import('../tools/encoding/base64url.js').then((m) => m.base64UrlTool),
  base32: () => import('../tools/encoding/base32.js').then((m) => m.base32Tool),
  base58: () => import('../tools/encoding/base58.js').then((m) => m.base58Tool),
  hex: () => import('../tools/encoding/hex.js').then((m) => m.hexTool),
  binary: () => import('../tools/encoding/binary.js').then((m) => m.binaryTool),
  ascii: () => import('../tools/encoding/ascii.js').then((m) => m.asciiTool),
  unicode: () =>
    import('../tools/encoding/unicode.js').then((m) => m.unicodeTool),
  'html-entities': () =>
    import('../tools/encoding/html.js').then((m) => m.htmlTool),
  'utf8-inspector': () =>
    import('../tools/encoding/utf8-inspector.js').then(
      (m) => m.utf8InspectorTool,
    ),
  url: () => import('../tools/legacy/url.js').then((m) => m.urlTool),

  // Networking Suite
  'url-parser': () =>
    import('../tools/networking/url-parser.js').then((m) => m.urlParserTool),
  'query-string': () =>
    import('../tools/networking/query-string.js').then(
      (m) => m.queryStringTool,
    ),

  // Security Suite
  hash: () => import('../tools/legacy/hash.js').then((m) => m.hashTool),
  'multi-hash': () =>
    import('../tools/security/multi-hash.js').then((m) => m.multiHashTool),
  'file-checksum': () =>
    import('../tools/security/file-checksum.js').then(
      (m) => m.fileChecksumTool,
    ),
  'hmac-generator': () =>
    import('../tools/security/hmac-generator.js').then(
      (m) => m.hmacGeneratorTool,
    ),
  'hmac-verifier': () =>
    import('../tools/security/hmac-verifier.js').then(
      (m) => m.hmacVerifierTool,
    ),
  'jwt-decoder': () =>
    import('../tools/security/jwt-decoder.js').then((m) => m.jwtDecoderTool),
  'jwt-verifier': () =>
    import('../tools/security/jwt-verifier.js').then((m) => m.jwtVerifierTool),
  'aes-encrypt': () =>
    import('../tools/security/aes-encrypt.js').then((m) => m.aesEncryptTool),
  'aes-decrypt': () =>
    import('../tools/security/aes-decrypt.js').then((m) => m.aesDecryptTool),
  'password-strength': () =>
    import('../tools/security/password-strength.js').then(
      (m) => m.passwordStrengthTool,
    ),
  'rsa-keygen': () =>
    import('../tools/security/rsa-keygen.js').then((m) => m.rsaKeygenTool),
  'rsa-signature': () =>
    import('../tools/security/rsa-signature.js').then(
      (m) => m.rsaSignatureTool,
    ),

  // Generators Suite
  password: () =>
    import('../tools/generators/password.js').then(
      (m) => m.passwordGeneratorTool,
    ),
  token: () =>
    import('../tools/generators/token.js').then((m) => m.randomTokenTool),
  nanoid: () =>
    import('../tools/generators/nanoid.js').then((m) => m.nanoIdTool),
  'secure-random': () =>
    import('../tools/generators/secure-random.js').then(
      (m) => m.secureRandomTool,
    ),
  'lorem-ipsum': () =>
    import('../tools/generators/lorem-ipsum.js').then((m) => m.loremIpsumTool),
  uuid: () => import('../tools/legacy/uuid.js').then((m) => m.uuidTool),

  // Utilities
  timestamp: () =>
    import('../tools/legacy/timestamp.js').then((m) => m.timestampTool),
  regex: () => import('../tools/legacy/regex.js').then((m) => m.regexTool),
  text: () => import('../tools/legacy/text.js').then((m) => m.textTool),
};

export async function loadToolById(id) {
  const loader = toolLoaders[id];
  if (!loader) {
    throw new Error(`Tool implementation loader not found for: "${id}"`);
  }
  return await loader();
}
