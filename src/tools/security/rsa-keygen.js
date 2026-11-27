/**
 * RSA Keypair Generator Tool
 * Generates cryptographically secure RSA-PSS keypairs (2048, 3072, 4096-bit)
 * and exports them as PEM-encoded SPKI public keys and PKCS#8 private keys.
 */

import { getSubtleCrypto, derToPem } from '../../core/crypto-utils.js';

export const rsaKeygenTool = {
  id: 'rsa-keygen',
  name: 'RSA Keypair Generator',
  category: 'Security',
  symbol: '🔑',
  desc: 'Generate secure RSA-PSS keypairs (2048, 3072, 4096 bits) with SPKI & PKCS#8 PEM export.',
  actions: ['Generate RSA Keypair'],
  example: '',
  options: [
    {
      id: 'modulusLength',
      label: 'Key Size (Bits)',
      type: 'select',
      choices: ['2048', '3072', '4096'],
      default: '2048',
    },
  ],
  run: async (_input, _action = 'Generate RSA Keypair', options = {}) => {
    const modLength = Number(options.modulusLength || 2048);
    if (![2048, 3072, 4096].includes(modLength)) {
      throw new Error(
        'Invalid modulus length. Supported key sizes: 2048, 3072, or 4096 bits.',
      );
    }

    const subtle = getSubtleCrypto();
    const keyPair = await subtle.generateKey(
      {
        name: 'RSA-PSS',
        modulusLength: modLength,
        publicExponent: new Uint8Array([1, 0, 1]), // 65537
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify'],
    );

    const spkiBuffer = await subtle.exportKey('spki', keyPair.publicKey);
    const pkcs8Buffer = await subtle.exportKey('pkcs8', keyPair.privateKey);

    const pubPem = derToPem(new Uint8Array(spkiBuffer), 'PUBLIC KEY');
    const privPem = derToPem(new Uint8Array(pkcs8Buffer), 'PRIVATE KEY');

    return (
      `${pubPem}\n` +
      `${privPem}\n` +
      `# ==========================================================================\n` +
      `# DEVFORGE RSA SECURITY NOTICE\n` +
      `# - Key Algorithm: RSA-PSS (${modLength} bits, publicExponent: 65537)\n` +
      `# - Public Key (SPKI): Distribute freely for signature verification.\n` +
      `# - Private Key (PKCS#8): Keep strictly confidential. Never share or transmit.\n` +
      `# ==========================================================================`
    );
  },
};
