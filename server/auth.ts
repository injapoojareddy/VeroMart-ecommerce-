import crypto from 'node:crypto';
import type { Request } from 'express';
import { db } from './db.ts';
import type { PublicUser, User } from './types.ts';

const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_JWT_SECRET;
}

export function hashPassword(
  password: string,
  salt = crypto.randomBytes(16).toString('hex')
): { salt: string; hash: string } {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!password || !salt || !expectedHash) return false;
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sanitizeUser(user: User): PublicUser {
  const { salt: _salt, passwordHash: _hash, verificationToken: _tok, ...safe } = user;
  return safe;
}

interface TokenPayload {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'customer';
  status: string;
  exp: number;
}

export function generateToken(user: Pick<User, 'id' | 'email' | 'name' | 'role' | 'status'>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    })
  ).toString('base64url');

  const signature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');

  return `${header}.${payload}.${signature}`;
}

export function verifyToken(token: string): TokenPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;

  const expectedSig = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');

  if (!timingSafeStringEqual(signature, expectedSig)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as TokenPayload;
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

export function authenticate(req: Request): User | null {
  const authHeader = req.headers['authorization'];
  if (!authHeader || typeof authHeader !== 'string') return null;
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader.trim();
  const payload = verifyToken(token);
  if (!payload) return null;

  if (payload.role === 'admin' && payload.id === 'usr_admin') {
    return {
      id: 'usr_admin',
      name: 'Store Administrator',
      email: payload.email,
      salt: '',
      passwordHash: '',
      role: 'admin',
      status: 'approved',
      createdAt: new Date().toISOString(),
    };
  }

  const user = db.getUserById(payload.id);
  return user || null;
}
