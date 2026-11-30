/**
 * Independent cryptographic correctness checks for the twelve Security tools.
 *
 * Expected values come from published standards (FIPS 180-4, RFC 4231,
 * RFC 7519) or from Node's independent `node:crypto` implementation. The
 * implementation under test is never used to derive its own expected result.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  constants,
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  pbkdf2Sync,
  sign,
  verify,
  webcrypto,
} from 'node:crypto';

import { hashTool } from '../src/tools/legacy/hash.js';
import { multiHashTool } from '../src/tools/security/multi-hash.js';
import { fileChecksumTool } from '../src/tools/security/file-checksum.js';
import { hmacGeneratorTool } from '../src/tools/security/hmac-generator.js';
import { hmacVerifierTool } from '../src/tools/security/hmac-verifier.js';
import { jwtDecoderTool } from '../src/tools/security/jwt-decoder.js';
import { jwtVerifierTool } from '../src/tools/security/jwt-verifier.js';
import { aesEncryptTool } from '../src/tools/security/aes-encrypt.js';
import { aesDecryptTool } from '../src/tools/security/aes-decrypt.js';
import {
  analyzePasswordStrength,
  passwordStrengthTool,
} from '../src/tools/security/password-strength.js';
import { rsaKeygenTool } from '../src/tools/security/rsa-keygen.js';
import { rsaSignatureTool } from '../src/tools/security/rsa-signature.js';

const base64url = (value) => Buffer.from(value).toString('base64url');

function buildRsJwt(header, payload, privateKey, hash) {
  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(
    JSON.stringify(payload),
  )}`;
  const signature = sign(hash, Buffer.from(signingInput), {
    key: privateKey,
    padding: constants.RSA_PKCS1_PADDING,
  });
  return `${signingInput}.${signature.toString('base64url')}`;
}

function buildHmacJwt(header, payload, secret, digest = 'sha256') {
  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(
    JSON.stringify(payload),
  )}`;
  const signature = createHmac(digest, secret).update(signingInput).digest();
  return `${signingInput}.${signature.toString('base64url')}`;
}

test('SHA-256 tool matches FIPS 180-4 and Node vectors', async () => {
  const vectors = [
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    [
      'The quick brown fox jumps over the lazy dog',
      'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592',
    ],
  ];
  for (const [input, expected] of vectors) {
    assert.equal(await hashTool.run(input, 'Hash'), expected);
  }
  const unicode = 'DevForge — 安全 🚀';
  assert.equal(
    await hashTool.run(unicode, 'Hash'),
    createHash('sha256').update(unicode, 'utf8').digest('hex'),
  );
});

test('Multi-Hash matches Node SHA-1/256/384/512 and every output format', async () => {
  const input = 'abc';
  const expected = {
    'SHA-1': createHash('sha1').update(input).digest('hex'),
    'SHA-256': createHash('sha256').update(input).digest('hex'),
    'SHA-384': createHash('sha384').update(input).digest('hex'),
    'SHA-512': createHash('sha512').update(input).digest('hex'),
  };
  const lower = JSON.parse(
    await multiHashTool.run(input, 'Compute Hashes', {
      format: 'Hex (lowercase)',
    }),
  );
  assert.equal(lower.secure.sha256.digest, expected['SHA-256']);
  assert.equal(lower.secure.sha384.digest, expected['SHA-384']);
  assert.equal(lower.secure.sha512.digest, expected['SHA-512']);
  assert.equal(lower.legacy.sha1.digest, expected['SHA-1']);
  assert.match(lower.legacy.sha1.warning, /Legacy and insecure/i);

  const upper = JSON.parse(
    await multiHashTool.run(input, 'Compute Hashes', {
      format: 'Hex (UPPERCASE)',
    }),
  );
  assert.equal(upper.hashes['SHA-256'], expected['SHA-256'].toUpperCase());

  const base64 = JSON.parse(
    await multiHashTool.run(input, 'Compute Hashes', { format: 'Base64' }),
  );
  for (const algorithm of ['SHA-256', 'SHA-384', 'SHA-512']) {
    assert.equal(
      base64.hashes[algorithm],
      createHash(algorithm.toLowerCase().replace('-', ''))
        .update(input)
        .digest('base64'),
    );
  }
  assert.equal(
    base64.legacy.sha1.digest,
    createHash('sha1').update(input).digest('base64'),
  );

  await assert.rejects(
    multiHashTool.run('   ', 'Compute Hashes', {}),
    /Input is empty/i,
  );
});

test('File Checksum matches independent digests and verification states', async () => {
  const content = 'abc';
  for (const algorithm of ['SHA-256', 'SHA-384', 'SHA-512']) {
    const expected = createHash(algorithm.toLowerCase().replace('-', ''))
      .update(content)
      .digest('hex');
    const result = JSON.parse(
      await fileChecksumTool.run(content, 'Calculate Checksum', {
        algorithm,
      }),
    );
    assert.equal(result.checksum, expected);
    assert.equal(result.isMatch, null);
  }

  const sha256 = createHash('sha256').update(content).digest('hex');
  const match = JSON.parse(
    await fileChecksumTool.run(content, 'Calculate Checksum', {
      algorithm: 'SHA-256',
      expectedChecksum: sha256.toUpperCase(),
    }),
  );
  assert.equal(match.isMatch, true);
  assert.equal(match.status, 'MATCH');

  const mismatch = JSON.parse(
    await fileChecksumTool.run(content, 'Calculate Checksum', {
      algorithm: 'SHA-256',
      expectedChecksum: '00'.repeat(32),
    }),
  );
  assert.equal(mismatch.isMatch, false);
  assert.equal(mismatch.status, 'MISMATCH');

  const binary = new Uint8Array([0, 1, 2, 255, 254, 128]);
  const binaryResult = JSON.parse(
    await fileChecksumTool.run('', 'Calculate Checksum', {
      algorithm: 'SHA-256',
      rawBytes: binary,
    }),
  );
  assert.equal(
    binaryResult.checksum,
    createHash('sha256').update(binary).digest('hex'),
  );

  await assert.rejects(
    fileChecksumTool.run(content, 'Calculate Checksum', {
      algorithm: 'SHA-256',
      expectedChecksum: 'not-hex',
    }),
    /Invalid expected checksum format/i,
  );

  await assert.rejects(
    fileChecksumTool.run('', 'Calculate Checksum', { algorithm: 'SHA-256' }),
    /Input is empty/i,
  );
});

test('HMAC Generator matches RFC 4231 test vectors', async () => {
  const keyHex = '0b'.repeat(20);
  const message = 'Hi There';
  const vectors = {
    'SHA-256':
      'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
    'SHA-384':
      'afd03944d84895626b0825f4ab46907f15f9dadbe4101ec682aa034c7cebc59cfaea9ea9076ede7f4af152e8b2fa9cb6',
    'SHA-512':
      '87aa7cdea5ef619d4ff0b4241a1d6cb02379f4e2ce4ec2787ad0b30545e17cdedaa833b7d6b8a702038b274eaea3f4e4be9d914eeb61f1702e696c203a126854',
  };
  for (const [algorithm, expected] of Object.entries(vectors)) {
    const actual = await hmacGeneratorTool.run(message, 'Generate HMAC', {
      secretKey: keyHex,
      keyFormat: 'hex',
      algorithm,
      outputFormat: 'Hex (lowercase)',
    });
    assert.equal(actual, expected);
  }

  const base64Key = Buffer.from(keyHex, 'hex').toString('base64');
  assert.equal(
    await hmacGeneratorTool.run(message, 'Generate HMAC', {
      secretKey: base64Key,
      keyFormat: 'base64',
      algorithm: 'SHA-256',
      outputFormat: 'Hex (lowercase)',
    }),
    vectors['SHA-256'],
  );

  assert.equal(
    await hmacGeneratorTool.run(message, 'Generate HMAC', {
      secretKey: keyHex,
      keyFormat: 'hex',
      algorithm: 'SHA-256',
      outputFormat: 'Hex (UPPERCASE)',
    }),
    vectors['SHA-256'].toUpperCase(),
  );

  assert.equal(
    await hmacGeneratorTool.run(message, 'Generate HMAC', {
      secretKey: keyHex,
      keyFormat: 'hex',
      algorithm: 'SHA-256',
      outputFormat: 'Base64',
    }),
    Buffer.from(vectors['SHA-256'], 'hex').toString('base64'),
  );

  const jefe = await hmacGeneratorTool.run(
    'what do ya want for nothing?',
    'Generate HMAC',
    {
      secretKey: 'Jefe',
      keyFormat: 'utf8',
      algorithm: 'SHA-256',
      outputFormat: 'Hex (lowercase)',
    },
  );
  assert.equal(
    jefe,
    '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
  );

  const unicode = 'DevForge — 安全';
  assert.equal(
    await hmacGeneratorTool.run(unicode, 'Generate HMAC', {
      secretKey: 'ключ',
      keyFormat: 'utf8',
      algorithm: 'SHA-256',
      outputFormat: 'Hex (lowercase)',
    }),
    createHmac('sha256', 'ключ').update(unicode, 'utf8').digest('hex'),
  );

  await assert.rejects(
    hmacGeneratorTool.run(message, 'Generate HMAC', { secretKey: '' }),
    /Secret key is required/i,
  );
});

test('HMAC Verifier accepts independent signatures and rejects tampering', async () => {
  const message = 'authenticated payload';
  const secret = 'independent-shared-secret';
  const signature = createHmac('sha256', secret).update(message).digest('hex');

  const valid = JSON.parse(
    await hmacVerifierTool.run(message, 'Verify HMAC', {
      secretKey: secret,
      signature,
      signatureFormat: 'hex',
      keyFormat: 'utf8',
      algorithm: 'SHA-256',
    }),
  );
  assert.equal(valid.valid, true);
  assert.equal(valid.status, 'AUTHENTIC');

  const tampered = JSON.parse(
    await hmacVerifierTool.run(`${message}!`, 'Verify HMAC', {
      secretKey: secret,
      signature,
      signatureFormat: 'hex',
      keyFormat: 'utf8',
      algorithm: 'SHA-256',
    }),
  );
  assert.equal(tampered.valid, false);
  assert.equal(tampered.status, 'INVALID');

  const base64Signature = createHmac('sha256', secret)
    .update(message)
    .digest('base64');
  const base64Result = JSON.parse(
    await hmacVerifierTool.run(message, 'Verify HMAC', {
      secretKey: secret,
      signature: base64Signature,
      signatureFormat: 'base64',
      keyFormat: 'utf8',
      algorithm: 'SHA-256',
    }),
  );
  assert.equal(base64Result.valid, true);

  const wrongKey = JSON.parse(
    await hmacVerifierTool.run(message, 'Verify HMAC', {
      secretKey: 'different-secret',
      signature,
      signatureFormat: 'hex',
      keyFormat: 'utf8',
      algorithm: 'SHA-256',
    }),
  );
  assert.equal(wrongKey.valid, false);

  await assert.rejects(
    hmacVerifierTool.run(message, 'Verify HMAC', {
      secretKey: secret,
      signature: '!!not-base64!!',
      signatureFormat: 'base64',
      keyFormat: 'utf8',
      algorithm: 'SHA-256',
    }),
    /Invalid Base64 signature format/i,
  );

  await assert.rejects(
    hmacVerifierTool.run(message, 'Verify HMAC', {
      secretKey: secret,
      signature: '',
    }),
    /Both secretKey and signature are required/i,
  );
});

test('JWT Decoder matches an independently constructed token and never claims verification', () => {
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    sub: 'user_42',
    iss: 'devforge-tests',
    aud: 'independent-suite',
    iat: 1700000000,
    exp: 2000000000,
  };
  const token = `${base64url(JSON.stringify(header))}.${base64url(
    JSON.stringify(payload),
  )}.independent-signature`;

  const decoded = JSON.parse(jwtDecoderTool.run(token, 'Decode JWT'));
  assert.deepEqual(decoded.header, header);
  assert.deepEqual(decoded.payload, payload);
  assert.equal(decoded.claims.issuer, 'devforge-tests');
  assert.equal(decoded.claims.audience, 'independent-suite');
  assert.equal(decoded.claims.expirationTime.unix, 2000000000);
  assert.match(decoded.unverifiedDisclaimer, /does NOT verify/i);
  assert.equal(decoded.valid, undefined);
  assert.equal(decoded.verified, undefined);

  const expired = JSON.parse(
    jwtDecoderTool.run(
      `${base64url(JSON.stringify(header))}.${base64url(
        JSON.stringify({ ...payload, exp: 1000000000 }),
      )}.signature`,
      'Decode JWT',
    ),
  );
  assert.equal(expired.validity.isExpired, true);

  assert.throws(
    () => jwtDecoderTool.run('only.two', 'Decode JWT'),
    /Expected 3 period-separated segments/i,
  );
  assert.throws(() => jwtDecoderTool.run('', 'Decode JWT'), /Input is empty/i);
});

test('JWT Verifier matches independent HS256/384/512 and RS256/384/512 RSASSA-PKCS1-v1_5 signatures', async () => {
  const secret = 'independent-jwt-secret';
  for (const [alg, digest] of [
    ['HS256', 'sha256'],
    ['HS384', 'sha384'],
    ['HS512', 'sha512'],
  ]) {
    const token = buildHmacJwt(
      { alg, typ: 'JWT' },
      { sub: 'user_1', iss: 'issuer-a', aud: 'audience-a' },
      secret,
      digest,
    );
    const result = JSON.parse(
      await jwtVerifierTool.run(token, 'Verify Token', {
        secretOrPublicKey: secret,
        algorithm: alg,
        expectedIssuer: 'issuer-a',
        expectedAudience: 'audience-a',
      }),
    );
    assert.equal(result.valid, true, alg);
    assert.equal(result.signatureValid, true, alg);
    assert.equal(result.claimsValidation.expired, false);
  }

  const validToken = buildHmacJwt(
    { alg: 'HS256', typ: 'JWT' },
    { sub: 'user_1' },
    secret,
  );
  const [header, , signature] = validToken.split('.');
  const tampered = `${header}.${base64url(
    JSON.stringify({ sub: 'attacker' }),
  )}.${signature}`;
  const tamperedResult = JSON.parse(
    await jwtVerifierTool.run(tampered, 'Verify Token', {
      secretOrPublicKey: secret,
      algorithm: 'HS256',
    }),
  );
  assert.equal(tamperedResult.valid, false);
  assert.equal(tamperedResult.signatureValid, false);

  await assert.rejects(
    jwtVerifierTool.run(
      `${base64url(JSON.stringify({ alg: 'none' }))}.${base64url(
        JSON.stringify({ sub: 'user_1' }),
      )}.`,
      'Verify Token',
      { secretOrPublicKey: secret },
    ),
    /Unsecured algorithm "none" is rejected/i,
  );

  await assert.rejects(
    jwtVerifierTool.run(validToken, 'Verify Token', {
      secretOrPublicKey: secret,
      algorithm: 'HS512',
    }),
    /Algorithm Mismatch/i,
  );

  const expiredToken = buildHmacJwt(
    { alg: 'HS256', typ: 'JWT' },
    { sub: 'user_1', exp: 1000000000 },
    secret,
  );
  const expiredResult = JSON.parse(
    await jwtVerifierTool.run(expiredToken, 'Verify Token', {
      secretOrPublicKey: secret,
      algorithm: 'HS256',
    }),
  );
  assert.equal(expiredResult.signatureValid, true);
  assert.equal(expiredResult.valid, false);
  assert.match(expiredResult.status, /EXPIRED/i);

  const issuerMismatch = JSON.parse(
    await jwtVerifierTool.run(validToken, 'Verify Token', {
      secretOrPublicKey: secret,
      algorithm: 'HS256',
      expectedIssuer: 'someone-else',
    }),
  );
  assert.equal(issuerMismatch.signatureValid, true);
  assert.equal(issuerMismatch.valid, false);

  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  for (const [alg, hash] of [
    ['RS256', 'sha256'],
    ['RS384', 'sha384'],
    ['RS512', 'sha512'],
  ]) {
    const token = buildRsJwt(
      { alg, typ: 'JWT' },
      { sub: 'rsa-user' },
      privateKey,
      hash,
    );
    const result = JSON.parse(
      await jwtVerifierTool.run(token, 'Verify Token', {
        publicKey,
        keyFormat: 'pem',
        algorithm: alg,
      }),
    );
    assert.equal(result.valid, true, alg);
    assert.equal(result.signatureValid, true, alg);
  }

  // RSASSA-PSS signatures must NOT be accepted for RS256/384/512 (RFC 7518).
  const pssToken = (() => {
    const signingInput = `${base64url(
      JSON.stringify({ alg: 'RS256', typ: 'JWT' }),
    )}.${base64url(JSON.stringify({ sub: 'rsa-user' }))}`;
    const signature = sign('sha256', Buffer.from(signingInput), {
      key: privateKey,
      padding: constants.RSA_PKCS1_PSS_PADDING,
      saltLength: 32,
    });
    return `${signingInput}.${signature.toString('base64url')}`;
  })();
  const pssResult = JSON.parse(
    await jwtVerifierTool.run(pssToken, 'Verify Token', {
      publicKey,
      keyFormat: 'pem',
      algorithm: 'RS256',
    }),
  );
  assert.equal(pssResult.signatureValid, false);
  assert.equal(pssResult.valid, false);
});

test('AES-256-GCM encrypts with independent decryption and authenticates failures', async () => {
  const plaintext = 'DevForge independent AES vector — 安全';
  const password = 'Independent-AES-Password-2026!';
  const envelope = JSON.parse(
    await aesEncryptTool.run(plaintext, 'Encrypt', {
      password,
      iterations: 100000,
    }),
  );

  assert.equal(envelope.devforge, 'AES-256-GCM-ENVELOPE');
  assert.equal(envelope.version, 1);
  assert.equal(envelope.cipher, 'AES-256-GCM');
  assert.equal(envelope.kdf, 'PBKDF2-HMAC-SHA-256');
  assert.equal(envelope.iterations, 100000);
  const salt = Buffer.from(envelope.salt, 'base64');
  const iv = Buffer.from(envelope.iv, 'base64');
  const ciphertext = Buffer.from(envelope.ciphertext, 'base64');
  assert.equal(salt.length, 16);
  assert.equal(iv.length, 12);

  const key = pbkdf2Sync(password, salt, envelope.iterations, 32, 'sha256');
  const tag = ciphertext.subarray(ciphertext.length - 16);
  const body = ciphertext.subarray(0, ciphertext.length - 16);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(body), decipher.final()]);
  assert.equal(decrypted.toString('utf8'), plaintext);

  const toolDecrypted = await aesDecryptTool.run(
    JSON.stringify(envelope),
    'Decrypt',
    { password },
  );
  assert.equal(toolDecrypted, plaintext);

  const second = JSON.parse(
    await aesEncryptTool.run(plaintext, 'Encrypt', {
      password,
      iterations: 100000,
    }),
  );
  assert.notEqual(second.salt, envelope.salt);
  assert.notEqual(second.iv, envelope.iv);
  assert.notEqual(second.ciphertext, envelope.ciphertext);

  await assert.rejects(
    aesDecryptTool.run(JSON.stringify(envelope), 'Decrypt', {
      password: 'Wrong-Password-2026!',
    }),
    /Authentication tag verification failed/i,
  );

  const tampered = {
    ...envelope,
    ciphertext: `${envelope.ciphertext.slice(0, -4)}AAAA`,
  };
  await assert.rejects(
    aesDecryptTool.run(JSON.stringify(tampered), 'Decrypt', {
      password,
    }),
    /Authentication tag verification failed/i,
  );

  await assert.rejects(
    aesEncryptTool.run(plaintext, 'Encrypt', { password: 'short' }),
    /at least 8 characters/i,
  );
  await assert.rejects(
    aesEncryptTool.run(plaintext, 'Encrypt', {
      password,
      iterations: 9999,
    }),
    /between 10,000 and 1,000,000/i,
  );
});

test('AES-256-GCM decrypts an independently produced envelope', async () => {
  const plaintext = 'Envelope created by node:crypto, decrypted by DevForge.';
  const password = 'NodeCryptoPassword2026!';
  const salt = Buffer.from('00112233445566778899aabbccddeeff', 'hex');
  const iv = Buffer.from('0a0b0c0d0e0f101112131415', 'hex');
  const iterations = 100000;
  const key = pbkdf2Sync(password, salt, iterations, 32, 'sha256');
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  const ciphertext = Buffer.concat([encrypted, tag]).toString('base64');
  const envelope = {
    devforge: 'AES-256-GCM-ENVELOPE',
    version: 1,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    ciphertext,
    iterations,
  };

  assert.equal(
    await aesDecryptTool.run(JSON.stringify(envelope), 'Decrypt', {
      password,
    }),
    plaintext,
  );

  const excessive = { ...envelope, iterations: 2000001 };
  await assert.rejects(
    aesDecryptTool.run(JSON.stringify(excessive), 'Decrypt', { password }),
    /exceed safety bounds/i,
  );
});

test('Password Strength analysis is deterministic and matches its documented arithmetic', () => {
  const strong = analyzePasswordStrength('C0rr3ct-H0rs3-B@tt3ry-St@pl3!');
  assert.equal(strong.length, 29);
  assert.equal(strong.poolSize, 94);
  assert.equal(strong.entropyBits, 190);
  assert.equal(strong.score, 4);
  assert.deepEqual(strong.characterSets, {
    lowercase: true,
    uppercase: true,
    numbers: true,
    symbols: true,
  });

  const weak = analyzePasswordStrength('password123');
  assert.equal(weak.length, 11);
  assert.equal(weak.poolSize, 36);
  assert.equal(weak.entropyBits, 57);
  assert.equal(weak.score, 1);
  assert.equal(weak.patternsDetected.length, 1);
  assert.match(weak.patternsDetected.join(' '), /dictionary/i);

  const sample = analyzePasswordStrength('Abcdef123!');
  assert.equal(sample.length, 10);
  assert.equal(sample.poolSize, 94);
  assert.equal(sample.entropyBits, 66);
  assert.deepEqual(
    analyzePasswordStrength('Abcdef123!'),
    analyzePasswordStrength('Abcdef123!'),
  );

  assert.throws(
    () => passwordStrengthTool.run('', 'Analyze Strength'),
    /Password input is required/i,
  );
});

test('RSA key generation supports every documented key size', async () => {
  for (const modulusLength of [2048, 3072, 4096]) {
    const result = await rsaKeygenTool.run('', 'Generate RSA Keypair', {
      modulusLength,
    });
    const publicPem = result.match(
      /-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----/,
    )[0];
    const privatePem = result.match(
      /-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/,
    )[0];
    assert.match(publicPem, /^-----BEGIN PUBLIC KEY-----/);
    assert.match(privatePem, /^-----BEGIN PRIVATE KEY-----/);
    const nodePublicKey = createPublicKey(publicPem);
    const nodePrivateKey = createPrivateKey(privatePem);
    assert.equal(nodePublicKey.asymmetricKeyType, 'rsa');
    assert.equal(nodePrivateKey.asymmetricKeyType, 'rsa');
    assert.equal(
      nodePublicKey.asymmetricKeyDetails.modulusLength,
      modulusLength,
    );
    assert.equal(
      nodePrivateKey.asymmetricKeyDetails.modulusLength,
      modulusLength,
    );
    const imported = await webcrypto.subtle.importKey(
      'spki',
      Buffer.from(
        publicPem.replace(
          /-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s/g,
          '',
        ),
        'base64',
      ),
      { name: 'RSA-PSS', hash: 'SHA-256' },
      true,
      ['verify'],
    );
    assert.equal(imported.algorithm.modulusLength, modulusLength);
  }

  await assert.rejects(
    rsaKeygenTool.run('', 'Generate RSA Keypair', { modulusLength: 1024 }),
    /Invalid modulus length/i,
  );
});

test('RSA-PSS signatures interoperate with node:crypto in both directions', async () => {
  const keypair = await rsaKeygenTool.run('', 'Generate RSA Keypair', {
    modulusLength: 2048,
  });
  const publicPem = keypair.match(
    /-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----/,
  )[0];
  const privatePem = keypair.match(
    /-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/,
  )[0];

  for (const [hash, saltLength] of [
    ['SHA-256', 32],
    ['SHA-384', 48],
    ['SHA-512', 64],
  ]) {
    const message = `Independent RSA-PSS ${hash} message — 安全`;
    const signatureHex = await rsaSignatureTool.run(message, 'Sign Message', {
      privateKey: privatePem,
      hashAlgorithm: hash,
      outputFormat: 'hex',
    });
    assert.equal(
      verify(
        hash.toLowerCase().replace('-', ''),
        Buffer.from(message, 'utf8'),
        {
          key: publicPem,
          padding: constants.RSA_PKCS1_PSS_PADDING,
          saltLength,
        },
        Buffer.from(signatureHex, 'hex'),
      ),
      true,
      `${hash} signature from tool`,
    );

    const nodeSignature = sign(
      hash.toLowerCase().replace('-', ''),
      Buffer.from(message, 'utf8'),
      {
        key: privatePem,
        padding: constants.RSA_PKCS1_PSS_PADDING,
        saltLength,
      },
    );
    const verified = JSON.parse(
      await rsaSignatureTool.run(message, 'Verify Signature', {
        publicKey: publicPem,
        signature: nodeSignature.toString('base64'),
        hashAlgorithm: hash,
        inputFormat: 'base64',
      }),
    );
    assert.equal(verified.valid, true, `${hash} signature from node`);
    assert.equal(verified.status, 'AUTHENTIC');

    const tampered = JSON.parse(
      await rsaSignatureTool.run(`${message}!`, 'Verify Signature', {
        publicKey: publicPem,
        signature: signatureHex,
        hashAlgorithm: hash,
        inputFormat: 'hex',
      }),
    );
    assert.equal(tampered.valid, false);
  }

  await assert.rejects(
    rsaSignatureTool.run('message', 'Sign Message', {
      privateKey: '',
      hashAlgorithm: 'SHA-256',
    }),
    /Private key \(PKCS#8 PEM format\) is required/i,
  );
  await assert.rejects(
    rsaSignatureTool.run('message', 'Verify Signature', {
      publicKey: publicPem,
      signature: '!!not-base64!!',
      hashAlgorithm: 'SHA-256',
      inputFormat: 'base64',
    }),
    /Invalid Base64 signature format/i,
  );
  await assert.rejects(
    rsaSignatureTool.run('message', 'Verify Signature', {
      publicKey: publicPem,
      signature: '',
      hashAlgorithm: 'SHA-256',
    }),
    /Signature string is required/i,
  );
});
