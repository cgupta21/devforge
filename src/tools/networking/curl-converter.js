/**
 * cURL Converter Tool
 * Parses cURL commands safely and converts them into JavaScript Fetch,
 * Python Requests, Node.js Fetch, or structured JSON. Never executes shell commands.
 */

/**
 * Encodes Basic auth text as UTF-8 before Base64 so non-ASCII credentials do
 * not throw in the browser worker.
 * @param {string} value
 * @returns {string}
 */
export function encodeBasicAuth(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/**
 * Safely tokenizes a command line respecting single and double quotes and escaped spaces.
 * @param {string} cmd
 * @returns {string[]}
 */
export function tokenizeCurl(cmd) {
  const tokens = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let escapeNext = false;

  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];

    if (escapeNext) {
      current += ch;
      escapeNext = false;
      continue;
    }

    if (ch === '\\' && !inSingle) {
      escapeNext = true;
      continue;
    }

    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }

    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }

    if (/\s/.test(ch) && !inSingle && !inDouble) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }

    current += ch;
  }

  if (current.length > 0) tokens.push(current);
  return tokens;
}

/**
 * Parses tokenized cURL arguments into a structured request descriptor.
 * @param {string} curlCmd
 * @returns {Object}
 */
export function parseCurl(curlCmd) {
  if (!curlCmd || typeof curlCmd !== 'string' || !curlCmd.trim()) {
    throw new Error('cURL command cannot be empty.');
  }

  const cleanCmd = curlCmd.replace(/\\\r?\n/g, ' ').trim();
  const tokens = tokenizeCurl(cleanCmd);

  if (tokens.length === 0 || tokens[0].toLowerCase() !== 'curl') {
    throw new Error('Command must begin with "curl".');
  }

  const parsed = {
    method: 'GET',
    url: '',
    headers: {},
    body: null,
    unsupportedFlags: [],
  };

  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];

    if (t === '-X' || t === '--request') {
      parsed.method = (tokens[++i] || 'GET').toUpperCase();
    } else if (t === '-H' || t === '--header') {
      const headerStr = tokens[++i] || '';
      const colonIdx = headerStr.indexOf(':');
      if (colonIdx > 0) {
        const k = headerStr.slice(0, colonIdx).trim();
        const v = headerStr.slice(colonIdx + 1).trim();
        parsed.headers[k] = v;
      }
    } else if (t === '-d' || t === '--data' || t === '--data-raw') {
      parsed.body = tokens[++i] || '';
      if (parsed.method === 'GET') parsed.method = 'POST';
    } else if (t === '-u' || t === '--user') {
      const auth = tokens[++i] || '';
      parsed.headers['Authorization'] = `Basic ${encodeBasicAuth(auth)}`;
    } else if (t.startsWith('-')) {
      parsed.unsupportedFlags.push(t);
    } else if (
      !parsed.url &&
      (t.startsWith('http://') || t.startsWith('https://') || t.includes('/'))
    ) {
      parsed.url = t;
    }
  }

  if (!parsed.url) {
    throw new Error('Could not identify a valid URL in the cURL command.');
  }

  return parsed;
}

export const curlConverterTool = {
  id: 'curl-converter',
  name: 'cURL Converter',
  category: 'Networking',
  symbol: '📟🔄',
  desc: 'Safely parse cURL command strings and convert them into JavaScript Fetch, Python Requests, or structured JSON.',
  actions: ['Convert cURL'],
  example: `curl -X POST 'https://api.devforge.local/v1/auth/login' \\\n  -H 'Content-Type: application/json' \\\n  -H 'Accept: application/json' \\\n  -d '{"user":"admin","pass":"secret"}'`,
  options: [
    {
      id: 'targetLanguage',
      label: 'Target Code Format',
      type: 'select',
      choices: ['JavaScript Fetch', 'Python Requests', 'Structured JSON'],
      default: 'JavaScript Fetch',
    },
  ],
  run: (input, action = 'Convert cURL', options = {}) => {
    const parsed = parseCurl(input);
    const target = options.targetLanguage || 'JavaScript Fetch';

    if (target === 'Structured JSON') {
      return JSON.stringify(parsed, null, 2);
    }

    if (target === 'Python Requests') {
      let py = `import requests\n\nurl = ${JSON.stringify(parsed.url)}\nheaders = ${JSON.stringify(parsed.headers, null, 4)}\n`;
      if (parsed.body) {
        try {
          const bodyObj = JSON.parse(parsed.body);
          py += `json_data = ${JSON.stringify(bodyObj, null, 4)}\n`;
          py += `response = requests.${parsed.method.toLowerCase()}(url, headers=headers, json=json_data)\n`;
        } catch {
          py += `data = ${JSON.stringify(parsed.body)}\n`;
          py += `response = requests.${parsed.method.toLowerCase()}(url, headers=headers, data=data)\n`;
        }
      } else {
        py += `response = requests.${parsed.method.toLowerCase()}(url, headers=headers)\n`;
      }
      py += `print(response.status_code)\nprint(response.text)`;
      return py;
    }

    // Default: JavaScript Fetch
    const fetchOpts = {
      method: parsed.method,
      headers: parsed.headers,
    };
    if (parsed.body) {
      fetchOpts.body = parsed.body;
    }

    return `const response = await fetch(${JSON.stringify(parsed.url)}, ${JSON.stringify(fetchOpts, null, 2)});\nconst data = await response.text();\nconsole.log(data);`;
  },
};
