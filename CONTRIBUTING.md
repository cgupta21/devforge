# Contributing to DevForge

Thank you for your interest in contributing to DevForge! DevForge is an industrial-grade, client-side developer workstation with 100 precision tools.

## Core Architectural Principles

1. **100% Client-Side Execution:** No user code, input data, passwords, or cryptographic keys may ever be transmitted to external servers.
2. **Client-Side Privacy:** Developer tool code must not introduce tracking cookies, remote payload reporting, or tool-level telemetry.
3. **Decoupled Performance:** New modules must be lazy-loaded on-demand through `src/core/tool-loader.js` and described via `src/core/tool-metadata.js`. Do not add heavy dependencies to the initial bundle.
4. **Clean Code Style:** All code must conform to Prettier rules (80-character line width, 2-space indentation, single quotes, trailing commas).

## Development Setup

```bash
# Clone the repository
git clone <repo-url>
cd DevForge

# Install dependencies
npm ci

# Start local development server
npm run dev

# Run unit tests
npm test

# Format code
npm run format
npm run format:check

# Run production build & SEO generator
npm run build

# Run browser smoke tests
node test-browser-smoke.mjs
```

## Pull Request Guidelines

- Ensure `npm test`, `npm run format:check`, and `npm run build` pass with zero errors.
- Never persist sensitive data in `localStorage` or URL query parameters.
