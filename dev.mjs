/**
 * DevForge Zero-Dependency Preview Server
 * Provides a minimal static file server for lightweight local preview.
 * NOTE: For full Phase 2 functionality with package resolution (papaparse, yaml, ajv,
 * jsonpath-plus, fast-xml-parser), use `npm run dev` (Vite).
 */

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';

const root = resolve('.');

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

http
  .createServer(async (req, res) => {
    try {
      const url = decodeURIComponent(
        new URL(req.url, 'http://localhost').pathname,
      );

      let relative;
      if (url === '/') {
        relative = 'index.html';
      } else if (url.startsWith('/brand/') || url === '/manifest.webmanifest') {
        relative = 'public' + url;
      } else {
        relative = url.slice(1);
      }

      const file = resolve(root, relative);

      if (
        !file.startsWith(root + sep) ||
        !['index.html', 'public', 'src'].includes(relative.split('/')[0])
      ) {
        throw new Error('Access denied');
      }

      let data = await readFile(file);

      if (relative === 'src/main.js') {
        data = String(data).replace("import './style.css';", '');
      }

      if (relative === 'index.html') {
        data = String(data).replace(
          '</head>',
          '<link rel="stylesheet" href="/src/style.css"></head>',
        );
      }

      res.writeHead(200, {
        'Content-Type': mime[extname(file)] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  })
  .listen(5173, '127.0.0.1', () => {
    console.log('DevForge preview: http://localhost:5173');
    console.log(
      'Notice: Use "npm run dev" (Vite) for full Phase 2 tool dependency resolution.',
    );
  });
