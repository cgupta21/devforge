/**
 * .env File Editor Tool
 * Parses, validates, sorts, and masks dotenv configurations.
 * Converts between .env and JSON format and generates sanitized .env.example templates.
 */

/**
 * Parses raw .env string into structured key-value pairs with comments preserved.
 */
export function parseDotenv(content) {
  if (!content || typeof content !== 'string') return [];

  const lines = content.split(/\r?\n/);
  const entries = [];
  const seenKeys = new Set();
  const duplicates = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      entries.push({ type: 'comment', raw: line });
      continue;
    }

    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) {
      entries.push({ type: 'invalid', raw: line });
      continue;
    }

    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();

    // Strip wrapping quotes
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }

    if (seenKeys.has(key)) duplicates.push(key);
    seenKeys.add(key);

    entries.push({ type: 'var', key, value: val });
  }

  return { entries, duplicates };
}

/**
 * Masks likely secret keys (PASS, KEY, SECRET, TOKEN, AUTH).
 */
export function maskEnvSecrets(entries) {
  return entries
    .map((e) => {
      if (e.type !== 'var') return e.raw;
      const isSecret = /pass|secret|key|token|auth|cred/i.test(e.key);
      const displayVal = isSecret ? '••••••••' : e.value;
      return `${e.key}=${displayVal}`;
    })
    .join('\n');
}

export const envEditorTool = {
  id: 'env-editor',
  name: '.env File Editor',
  category: 'DevOps',
  symbol: '⚙📑',
  desc: 'Parse, validate, and format .env files, detect duplicate keys, and export masked .env.example templates.',
  actions: ['Format & Validate'],
  example: `PORT=3000\nNODE_ENV=production\nDATABASE_URL=postgres://user:secretpass@localhost:5432/app\nAPI_KEY=devforge_sec_998877\nPORT=8080`,
  options: [
    {
      id: 'actionType',
      label: 'Operation',
      type: 'select',
      choices: [
        'Format & Detect Duplicates',
        'Generate .env.example',
        'Convert to JSON',
      ],
      default: 'Format & Detect Duplicates',
    },
  ],
  run: (input, action = 'Format & Validate', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('.env file input cannot be empty.');
    }

    const { entries, duplicates } = parseDotenv(input);
    const op = options.actionType || 'Format & Detect Duplicates';

    if (op === 'Convert to JSON') {
      const obj = {};
      for (const e of entries) {
        if (e.type === 'var') obj[e.key] = e.value;
      }
      return JSON.stringify(obj, null, 2);
    }

    if (op === 'Generate .env.example') {
      const exampleLines = entries.map((e) => {
        if (e.type !== 'var') return e.raw;
        return `${e.key}=your_${e.key.toLowerCase()}_here`;
      });
      return exampleLines.join('\n');
    }

    // Default: Format & Detect Duplicates
    let notice =
      duplicates.length > 0
        ? `# [DevForge Notice: Duplicate keys detected: ${duplicates.join(', ')}]\n\n`
        : '';

    return (
      notice +
      entries
        .map((e) => (e.type === 'var' ? `${e.key}=${e.value}` : e.raw))
        .join('\n')
    );
  },
};
