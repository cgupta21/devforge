/**
 * JWT Decoder Tool
 * Dissects and inspects JSON Web Tokens (header, payload, signature).
 * Displays algorithm, issuer, audience, subject, and human-readable timestamps.
 * Identifies expiration, issued-at, and not-before status.
 *
 * SECURITY NOTICE:
 * Decoding a JWT ONLY inspects its contents. It does NOT verify authenticity or integrity.
 * Never trust an unverified token in security decisions.
 */

import { base64UrlToBase64 } from '../encoding/base64url.js';
import { utf8BytesToString } from '../../core/encoding-utils.js';

export function decodeJwtSegment(b64url) {
  const b64 = base64UrlToBase64(b64url);
  const binary = atob(b64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const jsonStr = utf8BytesToString(bytes);
  return JSON.parse(jsonStr);
}

export function formatTimestamp(seconds) {
  if (typeof seconds !== 'number') return null;
  const d = new Date(seconds * 1000);
  return {
    unix: seconds,
    iso: d.toISOString(),
    utc: d.toUTCString(),
  };
}

export const jwtDecoderTool = {
  id: 'jwt-decoder',
  name: 'JWT Decoder',
  category: 'Security',
  symbol: 'JWT',
  desc: 'Inspect JSON Web Token headers, payload claims, and expiration timestamps without verification.',
  actions: ['Decode JWT'],
  example:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkRldkZvcmdlIFVzZXIiLCJhZG1pbiI6dHJ1ZSwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE5MTYyMzkwMjJ9.4p7554900iU',
  run: (input) => {
    if (!input || !input.trim()) {
      throw new Error(
        'Input is empty. Enter a compact JWT token (header.payload.signature).',
      );
    }

    const parts = input.trim().split('.');
    if (parts.length !== 3) {
      throw new Error(
        `Malformed JWT: Expected 3 period-separated segments (header.payload.signature), found ${parts.length}.`,
      );
    }

    const [headerB64, payloadB64, signatureB64] = parts;

    let header;
    let payload;

    try {
      header = decodeJwtSegment(headerB64);
    } catch (err) {
      throw new Error(`Failed to decode JWT Header: ${err.message}`);
    }

    try {
      payload = decodeJwtSegment(payloadB64);
    } catch (err) {
      throw new Error(`Failed to decode JWT Payload: ${err.message}`);
    }

    const nowSeconds = Math.floor(Date.now() / 1000);

    // Check expiration and not-before claims
    let validityStatus = 'No expiration claim (exp) defined';
    let isExpired = false;

    if (typeof payload.exp === 'number') {
      if (nowSeconds >= payload.exp) {
        isExpired = true;
        validityStatus = `EXPIRED (${nowSeconds - payload.exp} seconds ago)`;
      } else {
        validityStatus = `ACTIVE (Expires in ${payload.exp - nowSeconds} seconds)`;
      }
    }

    let isNotYetValid = false;
    if (typeof payload.nbf === 'number' && nowSeconds < payload.nbf) {
      isNotYetValid = true;
      validityStatus = `NOT YET VALID (Activates in ${payload.nbf - nowSeconds} seconds)`;
    }

    const warningMsg =
      'DISCLAIMER: Decoding does NOT verify token authenticity or cryptographic signature. Use JWT Signature Verifier to check authenticity.';

    const result = {
      securityWarning: warningMsg,
      unverifiedDisclaimer: warningMsg,
      validity: {
        status: validityStatus,
        isExpired,
        isNotYetValid,
        currentTimestamp: formatTimestamp(nowSeconds),
      },
      header,
      payload,
      claims: {
        issuer: payload.iss || null,
        subject: payload.sub || null,
        audience: payload.aud || null,
        issuedAt: formatTimestamp(payload.iat),
        expirationTime: formatTimestamp(payload.exp),
        notBefore: formatTimestamp(payload.nbf),
      },
      signature: {
        length: signatureB64.length,
        base64Url: signatureB64,
      },
    };

    return JSON.stringify(result, null, 2);
  },
};
