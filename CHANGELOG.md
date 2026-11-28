# DevForge Changelog

All notable changes to the DevForge developer workstation are documented here.

## [1.0.4] - 2026-11-28

### Fixed

- Corrected the shared developer workspace layout across all 100 tools.
- Restored wide, homepage-style forging machine proportions.
- Improved input/output stream readability and stage label alignment.
- Preserved the existing homepage design and operation-specific animations.

### Changed

- Updated application version and service worker cache to `1.0.4`.

## [1.0.3] - 2026-11-28

### Fixed

- Corrected the documented theme storage key (`df-light`).
- Corrected service worker offline navigation fallback handling (`await caches.match(...)`).
- Corrected failed uncached resource response handling (`Response.error()`).
- Prevented incomplete service worker installation from activating when required precache resources fail.

### Changed

- Refined privacy-related wording (`Local-First Processing` and `local-first, browser-based processing`).
- Improved open-source license terminology (`open-source licenses` including `MPL-2.0`).
- Generated complete static informational pages (`/about/`, `/terms/`, `/help/`, `/licenses/`, `/privacy/`) using existing render functions.
- Updated application and service worker cache versions to `v1.0.3` (`devforge-cache-v1.0.3`).

### Verification

- Verified previous worker and cache preservation during a tested installation failure.
- Verified installation recovery after restoring the failed resource.
- Verified preservation of user preferences (`df-light`, `df-favorites`, `df-recent`) and unrelated caches.

## [1.0.2] - 2026-11-28

### Accessibility

- Improved text and placeholder contrast.
- Improved interactive touch targets.
- Improved keyboard focus and screen reader accessibility.
- Replaced problematic decorative text markup with appropriate visual elements.

### Performance

- Optimized forge piston and conveyor animations using compositor-friendly transforms.
- Reduced animation-related layout recalculation.
- Preserved reduced-motion support.
- Improved static asset caching.
- Enabled long-lived immutable caching for content-hashed assets.

### SEO and AI Discoverability

- Added build-generated `llms.txt`.
- Preserved 100 canonical developer tool links.
- Added meaningful static `<h1>` headings to previously affected pages.
- Improved homepage and tool meta descriptions.
- Resolved the two reported Bing homepage SEO/GEO issues in Live URL inspection.
- Preserved sitemap and canonical URL integrity.

### Routing

- Added a branded custom 404 page.
- Corrected missing-resource HTTP status handling on Cloudflare Pages.
- Preserved valid canonical routes.
- Verified missing resources use `Cache-Control: no-store`.

### Security

- Removed `'unsafe-inline'` from `script-src`.
- Restricted HTML preview iframe to an empty sandbox (`sandbox=""`).
- Added `frame-ancestors 'self'`.
- Added `form-action 'none'`.
- Added `Strict-Transport-Security: max-age=31536000`.
- Preserved existing browser security headers and Cloudflare Analytics compatibility.

### PWA Reliability

- Restricted service worker cache cleanup to obsolete DevForge-owned caches.
- Preserved unrelated origin caches.
- Preserved theme, favorites and recent tool preferences during tested upgrades.
- Updated the release cache version to `v1.0.2`.

### Development and Testing

- Strengthened sandbox security regression assertions.
- Added repository-level LF line-ending configuration for cross-platform consistency.
- Verified representative functionality in Chromium, Firefox and WebKit.

## [1.0.1] - 2026-11-28

### Added

- Cloudflare Web Analytics compatibility.
- Restricted CSP permissions for the analytics beacon and reporting endpoint.

### Changed

- Updated privacy policy and analytics disclosures.
- Updated homepage, sidebar and footer privacy messaging.
- Improved consistency between static and client-rendered privacy pages.
- Updated active application version to 1.0.1.
- Updated PWA cache version to `devforge-cache-v1.0.1`.

### Fixed

- Cloudflare analytics reporting requests blocked by Content Security Policy.
- Contradictory zero-tracking and zero-telemetry statements.

## [1.0.0] - 2026-11-26

### Added

- **100 Registered Developer Tools:** Complete suite across JSON, Formatters, Minifiers, Cryptography, Security, Text, CSS, Design, Accessibility, Networking, Conversion, CSV, YAML, Date & Time, Testing, and DevOps.
- **Fast Command Palette:** Instant keyboard-driven tool launcher (`Ctrl+K` / `Cmd+K`).
- **Signature Mechanical Forging Animation:** Precision SVG and CSS animated anvil and hammer reflecting actual browser-side processing states.
- **SEO & Static Page Generation:** Clean tool URLs (`/tools/<id>/`), pre-rendered static HTML files for all 100 tools, XML sitemap (`sitemap.xml`), and `robots.txt`.
- **Progressive Web App (PWA):** Service worker (`/sw.js`) and web app manifest for offline capabilities and desktop/mobile installation.
- **Public Information Pages:** Dedicated client-side pages for About, Privacy Policy, Terms of Use, and Help & FAQ.
- **Production Hosting Configurations:** Headers and redirect configurations for Vercel (`vercel.json`) and Cloudflare Pages (`_headers`, `_redirects`).
- **Continuous Integration:** GitHub Actions verification workflow (`.github/workflows/ci.yml`).

### Optimized

- Decoupled tool loader reducing initial main JS bundle to ~153 kB and worker to 8.46 kB.
- Zero external CDN or telemetry dependencies; 100% client-side execution.
