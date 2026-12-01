/**
 * URL Parser Tool
 * Parses and dissects URLs using the native Web URL API.
 * Extracts protocol, hostname, port, origin, pathname, search params, and hash.
 * Masks sensitive credentials (username and password) by default.
 * Operates purely locally without network traffic.
 */

export function parseUrl(urlStr, maskCredentials = true) {
  let trimmed = urlStr.trim();
  if (!trimmed) {
    throw new Error('Enter a valid URL to parse.');
  }

  // Prepend protocol if the user omitted it. A bare host:port matches the
  // generic scheme syntax, so it needs the same treatment as a bare host.
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const looksLikeHostWithPort = /^[a-zA-Z][a-zA-Z0-9.-]*:\d+(?:[/?#]|$)/.test(
    trimmed,
  );
  if (!hasScheme || looksLikeHostWithPort) {
    trimmed = 'https://' + trimmed;
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Malformed URL: '${urlStr}'. Could not parse.`);
  }

  const queryParams = {};
  for (const [key, value] of parsed.searchParams.entries()) {
    if (key in queryParams) {
      if (Array.isArray(queryParams[key])) {
        queryParams[key].push(value);
      } else {
        queryParams[key] = [queryParams[key], value];
      }
    } else {
      queryParams[key] = value;
    }
  }

  const username = parsed.username
    ? maskCredentials
      ? '••••••••'
      : parsed.username
    : '';

  const password = parsed.password
    ? maskCredentials
      ? '••••••••'
      : parsed.password
    : '';

  // The serialized href contains the original userinfo, so mask a separate
  // URL instance as well; the structured fields above are already masked.
  const displayUrl = new URL(trimmed);
  if (maskCredentials) {
    if (displayUrl.username) displayUrl.username = username;
    if (displayUrl.password) displayUrl.password = password;
  }

  return {
    href: displayUrl.href,
    protocol: parsed.protocol,
    origin: parsed.origin,
    hostname: parsed.hostname,
    port:
      parsed.port ||
      (parsed.protocol === 'https:'
        ? '443'
        : parsed.protocol === 'http:'
          ? '80'
          : ''),
    pathname: parsed.pathname,
    search: parsed.search,
    hash: parsed.hash,
    username,
    password,
    queryParams,
  };
}

export const urlParserTool = {
  id: 'url-parser',
  name: 'URL Parser',
  category: 'Networking',
  symbol: '🔗',
  desc: 'Dissect URLs into protocol, origin, hostname, pathname, search params, and masked auth credentials.',
  actions: ['Parse URL'],
  example:
    'https://developer:secretPass@api.devforge.local:8080/v1/tools?category=json&tag=formatting&tag=validator#section-title',
  options: [
    {
      id: 'maskAuth',
      label: 'Mask Credentials (Username/Password)',
      type: 'checkbox',
      default: true,
    },
  ],
  run: (input, action = 'Parse URL', options = {}) => {
    const mask = options.maskAuth !== false;
    const parsed = parseUrl(input, mask);
    return JSON.stringify(parsed, null, 2);
  },
};
