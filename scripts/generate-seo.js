/**
 * DevForge Build-Time Static Page & SEO Asset Generator
 * Generates pre-rendered static HTML files for all 100 tools and public pages
 * (/, /about/, /privacy/, /terms/, /help/), complete with unique metadata,
 * Open Graph tags, JSON-LD structured data, sitemap.xml, and robots.txt.
 */

import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  readdirSync,
} from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { allToolsMetadata } from '../src/core/tool-metadata.js';
import {
  renderAboutPage,
  renderHelpPage,
  renderLicensesPage,
  renderPrivacyPage,
  renderTermsPage,
} from '../src/components/pages/info-pages.js';

const distDir = join(process.cwd(), 'dist');
if (!existsSync(distDir)) {
  console.error(
    '[SEO Generator] Error: dist directory does not exist. Run vite build first.',
  );
  process.exit(1);
}

// Production site URL from environment or fallback.
// Defaults to the canonical production origin so the standard `npm run build`
// (which does not set SITE_URL) still emits absolute canonical/og:url/og:image
// URLs. An explicit SITE_URL override is validated and normalized.
const DEFAULT_SITE_URL = 'https://devforge-tools.pages.dev';
const rawSiteUrl = (process.env.SITE_URL || DEFAULT_SITE_URL).trim();
let siteUrl;
try {
  const parsed = new URL(rawSiteUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`unsupported protocol "${parsed.protocol}"`);
  }
  if (!parsed.hostname) {
    throw new Error('missing host');
  }
  // Normalize: origin + pathname without trailing slashes (prevents duplicate
  // slashes when the generator appends route paths).
  siteUrl = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
} catch (error) {
  console.error(
    `[SEO Generator] Error: invalid SITE_URL "${rawSiteUrl}" (${error.message}).`,
  );
  process.exit(1);
}

// Read built index.html shell
const indexShell = readFileSync(join(distDir, 'index.html'), 'utf-8');

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function writeHtmlPage(
  routePath,
  title,
  desc,
  ogType = 'website',
  structuredData = null,
  initialContent = '',
) {
  const cleanPath = routePath.replace(/^\/+|\/+$/g, '');
  const targetDir = cleanPath ? join(distDir, cleanPath) : distDir;
  if (!existsSync(targetDir)) {
    mkdirSync(targetDir, { recursive: true });
  }

  const pageUrl = siteUrl
    ? `${siteUrl}/${cleanPath ? cleanPath + '/' : ''}`
    : '';
  const canonicalTag = pageUrl
    ? `<link rel="canonical" href="${pageUrl}" />`
    : '';

  let ogMeta = `
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(desc)}" />
    <meta property="og:type" content="${ogType}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(desc)}" />
  `;

  if (siteUrl) {
    ogMeta += `
      <meta property="og:url" content="${pageUrl}" />
      <meta property="og:image" content="${siteUrl}/brand/social-preview.png" />
      <meta name="twitter:image" content="${siteUrl}/brand/social-preview.png" />
    `;
  }

  let ldJsonTag = '';
  if (structuredData) {
    ldJsonTag = `<script type="application/ld+json">${JSON.stringify(structuredData)}</script>`;
  }

  // Inject metadata into shell
  let html = indexShell
    .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content=".*?"\s*\/?>/,
      `<meta name="description" content="${escapeHtml(desc)}" />\n    ${canonicalTag}\n    ${ogMeta}\n    ${ldJsonTag}`,
    );

  // If initial content provided, place inside #app for SEO crawlers before JS hydration
  if (initialContent) {
    html = html.replace(
      /<div id="app">[\s\S]*?<\/div>/,
      `<div id="app">${initialContent}</div>`,
    );
  }

  writeFileSync(join(targetDir, 'index.html'), html, 'utf-8');
}

console.log('[SEO Generator] Generating public informational pages...');

// 1. Homepage
writeHtmlPage(
  '/',
  'DevForge — 100 Free Precision Developer Tools',
  'DevForge offers 100 free, browser-based developer tools for JSON, Base64, formatting, encoding, cryptography, and more. No signup or installation required.',
  'website',
  {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'DevForge',
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'All',
    description:
      'Precision developer tools running 100% locally in your browser.',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  },
);

