# DevForge

**Tagline:** All-in-one developer tools  
**Slogan:** Engineer. Transform. Build.  
**Live Application:** [https://devforge-tools.pages.dev](https://devforge-tools.pages.dev)  
**GitHub Repository:** [https://github.com/cgupta21/devforge](https://github.com/cgupta21/devforge)

DevForge is a privacy-first, client-side developer utility platform built with native Web standards (JavaScript ES modules, Web Workers, Web Crypto, SVG, and CSS) and Vite.

---

## Getting Started

Install Node.js 22 or later. From the project directory:

```sh
# Install dependencies
npm install

# Start local development server with Vite (Required for full module resolution)
npm run dev

# Run unit tests
npm test

# Check code formatting compliance
npm run format:check

# Auto-format all project files
npm run format

# Production build
npm run build

# Preview production build
npm run preview
```

### No-Install Preview Server

Run `node dev.mjs` directly from the project root to preview the zero-dependency utilities via the built-in HTTP server on `http://localhost:5173`. For the complete 100-tool suite with full package resolution, use `npm run dev`.

---

## Phase 7 Architecture & Tools (100 Functional Tools)

DevForge features **exactly 100 fully client-side developer tools** organized into a modular, scalable architecture:

```text
src/
  components/
    data-table.js          # Interactive CSV table with sorting, search & pagination
    editor.js              # Reusable dual editor with line numbers, stats & fullscreen
    machine.js             # Industrial forging machine component & operation state manager
    tree-viewer.js         # Searchable hierarchical JSON tree viewer with path copying
    controls/
      visual-controls.js   # Reusable sliders, numeric inputs, color pickers, select dropdowns
    previews/
      visual-workspace.js  # Interactive visual generator workspace & live preview engines
    editor/
      syntax-highlighter.js # Fast syntax tokenizers & keyboard indentation helpers

  tools/
    networking/
      http-request-builder.js # HTTP request builder with cURL, Fetch, Python export & auth masking
      curl-converter.js      # cURL command to Fetch, Python Requests, and JSON converter
      http-status-reference.js # Searchable IETF RFC 9110 HTTP status reference
      http-header-inspector.js # HTTP header parser with security explanations & masking
      user-agent-parser.js   # User-Agent browser, engine, OS, and device classifier
      ip-cidr-calculator.js  # IPv4/IPv6 CIDR subnet calculator with /31 point-to-point support
      url-parser.js          # URL component parser with credential masking
      query-string.js        # Query string parser & builder

    testing/
      mime-inspector.js      # Binary file signature (magic number) analyzer
      mock-data-generator.js # Synthetic data generator (JSON, CSV, SQL) with PRNG seeds

    datetime/
      cron-builder.js        # 5-field cron builder, human-readable explainer, and schedule preview
      datetime-converter.js  # ISO 8601, Unix seconds/ms, and global IANA time zone converter
      date-difference.js     # Exact duration and calendar weekday difference calculator

    qr/
      qr-generator.js        # Scannable QR code generator (SVG & Data URL)
      qr-reader.js           # Client-side QR code symbol decoder

    devops/
      env-editor.js          # .env parser, validator, duplicate detector, and .env.example generator
      git-command-builder.js # Interactive Git workflow generator with destructive warnings

    color/
      color-converter.js   # Accurate HEX, HEXA, RGB, RGBA, HSL, HSLA converter
      color-palette.js     # Harmonic palette generator (monochromatic, analogous, triadic, etc.)

    css/
      css-gradient.js      # Linear, radial, conic gradient generator with presets
      box-shadow.js        # Multi-layer box shadow generator with inset control
      border-radius.js     # 4-corner and 8-value elliptical border-radius generator
      flexbox-playground.js # Interactive Flexbox playground with container/item CSS
      css-grid.js          # CSS Grid layout designer with track sizing and code export
      cubic-bezier.js      # Cubic Bézier curve visualizer with SVG curve & easing presets
      css-transform.js     # 2D & 3D CSS transform generator with perspective
      css-filter.js        # CSS graphic filter generator (blur, contrast, brightness, sepia)
      css-unit-converter.js # Length unit converter (px, rem, em, vw, vh, pt, in, cm, mm)
      css-animation.js     # Keyframe animation generator with prefers-reduced-motion

    accessibility/
      contrast-checker.js  # WCAG 2.1 relative luminance and AA/AAA contrast checker

    svg/
      svg-optimizer.js     # SVG cleaner and optimizer with size reduction metrics
      svg-preview.js       # Isolated SVG previewer with sanitization and zoom

    formatters/
      html.js              # HTML Formatter (Prettier lazy loaded)
      css.js               # CSS Formatter (Prettier lazy loaded)
      javascript.js        # JavaScript Formatter (Prettier lazy loaded)
      typescript.js        # TypeScript Formatter (Prettier lazy loaded)
      sql.js               # SQL Formatter (PostgreSQL, MySQL, SQLite, Standard)
      markdown.js          # Markdown Formatter (Prettier lazy loaded)

    minifiers/
      html.js              # HTML Minifier with pre/code/script preservation
      css.js               # CSS Minifier with comment/whitespace reduction
      javascript.js        # JavaScript Minifier (Terser AST compression)

    text/
      diff.js              # Line-by-line Text Diff with additions/deletions stats
      stats.js             # Text Statistics (characters, words, reading/speaking time)
      case-converter.js    # Multi-format Case Converter (10 naming conventions)
      duplicate-lines.js   # Duplicate Line Remover (first/last occurrence, case options)
      line-sorter.js       # Line Sorter (alphabetical, natural, numeric, length)
      find-replace.js      # Text Find & Replace with regex and match counter
      whitespace-cleaner.js # Whitespace Cleaner (trim, indent, invisible character purge)

    preview/
      markdown.js          # GFM Markdown Preview with DOMPurify sanitization
      html.js              # HTML Sandbox Preview with strict CSP & opaque iframe

    analysis/
      code-stats.js        # Code Statistics (lines, blank, comment, code lines)

    generators/
      lorem-ipsum.js       # Bounded Lorem Ipsum Generator (paragraphs/sentences/words)
      password.js          # Cryptographically secure unbiased password generator
      token.js             # Secure random token generator (hex, base64, base64url)
      nanoid.js            # Unbiased URL-safe NanoID generator with custom alphabet
      secure-random.js     # Unbiased secure random integer generator with BigInt support

    security/
      multi-hash.js        # Multi-hash generator (SHA-1 legacy, SHA-256, SHA-384, SHA-512)
      file-checksum.js     # File checksum calculator & comparator
      hmac-generator.js    # HMAC generator (SHA-256/384/512 with UTF-8, hex, base64 keys)
      hmac-verifier.js     # Timing-safe HMAC verifier using Web Crypto subtle.verify
      jwt-decoder.js       # Client-side JWT decoder with expiration & claims formatting
      jwt-verifier.js      # JWT verifier (HS256/384/512, RS256/384/512, rejects alg: none)
      aes-encrypt.js       # AES-256-GCM + PBKDF2-HMAC-SHA-256 authenticated encryption
      aes-decrypt.js       # AES-256-GCM authenticated envelope decryption
      password-strength.js # Password entropy, pattern, and dictionary strength analyzer
      rsa-keygen.js        # RSA-PSS keypair generator (2048/3072/4096-bit SPKI/PKCS#8 PEM)
      rsa-signature.js     # RSA-PSS digital signature signer and verifier

    json/
      formatter.js         # Formatter with 2-space, 4-space, Tab, and key sorting
      validator.js         # Syntax validator with line/col error pinpointing & precision checks
      minifier.js          # Whitespace stripper with compression statistics
      tree-viewer.js       # Hierarchical object/array parser
      diff.js              # Structural diff engine (key-order independent)
      jsonpath.js          # JSONPath Plus query tester (eval disabled)
      schema-validator.js  # CSP-safe, fail-closed Draft-07 / Draft 2020-12 subset
      typescript.js        # TypeScript interface & type definition generator

    conversion/
      json-to-csv.js       # JSON to CSV with spreadsheet formula injection protection
      csv-to-json.js       # CSV to JSON with string & leading-zero preservation
      json-to-yaml.js      # JSON to clean YAML serialization
      yaml-to-json.js      # Safe YAML to JSON with duplicate key detection
      json-to-xml.js       # JSON to XML with customizable root and declaration
      xml-to-json.js       # XML to JSON with attribute preservation & XXE mitigation
      number-base.js       # BigInt arbitrary precision base converter (2–36)

    encoding/
      ascii.js             # ASCII code converter (0-127) with non-ASCII validation
      base32.js            # RFC 4648 Base32 encoder/decoder
      base58.js            # Bitcoin Base58 encoder/decoder with leading zero preservation
      base64url.js         # RFC 4648 Base64URL safe encoder/decoder
      binary.js            # 8-bit binary byte group converter
      hex.js               # Hexadecimal byte encoder/decoder with case & separator options
      html.js              # HTML entity encoder/decoder for named and numeric entities
      unicode.js           # Unicode escape sequence converter (\uXXXX, \u{XXXXX}, U+XXXX)
      utf8-inspector.js    # Character, code point, byte, and grapheme cluster inspector

    networking/
      url-parser.js        # URL component parser with credential masking
      query-string.js      # Query string to JSON parser & builder with duplicate key handling

    csv/
      viewer.js            # CSV tabular parsing & column indexing

    yaml/
      formatter.js         # YAML formatter with comment preservation

    legacy/
      base64.js            # UTF-8 Base64 encoder/decoder
      url.js               # URL component and full URI encoder/decoder
      hash.js              # SHA-256 subtle crypto digest
      uuid.js              # Version 4 UUID generator
      text.js              # Text transformer (case, trimming)
      timestamp.js         # Unix seconds and ISO date converter
      regex.js             # Regular expression tester

  core/
    crypto-utils.js        # Native Web Crypto subtle wrappers for digests, HMAC, AES, RSA
    encoding-utils.js      # Shared UTF-8, hex, binary, and byte conversions
    tool-registry.js       # Centralized tool registry & category manager
    storage.js             # Safe localStorage read/write with error resilience
    validation.js          # Resource limit checks, formula sanitization & precision checks
    file-utils.js          # File reading, blob downloads & clipboard copy

  worker.js                # Background Web Worker processing
  style.css                # Industrial responsive dark/light styling & animations
  tools.test.js            # Unit test suite covering all 70 tools
```

---

## Security & Privacy Highlights

- **100% Client-Side Tool Processing**: All developer tool processing remains client-side; no user inputs, passwords, keys, files, or plaintext leave the browser.
- **Optional Website Analytics**: Cloudflare Web Analytics is an optional website-level analytics integration intended for aggregate traffic and page performance measurement without analytics cookies, not developer tool input collection.
- **Native Web Crypto Architecture**: Standardized, hardware-accelerated cryptographic primitives (`crypto.subtle`) for hashing, HMAC, PBKDF2, AES-GCM, and RSA-PSS.
- **Timing-Attack Resistance**: HMAC and RSA verification rely on native `crypto.subtle.verify` to prevent timing side-channel attacks.
- **Authenticated Encryption**: AES-256-GCM coupled with PBKDF2-HMAC-SHA-256 (random 128-bit salt, 96-bit IV, 100,000 iterations) protects confidentiality and detects tampering.
- **Unbiased Random Sampling**: Password, NanoID, token, and random integer generators use `crypto.getRandomValues` with rejection sampling to eliminate modulo bias.
- **JWT Security Safeguards**: Unsecured algorithm `none` is strictly rejected; clear visual disclaimers distinguish decoded claims from verified signatures.
- **Formula Injection Mitigation**: In CSV exports, cells starting with `=`, `+`, `-`, `@`, tab, or carriage return are sanitized to prevent spreadsheet execution exploits.
- **XML External Entity (XXE) Protection**: DTD and entity declarations are strictly rejected during XML parsing.
- **Safe JSONPath Queries**: Executed with script evaluation (`eval`) disabled to prevent arbitrary code execution.
- **Safe YAML Processing**: Restricts custom tags, enforces unique keys, and caps alias expansion to 100 to prevent denial-of-service attacks.
- **Credential Masking**: URL Parser automatically masks sensitive username and password components (`••••••••`).
- **Arbitrary Precision Arithmetic**: Number Base Converter and Secure Random use native `BigInt` to prevent IEEE 754 precision loss on large integers.
- **DOM Injection Protection**: All dynamic user-supplied contents in trees, tables, and editors are rendered using safe DOM text bindings without raw HTML execution.
