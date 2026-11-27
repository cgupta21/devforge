/**
 * DevForge Public Informational Content Pages Component
 * High-quality, professional markdown-like views for About, Privacy, Terms, Help, and Licenses.
 * Engineered for clean vertical hierarchy, readable line length, and client-side data isolation.
 */

export function renderInfoPageHeader({
  breadcrumb,
  eyebrow,
  title,
  meta,
  intro,
}) {
  return `
    <header class="info-page-header static-page-header">
      <nav class="info-page-breadcrumb" aria-label="Breadcrumb">
        <a href="/" class="info-page-bc-link">DevForge</a>
        <span class="info-page-bc-sep">/</span>
        <span class="info-page-bc-current">${breadcrumb}</span>
      </nav>
      <div class="info-page-eyebrow eyebrow">${eyebrow}</div>
      <h1 class="info-page-title">${title}</h1>
      ${meta ? `<div class="info-page-meta static-subtitle">${meta}</div>` : ''}
      ${intro ? `<p class="info-page-intro">${intro}</p>` : ''}
      <hr class="info-page-divider" />
    </header>
  `;
}

export function renderAboutPage() {
  const header = renderInfoPageHeader({
    breadcrumb: 'About DevForge',
    eyebrow: 'DEVFORGE ARCHITECTURE',
    title: 'About DevForge',
    meta: 'Built for client-side execution, data security, and velocity.',
    intro:
      'DevForge is an all-in-one developer workstation engineered with 100 specialized utilities. Every tool computation executes locally within browser memory without transmitting developer tool inputs to remote servers.',
  });

  return `
<article class="info-page static-page-container">
  <div class="info-page-container">
    ${header}

    <div class="info-page-content static-content-body">
      <section class="info-page-section">
        <h2>The Mission</h2>
        <p>Modern developer utilities are too often bloated with advertising, network trackers, and unnecessary cloud roundtrips. Pasting sensitive API keys, SQL queries, private certificates, or proprietary data into unknown remote servers introduces serious security vulnerabilities.</p>
        <p>DevForge was engineered to eliminate this risk: an all-in-one precision workstation of <strong>100 developer tools</strong> executing locally in your browser without transmitting developer tool inputs to remote servers.</p>
      </section>

      <section class="info-page-section">
        <h2>Local Processing Architecture</h2>
        <p>DevForge leverages modern web standards to provide desktop-grade developer speed directly in the browser:</p>
        <ul>
          <li><strong>Web Workers:</strong> Heavy parsing, formatting, and minification tasks run in isolated background threads to keep the main user interface fluid and responsive.</li>
          <li><strong>Web Crypto API:</strong> Industry-standard cryptographic primitives (AES-256-GCM, RSA-PSS, SHA-2, HMAC, PBKDF2) run on native browser hardware without third-party server calls.</li>
          <li><strong>Dynamic On-Demand Loading:</strong> Heavy libraries (Babel, Terser, PapaParse, DOMPurify) load strictly when their corresponding tool is launched.</li>
        </ul>
      </section>

      <section class="info-page-section">
        <h2>Industrial Visual Identity</h2>
        <p>DevForge takes inspiration from precision metalworking and foundry craft. The anvil and hammer symbolize raw ideas being forged into production-ready software.</p>
        <p>Build 03 — Version 1.0.0 (Production Release Candidate)</p>
      </section>
    </div>
  </div>
</article>
`;
}

export function renderPrivacyPage() {
  const header = renderInfoPageHeader({
    breadcrumb: 'Privacy Policy',
    eyebrow: 'DATA INTEGRITY & PRIVACY',
    title: 'Privacy Policy',
    meta: 'Effective Date: November 2026 · Client-side privacy statement',
    intro:
      'DevForge is fundamentally designed around client-side execution. Your code, inputs, files, and outputs are never transmitted over the network or saved to remote servers.',
  });

  return `
<article class="info-page static-page-container">
  <div class="info-page-container">
    ${header}

    <div class="info-page-content static-content-body">
      <section class="info-page-section">
        <h2>1. Local-First Processing Guarantee</h2>
        <p>DevForge is fundamentally designed around client-side execution. When you format JSON, generate RSA keys, encrypt data, or decode tokens, the operations take place exclusively in your local browser memory via JavaScript, Web Workers, and the Web Crypto API.</p>
        <p><strong>Developer tool inputs, code, files, and outputs are processed locally in your browser and are not intentionally transmitted to remote servers.</strong></p>
      </section>

      <section class="info-page-section">
        <h2>2. What We Store Locally</h2>
        <p>DevForge uses standard browser <code>localStorage</code> solely to remember non-sensitive user preferences:</p>
        <ul>
          <li><code>df-theme</code>: Light or dark theme choice.</li>
          <li><code>df-favorites</code>: List of tool IDs you have pinned as favorites.</li>
          <li><code>df-recent</code>: List of up to 16 recently visited tool IDs.</li>
        </ul>
        <p>We do not store passwords, tokens, uploaded files, or tool outputs in persistent storage.</p>
      </section>

      <section class="info-page-section">
        <h2>3. Website Analytics</h2>
        <p>DevForge may use Cloudflare Web Analytics to measure aggregate website traffic and page performance. This service is designed to operate without analytics cookies or cross-site visitor profiling.</p>
        <p>Developer tool processing remains client-side. DevForge does not intentionally transmit developer tool inputs, source code, uploaded files, passwords, cryptographic keys, authentication tokens, or generated outputs to its analytics provider.</p>
        <p>Cloudflare Web Analytics may process page navigation information, referrer information, and browser performance measurements to help us understand and improve website performance.</p>
        <p>For additional information, refer to Cloudflare's Privacy Policy: <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">https://www.cloudflare.com/privacypolicy/</a></p>
      </section>

      <section class="info-page-section">
        <h2>4. Hosting & Infrastructure Notice</h2>
        <p><em>Notice for Legal Review:</em> When requesting static files from any hosting provider (such as Cloudflare Pages, Vercel, or GitHub Pages), standard HTTP request logs (IP address, user agent, requested URL) are processed by that hosting infrastructure according to their respective policies.</p>
      </section>
    </div>
  </div>
</article>
`;
}

