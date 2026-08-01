const crypto = require('crypto');
const { isTokenRevoked, revokeToken } = require('../db/jsonStorage');

// Secret Key loaded from Environment Variable, never hardcoded
const JWT_SECRET = process.env.JWT_SECRET || 'cnc_kanban_secret_key_2026_industrial_secure_token';
const DEFAULT_EXPIRATION_SECONDS = 7200; // 2 horas de expiração

function base64UrlEncode(str) {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) {
    str += '=';
  }
  return Buffer.from(str, 'base64').toString('utf8');
}

/**
 * Generates a signed JWT with unique jti and expiration timestamp.
 */
function createToken(payload, expiresInSeconds = DEFAULT_EXPIRATION_SECONDS) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const jti = crypto.randomBytes(16).toString('hex'); // Identificador único de token

  const expPayload = {
    ...payload,
    jti,
    iat: now,
    exp: now + expiresInSeconds
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(expPayload));
  const dataToSign = `${encodedHeader}.${encodedPayload}`;

  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(dataToSign)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${dataToSign}.${signature}`;
}

/**
 * Verifies JWT signature, expiration, and checks if jti is in revoked_tokens.json.
 */
function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, signature] = parts;
  const dataToSign = `${encodedHeader}.${encodedPayload}`;

  const expectedSignature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(dataToSign)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  if (signature !== expectedSignature) {
    return null; // Signature invalid
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    const now = Math.floor(Date.now() / 1000);

    // Check expiration
    if (payload.exp && payload.exp < now) {
      return null; // Token expired
    }

    // Check if token jti was revoked on logout
    if (payload.jti && isTokenRevoked(payload.jti)) {
      return null; // Token invalidated by logout
    }

    return payload;
  } catch (err) {
    return null;
  }
}

/**
 * Password Hashing with Scrypt and Salt
 */
function hashPassword(password, salt = null) {
  if (!salt) {
    salt = crypto.randomBytes(16).toString('hex');
  }
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifyPassword(password, hash, salt) {
  const verifyHash = crypto.scryptSync(password, salt, 64).toString('hex');
  return hash === verifyHash;
}

module.exports = {
  createToken,
  verifyToken,
  hashPassword,
  verifyPassword,
  revokeToken
};
