/**
 * Secure Random Number Generator Tool
 * Generates cryptographically unbiased random numbers between Min and Max.
 * Supports negative numbers, BigInt ranges, and optional unique numbers.
 */

export function secureRandomBigInt(minBig, maxBig) {
  if (minBig > maxBig) {
    throw new Error('Minimum value cannot be greater than Maximum value.');
  }

  const range = maxBig - minBig + 1n;
  if (range === 1n) return minBig;

  // Calculate bytes needed for range
  let temp = range;
  let byteCount = 0;
  while (temp > 0n) {
    byteCount++;
    temp >>= 8n;
  }

  const maxValForBytes = (1n << BigInt(byteCount * 8)) - 1n;
  const limit = maxValForBytes - (maxValForBytes % range);

  const buffer = new Uint8Array(byteCount);

  // Unbiased rejection sampling
  while (true) {
    crypto.getRandomValues(buffer);
    let candidate = 0n;
    for (let i = 0; i < byteCount; i++) {
      candidate = (candidate << 8n) | BigInt(buffer[i]);
    }

    if (candidate < limit) {
      return minBig + (candidate % range);
    }
  }
}

export const secureRandomTool = {
  id: 'secure-random',
  name: 'Secure Random Number Generator',
  category: 'Generators',
  symbol: '123',
  desc: 'Generate cryptographically unbiased random integers with arbitrary BigInt ranges.',
  actions: ['Generate Numbers'],
  example: JSON.stringify(
    {
      min: '1',
      max: '100',
      count: 10,
      unique: false,
    },
    null,
    2,
  ),
  options: [
    {
      id: 'unique',
      label: 'Unique Results',
      type: 'checkbox',
      default: false,
    },
  ],
  run: (input, action = 'Generate Numbers', options = {}) => {
    let minStr = options.min !== undefined ? String(options.min) : '1';
    let maxStr = options.max !== undefined ? String(options.max) : '100';
    let count = options.count !== undefined ? Number(options.count) : 5;
    let unique = Boolean(options.unique);

    if (input && input.trim()) {
      try {
        const parsed = JSON.parse(input);
        if (parsed && typeof parsed === 'object') {
          if (parsed.min !== undefined) minStr = String(parsed.min);
          if (parsed.max !== undefined) maxStr = String(parsed.max);
          if (parsed.count !== undefined) count = Number(parsed.count);
          if (parsed.unique !== undefined) unique = Boolean(parsed.unique);
        }
      } catch {
        // Plain text count input fallback
        const n = Number(input.trim());
        if (Number.isInteger(n)) count = n;
      }
    }

    let minBig;
    let maxBig;
    try {
      if (!minStr.trim() || !maxStr.trim()) throw new Error('Empty bound');
      minBig = BigInt(minStr);
      maxBig = BigInt(maxStr);
    } catch {
      throw new Error('Min and Max values must be valid integer strings.');
    }

    if (minBig > maxBig) {
      throw new Error('Min value cannot be greater than Max value.');
    }

    if (!Number.isInteger(count) || count < 1 || count > 1000) {
      throw new Error('Count must be an integer between 1 and 1000.');
    }

    const range = maxBig - minBig + 1n;
    if (unique && range < BigInt(count)) {
      throw new Error(
        `Impossible unique request: Requested ${count} unique numbers, but range [${minStr}, ${maxStr}] only contains ${range} possible numbers.`,
      );
    }

    const results = [];
    const seen = new Set();

    while (results.length < count) {
      const num = secureRandomBigInt(minBig, maxBig);
      const str = num.toString();
      if (unique) {
        if (!seen.has(str)) {
          seen.add(str);
          results.push(str);
        }
      } else {
        results.push(str);
      }
    }

    return results.join('\n');
  },
};
