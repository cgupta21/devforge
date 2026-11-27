# DevForge Changelog

All notable changes to the DevForge developer workstation are documented here.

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
