/**
 * User Agent Parser Tool
 * Extracts browser family, major/minor version, rendering engine, OS, device category,
 * and mobile/desktop flags from User-Agent strings with client-side detection.
 */

/**
 * Parses user agent string using browser heuristics.
 * @param {string} ua
 * @returns {Object}
 */
export function parseUserAgentString(ua) {
  if (!ua || typeof ua !== 'string' || !ua.trim()) {
    throw new Error('User-Agent string cannot be empty.');
  }

  const s = ua.trim();

  // Browser detection
  let browser = 'Unknown';
  let version = 'Unknown';

  if (/Edg(?:e)?\/([\d.]+)/i.test(s)) {
    browser = 'Microsoft Edge';
    version = s.match(/Edg(?:e)?\/([\d.]+)/i)[1];
  } else if (/Chrome\/([\d.]+)/i.test(s) && !/Chromium/i.test(s)) {
    browser = 'Google Chrome';
    version = s.match(/Chrome\/([\d.]+)/i)[1];
  } else if (/Firefox\/([\d.]+)/i.test(s)) {
    browser = 'Mozilla Firefox';
    version = s.match(/Firefox\/([\d.]+)/i)[1];
  } else if (/Version\/([\d.]+).*Safari/i.test(s)) {
    browser = 'Apple Safari';
    version = s.match(/Version\/([\d.]+)/i)[1];
  }

  // Engine
  let engine = 'Unknown';
  if (/AppleWebKit\/([\d.]+)/i.test(s)) engine = 'Blink / WebKit';
  else if (/Gecko\/([\d.]+)/i.test(s)) engine = 'Gecko';

  // OS
  let os = 'Unknown OS';
  if (/Windows NT 10.0/i.test(s)) os = 'Windows 10 / 11';
  else if (/Windows/i.test(s)) os = 'Windows';
  else if (/iPhone|iPad|iPod/i.test(s)) os = 'iOS';
  else if (/Android/i.test(s)) os = 'Android';
  else if (/Macintosh|Mac OS X/i.test(s)) os = 'macOS';
  else if (/Linux/i.test(s)) os = 'Linux';

  // Device Category
  // iPad user agents also contain "Mac OS X" and "Mobile", so tablets must be
  // classified before those broader macOS/mobile markers.
  const isTablet = /iPad|Tablet/i.test(s);
  const isMobile = !isTablet && /Mobile|Android|iPhone|iPod/i.test(s);
  const deviceType = isTablet
    ? 'Tablet'
    : isMobile
      ? 'Mobile Phone'
      : 'Desktop';

  return {
    raw: s,
    browser: { name: browser, version },
    engine,
    operatingSystem: os,
    device: {
      category: deviceType,
      isMobile: isMobile || isTablet,
    },
    disclaimer:
      'User-Agent strings can be modified, reduced (User-Agent Reduction), or spoofed by clients and extensions. Identification represents standard heuristic matching.',
  };
}

export const userAgentParserTool = {
  id: 'user-agent-parser',
  name: 'User Agent Parser',
  category: 'Networking',
  symbol: '🌐💻',
  desc: 'Extract browser family, version, operating system, and device category from User-Agent strings.',
  actions: ['Parse User-Agent'],
  example:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36 Edg/133.0.0.0',
  options: [],
  run: (input, action = 'Parse User-Agent', options = {}) => {
    let ua = input;
    if (!ua || !ua.trim()) {
      if (typeof navigator !== 'undefined' && navigator.userAgent) {
        ua = navigator.userAgent;
      } else {
        ua =
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';
      }
    }
    const parsed = parseUserAgentString(ua);
    return JSON.stringify(parsed, null, 2);
  },
};
