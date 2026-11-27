/**
 * DevForge Validation and Security Utilities
 * Includes resource limit enforcement, CSV formula injection protection,
 * and JSON integer precision verification.
 */

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB limit
export const MAX_INPUT_CHARS = 2 * 1024 * 1024; // 2 million chars

export function checkInputLimits(input, limit = MAX_INPUT_CHARS) {
  if (typeof input !== 'string') return;
  if (input.length > limit) {
    throw new Error(
      `Input size (${(input.length / 1024 / 1024).toFixed(1)} MB) exceeds safety limit of ${(limit / 1024 / 1024).toFixed(1)} MB.`,
    );
  }
}

/**
 * Checks for integers exceeding Number.MAX_SAFE_INTEGER or below MIN_SAFE_INTEGER
 * to alert users about potential precision loss under IEEE 754 64-bit numbers.
 */
export function checkJsonLargeIntegers(jsonString) {
  if (typeof jsonString !== 'string') return null;

  // Match unquoted integer literals in JSON structures
  const matches = jsonString.match(/(?<=[:,\s\[{]|^)-?\d{16,}(?=[,\s\]}]|$)/g);
  if (!matches) return null;

  const maxSafe = BigInt(Number.MAX_SAFE_INTEGER);
  const minSafe = BigInt(Number.MIN_SAFE_INTEGER);

  const unsafeIntegers = [];
  for (const raw of matches) {
    try {
      const b = BigInt(raw.trim());
      if (b > maxSafe || b < minSafe) {
        unsafeIntegers.push(raw.trim());
      }
    } catch {
      // Ignore
    }
  }

  if (unsafeIntegers.length > 0) {
    const unique = Array.from(new Set(unsafeIntegers));
    return {
      hasUnsafe: true,
      unsafeIntegers: unique,
      warning:
        `Warning: Input contains integer(s) (${unique.slice(0, 3).join(', ')}${unique.length > 3 ? '...' : ''}) exceeding Number.MAX_SAFE_INTEGER (${Number.MAX_SAFE_INTEGER}). ` +
        `Standard JavaScript JSON engines store numbers as IEEE 754 64-bit floats and will lose precision. Represent large integers as strings to preserve precision.`,
    };
  }

  return null;
}

/**
 * Sanitizes CSV cell values to prevent formula injection in spreadsheet software.
 * If a cell starts with =, +, -, @, tab, or carriage return, prepends an apostrophe.
 */
export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Safe HTML escaping for user content rendering.
 */
export function escapeHtml(str) {
  if (typeof str !== 'string') return String(str ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
