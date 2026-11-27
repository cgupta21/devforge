/**
 * JWT Signature Verifier Tool
 * Verifies JWT cryptographic signatures locally using Web Crypto.
 * Supports HS256, HS384, HS512 (HMAC symmetric secret) and RS256, RS384, RS512 (RSA-PSS).
 * Explicitly rejects alg: 'none', prevents algorithm confusion, and never downloads remote keys.
 */

import {
  verifyHmac,
  parseKeyBytes,
  importRsaPublicKey,
  getSubtleCrypto,
} from '../../core/crypto-utils.js';
import { stringToUtf8Bytes } from '../../core/encoding-utils.js';
import { base64UrlToBase64 } from '../encoding/base64url.js';
import { decodeJwtSegment } from './jwt-decoder.js';

export const jwtVerifierTool = {
  id: 'jwt-verifier',
  name: 'JWT Signature Verifier',
  category: 'Security',
  symbol: '✓JWT',
  desc: 'Verify JWT cryptographic signatures locally (HS256-512, RS256-512) and validate claims.',
  actions: ['Verify Token'],
  example: JSON.stringify(
    {
      token:
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkRldkZvcmdlIFVzZXIiLCJhZG1pbiI6dHJ1ZX0.vB4_U8UqG93_x6eS5Yf9j1r5V9vT4zK1y3d8X7W6b2Q',
      secretKey: 'devforge_jwt_secret',
      keyFormat: 'utf8',
      expectedIssuer: '',
      expectedAudience: '',
    },
    null,
    2,
  ),
  run: async (input, action = 'Verify JWT', options = {}) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter token and verification key.');
    }

    let token = input;
    let secret =
      options.secretOrPublicKey ||
      options.secretKey ||
      options.publicKey ||
      options.secret ||
      '';
    let keyFormat = options.keyFormat || 'utf8';
    let expectedIss = options.expectedIssuer || '';
    let expectedAud = options.expectedAudience || '';

    if (input.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(input);
        if (parsed && typeof parsed === 'object') {
          if (parsed.token !== undefined) token = parsed.token;
          if (parsed.secretKey || parsed.publicKey) {
            secret = parsed.secretKey || parsed.publicKey;
          }
          if (parsed.keyFormat) keyFormat = parsed.keyFormat;
          if (parsed.expectedIssuer) expectedIss = parsed.expectedIssuer;
          if (parsed.expectedAudience) expectedAud = parsed.expectedAudience;
        }
      } catch {
        // Plain text fallback
      }
    }

    if (!token || !secret) {
      throw new Error('Both token and secretKey/publicKey are required.');
    }

    const parts = token.trim().split('.');
    if (parts.length !== 3) {
      throw new Error('Malformed JWT: Must contain exactly 3 segments.');
    }

    const [headerB64, payloadB64, sigB64] = parts;
    const signingInput = `${headerB64}.${payloadB64}`;
    const signingInputBytes = stringToUtf8Bytes(signingInput);

    let header;
    let payload;
    try {
      header = decodeJwtSegment(headerB64);
      payload = decodeJwtSegment(payloadB64);
    } catch (err) {
      throw new Error(`Failed to decode JWT segments: ${err.message}`);
    }

    const alg = (header.alg || '').toUpperCase();

    // Reject 'none' algorithm
    if (alg === 'NONE' || !alg) {
      throw new Error(
        'Unsecured algorithm "none" is rejected. Cryptographic signature verification is mandatory.',
      );
    }

    // Algorithm Confusion Prevention: if an algorithm was explicitly expected, enforce it
    const expectedAlgo = options.algorithm
      ? options.algorithm.toUpperCase()
      : null;
    if (expectedAlgo && alg !== expectedAlgo) {
      throw new Error(
        `Algorithm Mismatch: Expected algorithm '${expectedAlgo}', but token specifies '${alg}'.`,
      );
    }

    // Critical Header (crit) rejection per RFC 7515
    if (header.crit && Array.isArray(header.crit) && header.crit.length > 0) {
      throw new Error(
        `Unsupported critical header extensions (crit): [${header.crit.join(', ')}].`,
      );
    }

    // Decode signature bytes from Base64URL
    let sigBytes;
    try {
      const b64 = base64UrlToBase64(sigB64);
      const binary = atob(b64);
      sigBytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    } catch {
      throw new Error('Malformed JWT signature segment.');
    }

    let signatureValid = false;

    // Symmetric HMAC (HS256, HS384, HS512)
    if (['HS256', 'HS384', 'HS512'].includes(alg)) {
      const hashMap = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };
      const hashName = hashMap[alg];
      const keyBytes = parseKeyBytes(secret, keyFormat);
      signatureValid = await verifyHmac(
        hashName,
        keyBytes,
        signingInputBytes,
        sigBytes,
      );
    } else if (['RS256', 'RS384', 'RS512'].includes(alg)) {
      // Asymmetric RSA (RS256, RS384, RS512)
      const hashMap = { RS256: 'SHA-256', RS384: 'SHA-384', RS512: 'SHA-512' };
      const hashName = hashMap[alg];
      const pubKey = await importRsaPublicKey(secret, hashName);
      const subtle = getSubtleCrypto();
      signatureValid = await subtle.verify(
        { name: 'RSA-PSS', saltLength: 32 },
        pubKey,
        sigBytes,
        signingInputBytes,
      );
    } else {
      throw new Error(
        `Unsupported JWT algorithm '${alg}'. Supported: HS256, HS384, HS512, RS256, RS384, RS512.`,
      );
    }

    // Validate claims
    const claimsValidation = {
      issuerMatch: expectedIss ? payload.iss === expectedIss : null,
      audienceMatch: expectedAud
        ? Array.isArray(payload.aud)
          ? payload.aud.includes(expectedAud)
          : payload.aud === expectedAud
        : null,
    };

    const isAuthentic =
      signatureValid &&
      claimsValidation.issuerMatch !== false &&
      claimsValidation.audienceMatch !== false;

    return JSON.stringify(
      {
        valid: isAuthentic,
        verified: isAuthentic,
        signatureValid,
        algorithm: alg,
        status: signatureValid
          ? 'AUTHENTIC (Cryptographic signature matches)'
          : 'FORGED / INVALID (Signature does not match payload and key)',
        header,
        payload,
        claims: {
          issuer: payload.iss,
          audience: payload.aud,
          subject: payload.sub,
          expiration: payload.exp,
        },
        claimsValidation,
      },
      null,
      2,
    );
  },
};