// 2. About Page
writeHtmlPage(
  '/about/',
  'About DevForge — Local Precision Developer Suite',
  'Learn about DevForge, our industrial design philosophy, privacy-first local architecture, and 100 client-side developer utilities.',
  'website',
  null,
  renderAboutPage(),
);

// 3. Privacy Policy Page
writeHtmlPage(
  '/privacy/',
  'Privacy Policy — DevForge',
  'DevForge privacy policy: client-side developer tool processing and Cloudflare Web Analytics disclosure.',
  'website',
  null,
  renderPrivacyPage(),
);

// 4. Terms of Use Page
writeHtmlPage(
  '/terms/',
  'Terms of Use — DevForge',
  'Terms of use and license notices for DevForge client-side developer utilities.',
  'website',
  null,
  renderTermsPage(),
);

// 5. Help & FAQ Page
writeHtmlPage(
  '/help/',
  'Help & FAQ — DevForge Documentation',
  'Frequently asked questions, shortcuts (Ctrl+K), offline mode usage, and documentation for DevForge developer tools.',
  'website',
  null,
  renderHelpPage(),
);

// 6. Third-Party Licenses Page
writeHtmlPage(
  '/licenses/',
  'Third-Party Software & Licenses — DevForge',
  'Open-source software licenses, copyright notices, and permissive attributions for DevForge dependencies.',
  'website',
  null,
  renderLicensesPage(),
);

// 7. Tools Directory
writeHtmlPage(
  '/tools/',
  'Developer Tool Directory (100 Tools) — DevForge',
  'Browse the complete catalog of 100 precision developer tools across JSON, YAML, Cryptography, Formatting, Networking, and CSS.',
  'website',
  null,
  '<main><h1>Developer Tool Directory (100 Tools)</h1><p>Browse all 100 browser-based developer tools in DevForge.</p></main>',
);

console.log('[SEO Generator] Generating static pages for all 100 tools...');

// Generate individual tool static pages
for (const tool of allToolsMetadata) {
  const toolTitle = `${tool.name} — DevForge`;
  const candidateDesc = `${tool.desc} Browser-based ${tool.category} developer tool.`;
  const toolDesc = candidateDesc.length <= 160 ? candidateDesc : tool.desc;

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: tool.name,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'All',
    description: tool.desc,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  const initialContent = `
    <header><h1>${escapeHtml(tool.name)}</h1></header>
    <main>
      <p><strong>Category:</strong> ${escapeHtml(tool.category)}</p>
      <p>${escapeHtml(tool.desc)}</p>
      <h2>Supported Operations</h2>
      <ul>${tool.actions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
      <h2>Sample Usage</h2>
      <pre><code>${escapeHtml(tool.example || '')}</code></pre>
      <p><em>Privacy Notice: All computation is executed locally in your browser via Web Workers and Web Crypto.</em></p>
      <nav><a href="/">Back to all 100 tools</a></nav>
    </main>
  `;

  // Write under /tools/<tool-id>/
  writeHtmlPage(
    `/tools/${tool.id}/`,
    toolTitle,
    toolDesc,
    'article',
    structuredData,
    initialContent,
  );
}

console.log('[SEO Generator] Generating sitemap.xml...');

// 7. Sitemap.xml
const publicRoutes = [
  '',
  'tools/',
  'about/',
  'help/',
  'privacy/',
  'terms/',
  'licenses/',
  ...allToolsMetadata.map((t) => `tools/${t.id}/`),
];

const baseUrl = siteUrl || 'https://devforge-tools.pages.dev';
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${publicRoutes
  .map(
    (r) => `  <url>
    <loc>${baseUrl}/${r}</loc>
    <changefreq>monthly</changefreq>
  </url>`,
  )
  .join('\n')}
