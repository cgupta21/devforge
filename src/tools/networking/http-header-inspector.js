/**
 * HTTP Header Inspector Tool
 * Parses raw HTTP request/response headers, explaining Content-Type, Cache-Control,
 * CORS, Security (HSTS, CSP, XFO), Cookie headers, preserving duplicates without combining Set-Cookie,
 * and masking sensitive authorization and cookie tokens.
 */

/**
 * Parses raw HTTP header block into structured records.
 * @param {string} rawHeaders
 * @param {boolean} maskSensitive
 * @returns {Object}
 */
export function parseHttpHeaders(rawHeaders, maskSensitive = true) {
  if (!rawHeaders || typeof rawHeaders !== 'string' || !rawHeaders.trim()) {
    throw new Error('HTTP headers input cannot be empty.');
  }

  const lines = rawHeaders.split(/\r?\n/);
  const parsedHeaders = [];
  const explanations = {};

  for (const line of lines) {
    if (!line.trim() || line.startsWith('#')) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;

    const name = line.slice(0, colonIdx).trim();
    let value = line.slice(colonIdx + 1).trim();

    const lowerName = name.toLowerCase();

    // Sensitive masking
    if (maskSensitive) {
      if (
        lowerName === 'authorization' ||
        lowerName === 'proxy-authorization'
      ) {
        const parts = value.split(' ');
        value = parts.length > 1 ? `${parts[0]} ••••••••` : '••••••••';
      } else if (lowerName === 'cookie') {
        // A Cookie header contains name=value pairs only; mask every value.
        value = value.replace(/=([^;]+)/g, '=••••••••');
      } else if (lowerName === 'set-cookie') {
        // A Set-Cookie header has one pair followed by attributes such as
        // Path=/ and SameSite=Strict, which are not secrets.
        const [pair, ...attributes] = value.split(';');
        value = [
          pair.replace(/=([^;]+)/g, '=••••••••'),
          ...attributes.map((attribute) => attribute.trim()),
        ].join('; ');
      }
    }

    parsedHeaders.push({ name, value });

    // Explanations for standard headers
    if (lowerName === 'content-security-policy') {
      explanations[name] =
        'Restricts domains from which assets (scripts, images, styles) can be loaded.';
    } else if (lowerName === 'strict-transport-security') {
      explanations[name] =
        'Enforces encrypted HTTPS connections and resists SSL stripping attacks.';
    } else if (lowerName === 'cache-control') {
      explanations[name] =
        'Directives for caching mechanisms in requests and responses.';
    } else if (lowerName === 'access-control-allow-origin') {
      explanations[name] =
        'CORS header declaring which origins can access the resource.';
    } else if (lowerName === 'x-frame-options') {
      explanations[name] =
        'Clickjacking protection indicating if browser can render page in a frame.';
    } else if (lowerName === 'set-cookie') {
      explanations[name] =
        'Transmits cookie from server to user agent. Kept separate per RFC 6265.';
    }
  }

  return {
    count: parsedHeaders.length,
    headers: parsedHeaders,
    explanations,
    notice:
      'Sensitive credential values masked by default. Header inspection does not replace a complete security audit.',
  };
}

export const httpHeaderInspectorTool = {
  id: 'http-header-inspector',
  name: 'HTTP Header Inspector',
  category: 'Networking',
  symbol: '🔍📑',
  desc: 'Parse and analyze raw HTTP request and response headers with security explanations and sensitive value masking.',
  actions: ['Inspect Headers'],
  example: `Content-Type: application/json; charset=utf-8\nCache-Control: public, max-age=3600, must-revalidate\nStrict-Transport-Security: max-age=31536000; includeSubDomains\nContent-Security-Policy: default-src 'self'\nAuthorization: Bearer my_secret_token_abc123\nSet-Cookie: session_id=xyz890; Secure; HttpOnly; SameSite=Strict`,
  options: [
    {
      id: 'maskSecrets',
      label: 'Mask Secrets',
      type: 'checkbox',
      default: true,
    },
  ],
  run: (input, action = 'Inspect Headers', options = {}) => {
    const mask = options.maskSecrets !== false;
    const res = parseHttpHeaders(input, mask);
    return JSON.stringify(res, null, 2);
  },
};