export function renderTermsPage() {
  const header = renderInfoPageHeader({
    breadcrumb: 'Terms of Use',
    eyebrow: 'LEGAL INFORMATION',
    title: 'Terms of Use',
    meta: 'Version 1.0.0 · Draft for Owner Review',
    intro:
      'Terms of use, output verification guidelines, and license disclosures for the DevForge developer workstation.',
  });

  return `
<article class="info-page static-page-container">
  <div class="info-page-container">
    ${header}

    <div class="info-page-content static-content-body">
      <section class="info-page-section">
        <h2>1. Permitted Use</h2>
        <p>DevForge is provided as a free developer workstation for transforming, inspecting, validating, and testing code, data structures, and cryptographic representations.</p>
      </section>

      <section class="info-page-section">
        <h2>2. Output Verification & Disclaimer</h2>
        <p>All calculations, conversions, and transformations are performed automatically in your browser. While DevForge is rigorously tested against standard specifications, you are solely responsible for verifying the accuracy of formatted code, cryptographic keys, or generated outputs prior to deploying them into mission-critical production environments.</p>
        <p>The software is provided "AS IS", without warranty of any kind, express or implied.</p>
      </section>

      <section class="info-page-section">
        <h2>3. Third-Party Licenses</h2>
        <p>DevForge incorporates open-source libraries under permissive licenses (MIT, ISC, Apache 2.0, BSD). Complete attribution notices and copyright disclosures are available in the <a href="/licenses/" class="info-page-bc-link">Third-Party Software & Licenses</a> documentation.</p>
      </section>
    </div>
  </div>
</article>
`;
}

export function renderHelpPage() {
  const header = renderInfoPageHeader({
    breadcrumb: 'Help & FAQ',
    eyebrow: 'DOCUMENTATION & FAQ',
    title: 'Help & Frequently Asked Questions',
    meta: 'Master your DevForge workstation shortcuts, features, and offline capabilities.',
    intro:
      'Quick reference guide for keyboard shortcuts, offline PWA capabilities, and client-side processing specifications.',
  });

  return `
<article class="info-page static-page-container">
  <div class="info-page-container">
    ${header}

    <div class="info-page-content static-content-body">
      <section class="info-page-section">
        <h2>Keyboard Shortcuts</h2>
        <ul>
          <li><kbd>Ctrl K</kbd> / <kbd>Cmd K</kbd>: Open the Command Palette to instantly search and jump to any of the 100 tools.</li>
          <li><kbd>Escape</kbd>: Exit editor focus or dismiss modal dialogs.</li>
          <li><kbd>Tab</kbd>: Insert 2-space indentation inside code editors.</li>
        </ul>
      </section>

      <section class="info-page-section">
        <h2>Frequently Asked Questions</h2>
        <div class="info-faq-card">
          <h3>Do I need to create an account?</h3>
          <p>No. DevForge requires no signups, logins, or authentication. All 100 tools are immediately available.</p>
        </div>

        <div class="info-faq-card">
          <h3>Can I use DevForge offline?</h3>
          <p>Yes. DevForge includes a Progressive Web App (PWA) service worker that caches the application shell. Once loaded, core tools work seamlessly even without an internet connection.</p>
        </div>

        <div class="info-faq-card">
          <h3>Why do some tools have a 5 MB file size limit?</h3>
          <p>Because processing runs entirely within your browser's JavaScript engine, very large files could freeze browser tabs. The 5 MB threshold ensures instant, responsive formatting and validation.</p>
        </div>

        <div class="info-faq-card">
          <h3>Why do cryptographic tools require HTTPS or localhost?</h3>
          <p>The standard Web Crypto API (<code>window.crypto.subtle</code>) is restricted by web browser security standards to secure contexts (HTTPS or <code>localhost</code>).</p>
        </div>
      </section>
    </div>
  </div>
</article>
`;
}

