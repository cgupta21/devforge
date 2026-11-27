/**
 * Password Strength Analyzer Tool
 * Analyzes password length, entropy, character variety, and common patterns locally.
 * Never transmits passwords externally.
 */

export function analyzePasswordStrength(password) {
  if (!password) {
    return {
      score: 0,
      label: 'Empty',
      entropyBits: 0,
      suggestions: ['Enter a password to evaluate.'],
    };
  }

  const length = password.length;
  let poolSize = 0;

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);

  if (hasLower) poolSize += 26;
  if (hasUpper) poolSize += 26;
  if (hasNumber) poolSize += 10;
  if (hasSymbol) poolSize += 32;

  // Approximate Shannon entropy bits
  const entropyBits = Math.round(length * Math.log2(Math.max(2, poolSize)));

  const suggestions = [];
  const patternsFound = [];

  if (length < 12) {
    suggestions.push('Increase length to at least 14-16 characters.');
  }
  if (!hasUpper) suggestions.push('Include uppercase letters.');
  if (!hasLower) suggestions.push('Include lowercase letters.');
  if (!hasNumber) suggestions.push('Include digits.');
  if (!hasSymbol) suggestions.push('Include special symbols.');

  // Check common patterns
  if (/(.)\1{2,}/.test(password)) {
    patternsFound.push('Repeated characters detected (e.g. "aaa")');
  }
  if (/1234|2345|3456|4567|5678|6789|abcd|bcde|cdef/i.test(password)) {
    patternsFound.push('Sequential characters detected (e.g. "1234", "abcd")');
  }
  if (/password|admin|qwerty|welcome|letmein|devforge/i.test(password)) {
    patternsFound.push('Dictionary word or popular pattern detected');
  }

  // Score determination (0 - 4)
  let score = 0;
  if (length >= 8) score++;
  if (length >= 14 && poolSize >= 62) score++;
  if (entropyBits >= 60) score++;
  if (entropyBits >= 80 && patternsFound.length === 0) score++;

  if (patternsFound.length > 0 && score > 2) {
    score = 2; // Penalize common patterns
  }

  const labels = ['Very Weak', 'Weak', 'Fair', 'Strong', 'Very Strong'];

  return {
    disclaimer:
      'Heuristic score and entropy estimate for informational guidance only. Shannon entropy assumes uniform random distribution and does not reflect actual attacker dictionary or mask attacks. A high rating does not guarantee account safety.',
    score,
    label: labels[score],
    length,
    entropyBits,
    poolSize,
    characterSets: {
      lowercase: hasLower,
      uppercase: hasUpper,
      numbers: hasNumber,
      symbols: hasSymbol,
    },
    patternsDetected: patternsFound,
    warnings: patternsFound,
    suggestions:
      suggestions.length > 0
        ? suggestions
        : ['Password has strong entropy and diversity.'],
  };
}

export const passwordStrengthTool = {
  id: 'password-strength',
  name: 'Password Strength Analyzer',
  category: 'Security',
  symbol: '★#',
  desc: 'Evaluate password entropy, length, character variety, and patterns entirely locally.',
  actions: ['Analyze Strength'],
  example: 'C0rr3ct-H0rs3-B@tt3ry-St@pl3!',
  run: (input) => {
    if (!input || !input.trim()) {
      throw new Error('Password input is required.');
    }
    const analysis = analyzePasswordStrength(input);
    return JSON.stringify(analysis, null, 2);
  },
};
