import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { HttpError } from '../lib/errors.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { toUser } from '../lib/serialize.js';
import { endSession, SESSION_COOKIE, startSession } from '../lib/session.js';
import { currentUser, requireAuth } from '../middleware/requireAuth.js';

const emailField = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'));

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(100),
  email: emailField,
  password: z.string().min(8, 'Use at least 8 characters.').max(128).regex(/\d/, 'Include at least one number.'),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Enter your email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

const invalidCredentials = () => new HttpError(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect.');

export const authRouter = Router();

authRouter.post('/auth/register', async (request, response) => {
  const { name, email, password } = registerSchema.parse(request.body);
  try {
    const user = await prisma.user.create({ data: { name, email, passwordHash: await hashPassword(password) } });
    await startSession(response, user.id);
    response.status(201).json({ user: toUser(user) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new HttpError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
    }
    throw error;
  }
});

authRouter.post('/auth/login', async (request, response) => {
  const { email, password } = loginSchema.parse(request.body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw invalidCredentials();

  await startSession(response, user.id);
  response.json({ user: toUser(user) });
});

authRouter.post('/auth/logout', async (request, response) => {
  await endSession(response, request.cookies?.[SESSION_COOKIE]);
  response.status(204).end();
});

authRouter.get('/auth/me', requireAuth, (request, response) => {
  response.json({ user: toUser(currentUser(request)) });
});