export function renderLicensesPage() {
  const header = renderInfoPageHeader({
    breadcrumb: 'Licenses',
    eyebrow: 'OPEN SOURCE ATTRIBUTIONS',
    title: 'Third-Party Software & Licenses',
    meta: 'Open-source libraries and licenses powering DevForge.',
    intro:
      'DevForge is built on modern web standards and open-source software. We gratefully acknowledge the authors and contributors of the following open-source projects.',
  });

  const runtimeDeps = [
    {
      name: 'Papa Parse',
      pkg: 'papaparse',
      license: 'MIT',
      purpose: 'Fast in-browser CSV parsing, serialization, and streaming.',
      copyright: '(c) 2015 Matthew Holt',
    },
    {
      name: 'YAML',
      pkg: 'yaml',
      license: 'ISC',
      purpose: 'Safe YAML parser with comment preservation.',
      copyright: '(c) Eemeli Aro',
    },
    {
      name: 'Ajv JSON Schema Validator',
      pkg: 'ajv',
      license: 'MIT',
      purpose: 'JSON Schema validation supporting Draft-07 and Draft 2020-12.',
      copyright: '(c) 2015-2021 Evgeny Poberezkin',
    },
    {
      name: 'JSONPath Plus',
      pkg: 'jsonpath-plus',
      license: 'MIT',
      purpose:
        'Safe querying of JSON structures with script execution disabled.',
      copyright: '(c) 2011 Stefan Goessner, 2014-2021 Brett Zamir',
    },
    {
      name: 'Fast XML Parser',
      pkg: 'fast-xml-parser',
      license: 'MIT',
      purpose:
        'Secure XML parsing and generation with DTD entity resolution disabled.',
      copyright: '(c) 2017-2024 Amit Kumar Gupta',
    },
    {
      name: 'SQL Formatter',
      pkg: 'sql-formatter',
      license: 'MIT',
      purpose:
        'In-browser dialect-aware SQL formatting (Standard, PostgreSQL, MySQL).',
      copyright: '(c) 2015-present Fred Liang, Lukas Greblikas',
    },
    {
      name: 'Diff',
      pkg: 'diff',
      license: 'BSD-3-Clause',
      purpose: 'Text difference engine for visual line-by-line comparison.',
      copyright: '(c) 2009-2015 Kevin Decker',
    },
    {
      name: 'Marked',
      pkg: 'marked',
      license: 'MIT',
      purpose: 'GitHub Flavored Markdown compiler.',
      copyright: '(c) 2011-2024 Christopher Jeffrey and contributors',
    },
    {
      name: 'DOMPurify',
      pkg: 'dompurify',
      license: 'Apache-2.0 / MPL-2.0',
      purpose:
        'Ultra-tolerant DOM-only XSS sanitizer for HTML/Markdown previews.',
      copyright: '(c) 2014-2024 Cure53 and contributors',
    },
    {
      name: 'Terser',
      pkg: 'terser',
      license: 'BSD-2-Clause',
      purpose:
        'JavaScript AST parser and compressor for in-browser minification.',
      copyright: '(c) 2012-2019 Mihai Bazon and contributors',
    },
    {
      name: 'QRCode',
      pkg: 'qrcode',
      license: 'MIT',
      purpose: 'In-browser and Web Worker QR code generator.',
      copyright: '(c) 2012-2023 Ryan Day, Ferron Hanse',
    },
    {
      name: 'jsQR',
      pkg: 'jsqr',
      license: 'Apache-2.0',
      purpose: 'Pure JavaScript QR code reading and pixel symbol decoding.',
      copyright: '(c) 2017 Cosmotron Co., Ltd.',
    },
  ];

  return `
<article class="info-page static-page-container">
  <div class="info-page-container">
    ${header}

    <div class="info-page-content static-content-body">
      <section class="info-page-section">
        <h2>Runtime Dependencies</h2>
        <p>The following open-source libraries are bundled for runtime client-side execution:</p>
        <div class="info-license-grid">
          ${runtimeDeps
            .map(
              (d) => `
            <div class="info-license-card">
              <h4>${d.name}</h4>
              <span class="info-license-badge">${d.license}</span>
              <p class="info-license-desc">${d.purpose}</p>
              <p class="info-license-copyright">${d.copyright}</p>
            </div>
          `,
            )
            .join('')}
        </div>
      </section>

      <section class="info-page-section">
        <h2>Development & Build Tooling</h2>
        <ul>
          <li><strong>Vite:</strong> Frontend tooling and production bundler (MIT License).</li>
          <li><strong>Prettier:</strong> Code formatting engine (MIT License).</li>
          <li><strong>Playwright:</strong> End-to-end browser automation framework (Apache-2.0).</li>
        </ul>
      </section>
    </div>
  </div>
</article>
`;
}
