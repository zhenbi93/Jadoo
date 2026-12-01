import type { User } from '@prisma/client';
import type { Request, RequestHandler } from 'express';
import { HttpError } from '../lib/errors.js';
import { findSessionUser, SESSION_COOKIE } from '../lib/session.js';

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

/** Rejects the request with 401 unless it has a valid session cookie. */
export const requireAuth: RequestHandler = async (request, _response, next) => {
  const user = await findSessionUser(request.cookies?.[SESSION_COOKIE]);
  if (!user) throw new HttpError(401, 'UNAUTHENTICATED', 'Log in to continue.');
  request.user = user;
  next();
};

/** The logged-in user. Only call this in routes behind requireAuth. */
export function currentUser(request: Request) {
  if (!request.user) throw new HttpError(401, 'UNAUTHENTICATED', 'Log in to continue.');
  return request.user;
}