</urlset>`;

writeFileSync(join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');

console.log('[SEO Generator] Generating robots.txt...');

// 8. Robots.txt
const robotsTxt = `# DevForge Production Robots Configuration
User-agent: *
Allow: /

Sitemap: ${baseUrl}/sitemap.xml
`;

writeFileSync(join(distDir, 'robots.txt'), robotsTxt, 'utf-8');

console.log('[SEO Generator] Generating llms.txt...');

// 9. llms.txt (https://llmstxt.org/)
const categoriesMap = new Map();
for (const tool of allToolsMetadata) {
  if (!categoriesMap.has(tool.category)) {
    categoriesMap.set(tool.category, []);
  }
  categoriesMap.get(tool.category).push(tool);
}

const toolSections = Array.from(categoriesMap.entries())
  .map(
    ([category, tools]) =>
      `### ${category}\n\n${tools
        .map((t) => `- [${t.name}](${baseUrl}/tools/${t.id}/): ${t.desc}`)
        .join('\n')}`,
  )
  .join('\n\n');

const llmsTxt = `# DevForge

> All-in-one developer tools — Engineer. Transform. Build.

DevForge is a free, client-side developer workstation providing 100 browser-based utilities for formatting, validation, conversion, cryptography, CSS, networking, and inspection. All developer tool processing executes locally in browser memory via JavaScript ES modules, Web Workers, and the Web Crypto API without transmitting tool inputs, source code, passwords, keys, or files to remote servers. Website-level aggregate traffic and performance metrics may be measured via cookieless Cloudflare Web Analytics.

## Documentation

- [Tool Directory (100 Tools)](${baseUrl}/tools/): Complete catalog of all 100 client-side developer tools.
- [About DevForge](${baseUrl}/about/): Architecture, local processing model, and visual identity.
- [Privacy Policy](${baseUrl}/privacy/): Client-side tool processing and Cloudflare Web Analytics disclosure.
- [Terms of Use](${baseUrl}/terms/): Usage guidelines and output verification notice.
- [Help & FAQ](${baseUrl}/help/): Keyboard shortcuts (Ctrl+K), offline PWA usage, and documentation.
- [Third-Party Licenses](${baseUrl}/licenses/): Open-source software licenses and attributions.

## Developer Tools (${allToolsMetadata.length})

${toolSections}
`;

writeFileSync(join(distDir, 'llms.txt'), llmsTxt, 'utf-8');

// --- Service worker build identity -----------------------------------------
// Derive a deterministic build id from the generated asset manifest so the
// service worker cache namespace changes whenever the built assets change,
// without relying on timestamps or the sw.js file itself (no circular hash).
function computeBuildId() {
  const assetsDir = join(distDir, 'assets');
  const names = existsSync(assetsDir)
    ? readdirSync(assetsDir)
        .filter((n) => n.endsWith('.js') || n.endsWith('.css'))
        .sort()
    : [];
  // Hash the deterministic relative path AND the actual content of every
  // cacheable asset. Content is included so two assets with identical
  // filename and byte length but different bytes still produce distinct ids.
  // The service worker (dist/sw.js) lives outside assets/ and is never hashed,
  // avoiding a circular dependency on the file being patched.
  const hash = createHash('sha256');
  for (const n of names) {
    hash.update(n);
    hash.update('\0');
    hash.update(readFileSync(join(assetsDir, n)));
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 12);
}

const buildId = computeBuildId();
const swPath = join(distDir, 'sw.js');
if (existsSync(swPath)) {
  const sw = readFileSync(swPath, 'utf-8');
  if (sw.includes('__BUILD_ID__')) {
    writeFileSync(swPath, sw.replace(/__BUILD_ID__/g, buildId), 'utf-8');
    console.log(`[SEO Generator] Service worker build id: ${buildId}`);
  } else {
    console.warn(
      '[SEO Generator] Warning: sw.js has no __BUILD_ID__ placeholder; cache identity may be static.',
    );
  }
}

console.log(
  `[SEO Generator] Complete: Successfully generated ${publicRoutes.length} pages, sitemap.xml, robots.txt, and llms.txt.`,
);
