import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions, Response } from 'express';
import { prisma } from '../db.js';
import { env } from '../env.js';

export const SESSION_COOKIE = 'jadoo_session';
const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: env.COOKIE_SECURE,
  path: '/',
});

/** Creates a session and sets the cookie. Only the token's hash is stored. */
export async function startSession(response: Response, userId: string) {
  const token = randomBytes(32).toString('base64url');
  await prisma.session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + SESSION_LIFETIME_MS) },
  });
  response.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_LIFETIME_MS });
}

export async function endSession(response: Response, token: string | undefined) {
  if (token) await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  response.clearCookie(SESSION_COOKIE, cookieOptions());
}

/** Returns the session's user, or null when the token is missing, unknown, or expired. */
export async function findSessionUser(token: string | undefined) {
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session) return null;

  if (session.expiresAt <= new Date()) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return null;
  }
  return session.user;
}
