/**
 * HTTP Request Builder Tool
 * Configures HTTP method, headers, query parameters, auth, and request body,
 * exporting safely escaped cURL, Fetch (Browser/Node.js), and Python Requests snippets.
 * Local code generator with zero automatic transmission and masked credentials by default.
 */

/**
 * Escapes a string safely for POSIX shell single quotes: ' -> '\''
 */
export function escapeShell(str) {
  if (str === null || str === undefined) return "''";
  return `'${String(str).replace(/'/g, "'\\''")}'`;
}

/**
 * Encodes Basic credentials as UTF-8 before Base64 so non-ASCII names and
 * passwords do not throw in the browser worker.
 */
export function encodeBasicCredentials(username, password, maskAuth = true) {
  const decoded = `${username || ''}:${maskAuth ? '••••••••' : password || ''}`;
  const bytes = new TextEncoder().encode(decoded);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/**
 * Generates cURL command string from request configuration.
 */
export function buildCurlSnippet(config, maskAuth = true) {
  const method = (config.method || 'GET').toUpperCase();
  const url = config.url || 'https://api.devforge.local/v1/resource';

  const parts = [`curl -X ${method}`];

  // Headers
  const headers = { ...(config.headers || {}) };

  // Auth handling
  if (config.auth) {
    if (config.auth.type === 'bearer' && config.auth.token) {
      const val = maskAuth ? '••••••••' : config.auth.token;
      headers['Authorization'] = `Bearer ${val}`;
    } else if (
      config.auth.type === 'basic' &&
      (config.auth.username || config.auth.password)
    ) {
      headers['Authorization'] =
        `Basic ${encodeBasicCredentials(config.auth.username, config.auth.password, maskAuth)}`;
    } else if (
      config.auth.type === 'apiKey' &&
      config.auth.key &&
      config.auth.value
    ) {
      headers[config.auth.key] = maskAuth ? '••••••••' : config.auth.value;
    }
  }

  for (const [k, v] of Object.entries(headers)) {
    parts.push(`-H ${escapeShell(`${k}: ${v}`)}`);
  }

  // Body
  if (config.body && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const bodyStr =
      typeof config.body === 'object'
        ? JSON.stringify(config.body)
        : String(config.body);
    parts.push(`-d ${escapeShell(bodyStr)}`);
  }

  parts.push(escapeShell(url));
  return parts.join(' \\\n  ');
}

/**
 * Generates JavaScript Fetch snippet.
 */
export function buildFetchSnippet(config, maskAuth = true) {
  const method = (config.method || 'GET').toUpperCase();
  const url = config.url || 'https://api.devforge.local/v1/resource';

  const headers = { ...(config.headers || {}) };
  if (config.auth) {
    if (config.auth.type === 'bearer' && config.auth.token) {
      headers['Authorization'] =
        `Bearer ${maskAuth ? '••••••••' : config.auth.token}`;
    } else if (config.auth.type === 'basic') {
      headers['Authorization'] =
        `Basic ${encodeBasicCredentials(config.auth.username, config.auth.password, maskAuth)}`;
    } else if (config.auth.type === 'apiKey' && config.auth.key) {
      headers[config.auth.key] = maskAuth ? '••••••••' : config.auth.value;
    }
  }

  const opts = { method, headers };
  if (config.body && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    opts.body =
      typeof config.body === 'object'
        ? JSON.stringify(config.body)
        : String(config.body);
  }

  return `const response = await fetch(${JSON.stringify(url)}, ${JSON.stringify(opts, null, 2)});\nconst data = await response.json();\nconsole.log(data);`;
}

/**
 * Generates Python Requests snippet.
 */
export function buildPythonSnippet(config, maskAuth = true) {
  const method = (config.method || 'GET').toLowerCase();
  const url = config.url || 'https://api.devforge.local/v1/resource';

  const headers = { ...(config.headers || {}) };
  if (config.auth) {
    if (config.auth.type === 'bearer' && config.auth.token) {
      headers['Authorization'] =
        `Bearer ${maskAuth ? '••••••••' : config.auth.token}`;
    } else if (
      config.auth.type === 'basic' &&
      (config.auth.username || config.auth.password)
    ) {
      headers['Authorization'] =
        `Basic ${encodeBasicCredentials(config.auth.username, config.auth.password, maskAuth)}`;
    } else if (config.auth.type === 'apiKey' && config.auth.key) {
      headers[config.auth.key] = maskAuth ? '••••••••' : config.auth.value;
    }
  }

  let code = `import requests\n\nurl = ${JSON.stringify(url)}\nheaders = ${JSON.stringify(headers, null, 4)}\n`;

  if (config.body && ['post', 'put', 'patch', 'delete'].includes(method)) {
    if (typeof config.body === 'object') {
      code += `json_data = ${JSON.stringify(config.body, null, 4)}\n`;
      code += `response = requests.${method}(url, headers=headers, json=json_data)\n`;
    } else {
      code += `data = ${JSON.stringify(config.body)}\n`;
      code += `response = requests.${method}(url, headers=headers, data=data)\n`;
    }
  } else {
    code += `response = requests.${method}(url, headers=headers)\n`;
  }

  code += `print(response.status_code)\nprint(response.json())`;
  return code;
}

export const httpRequestTool = {
  id: 'http-request-builder',
  name: 'HTTP Request Builder',
  category: 'Networking',
  symbol: '🌐📡',
  desc: 'Build HTTP requests with method, parameters, headers, body, auth masking, and code export for cURL, Fetch, and Python.',
  actions: ['Generate Code'],
  example: JSON.stringify(
    {
      url: 'https://api.devforge.local/v1/items',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      auth: {
        type: 'bearer',
        token: 'devforge_jwt_token_sample_12345',
      },
      body: {
        name: 'DevForge Microservice',
        environment: 'production',
        replicas: 3,
      },
    },
    null,
    2,
  ),
  options: [
    {
      id: 'target',
      label: 'Export Format',
      type: 'select',
      choices: [
        'cURL Command',
        'JavaScript Fetch',
        'Python Requests',
        'All Snippets',
      ],
      default: 'cURL Command',
    },
    {
      id: 'maskAuth',
      label: 'Mask Authentication Secrets',
      type: 'checkbox',
      default: true,
    },
  ],
  run: (input, action = 'Generate Code', options = {}) => {
    let config = {
      url: 'https://api.devforge.local/v1/items',
      method: 'GET',
      headers: { Accept: 'application/json' },
    };

    if (input && input.trim()) {
      try {
        config = JSON.parse(input);
      } catch {
        throw new Error('Input must be a valid JSON request configuration.');
      }
    }

    const mask = options.maskAuth !== false;
    const target = options.target || 'cURL Command';

    if (target === 'cURL Command') return buildCurlSnippet(config, mask);
    if (target === 'JavaScript Fetch') return buildFetchSnippet(config, mask);
    if (target === 'Python Requests') return buildPythonSnippet(config, mask);

    return `# cURL\n${buildCurlSnippet(config, mask)}\n\n// JavaScript Fetch\n${buildFetchSnippet(config, mask)}\n\n# Python Requests\n${buildPythonSnippet(config, mask)}`;
  },
};
