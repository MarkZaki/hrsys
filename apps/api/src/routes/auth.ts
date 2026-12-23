import { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../prisma';
import { createAndSendUserAction, hashActionToken } from '../services/user-actions';
import { passwordProblem, failedLoginPolicy } from '../services/password-policy';
import { timingSafeEqual } from 'node:crypto';

const JWT_SECRET: string = (() => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('Set JWT_SECRET to a random value of at least 32 characters before starting the API.');
  }
  return secret;
})();
const publicRoutes = new Set([
  '/auth/login',
  '/auth/forgot-password',
  '/auth/validate-action-token',
  '/auth/set-password',
  '/health',
  '/internal/cli/reset-password',
]);
const loginAttempts = new Map<string, { count: number; since: number }>();
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;

interface ActionBody { token?: string; password?: string }

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/login', async (req, reply) => {
    const ip = req.ip;
    const nowMs = Date.now();
    let attempt = loginAttempts.get(ip);
    if (!attempt || nowMs - attempt.since >= LOGIN_WINDOW_MS) {
      attempt = { count: 0, since: nowMs };
      loginAttempts.set(ip, attempt);
    }
    if (attempt.count >= LOGIN_MAX_ATTEMPTS) return reply.code(429).send({ error: 'Too many sign-in attempts. Wait a few minutes and try again.' });
    const body = req.body as { identifier?: string; username?: string; password?: string };
    const identifier = (body.identifier || body.username || '').trim();
    const password = body.password || '';
    if (!identifier || !password) return reply.code(400).send({ error: 'Email or username and password are required' });

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: { equals: identifier, mode: 'insensitive' } },
          { email: { equals: identifier, mode: 'insensitive' } },
        ],
      },
    });
    const policy = failedLoginPolicy();
    if (user?.lockedUntil && user.lockedUntil > new Date()) return reply.code(423).send({ code: 'ACCOUNT_LOCKED', retryAt: user.lockedUntil.toISOString() });
    if (!user?.active || !['admin', 'hr'].includes(user.role) || !user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      attempt.count++;
      if (user) {
        const count = user.failedLoginCount + 1;
        await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: count >= policy.maxAttempts ? 0 : count, ...(count >= policy.maxAttempts ? { lockedUntil: new Date(Date.now() + policy.lockMs) } : {}) } });
      }
      return reply.code(401).send({ error: 'Invalid credentials' });
    }
    loginAttempts.delete(ip);

    const loggedIn = await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date(), failedLoginCount: 0, lockedUntil: null },
      select: { id: true, role: true, tokenVersion: true, mustChangePassword: true },
    });
    const token = jwt.sign(
      { sub: loggedIn.id, role: loggedIn.role, ver: loggedIn.tokenVersion, mustChangePassword: loggedIn.mustChangePassword },
      JWT_SECRET,
      { expiresIn: '8h' },
    );
    return { token };
  });

  app.post('/auth/change-password', async (req, reply) => {
    const body = req.body as { currentPassword?: string; newPassword?: string };
    const actor = (req as any).user as { id: string } | undefined;
    if (!actor) return reply.code(401).send({ code: 'AUTH_REQUIRED' });
    const user = await prisma.user.findUnique({ where: { id: actor.id } });
    if (!user?.passwordHash || !body.currentPassword || !(await bcrypt.compare(body.currentPassword, user.passwordHash))) return reply.code(400).send({ code: 'CURRENT_PASSWORD_INVALID' });
    const issue = passwordProblem(body.newPassword || '', user.username, body.currentPassword);
    if (issue) return reply.code(400).send({ code: `PASSWORD_${issue.toUpperCase()}` });
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(body.newPassword!, 12), mustChangePassword: false, tokenVersion: { increment: 1 }, failedLoginCount: 0, lockedUntil: null } });
      await tx.passwordAudit.create({ data: { userId: user.id, actorId: user.id, source: 'self_service' } });
    });
    return { changed: true };
  });

  app.post('/internal/cli/reset-password', async (req, reply) => {
    const expected = process.env.TICKIN_LOCAL_CLI_KEY || '';
    const supplied = String(req.headers['x-tickin-cli-key'] || '');
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.ip);
    if (!expected || !local || supplied.length !== expected.length || !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) return reply.code(404).send({ code: 'NOT_FOUND' });
    const body = req.body as { action?: string; username?: string; password?: string; generated?: boolean; osUser?: string };
    if (body.action === 'list-users') return prisma.user.findMany({ select: { username: true, role: true, active: true }, orderBy: [{ role: 'asc' }, { username: 'asc' }] });
    if (body.action === 'default-admin') {
      const user = await prisma.user.findFirst({ where: { role: 'admin', active: true }, orderBy: { createdAt: 'asc' }, select: { username: true } });
      return user || reply.code(404).send({ code: 'NO_ADMIN' });
    }
    if (!body.username || !body.password) return reply.code(400).send({ code: 'RESET_ARGUMENTS_REQUIRED' });
    const user = await prisma.user.findFirst({ where: { username: { equals: body.username, mode: 'insensitive' } } });
    if (!user) return reply.code(404).send({ code: 'USER_NOT_FOUND' });
    const issue = passwordProblem(body.password, user.username);
    if (issue) return reply.code(400).send({ code: `PASSWORD_${issue.toUpperCase()}` });
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(body.password!, 12), active: true, deactivatedAt: null, mustChangePassword: Boolean(body.generated), tokenVersion: { increment: 1 }, failedLoginCount: 0, lockedUntil: null } });
      await tx.passwordAudit.create({ data: { userId: user.id, source: 'cli', osUser: body.osUser || null } });
    });
    return { reset: true, username: user.username, mustChangePassword: Boolean(body.generated) };
  });

  // Always return the same response so callers cannot discover registered email addresses.
  app.post('/auth/forgot-password', async (req, reply) => {
    const { email } = req.body as { email?: string };
    if (!email || !email.includes('@')) return reply.code(400).send({ error: 'Enter a valid email address' });
    const user = await prisma.user.findFirst({
      where: { email: { equals: email.trim(), mode: 'insensitive' }, active: true, deactivatedAt: null, emailVerifiedAt: { not: null } },
    });
    if (user?.email) {
      try {
        await createAndSendUserAction({ userId: user.id, email: user.email, fullName: user.fullName, kind: 'password_reset' });
      } catch (error) {
        req.log.error({ err: error, userId: user.id }, 'Password reset email could not be sent');
      }
    }
    return { message: 'If an active account uses that email, password reset instructions have been sent.' };
  });

  app.post('/auth/validate-action-token', async (req) => {
    const { token } = req.body as ActionBody;
    if (!token) return { valid: false };
    const action = await prisma.userActionToken.findUnique({
      where: { tokenHash: hashActionToken(token) },
      include: { user: true },
    });
    const now = new Date();
    const valid = Boolean(
      action &&
      (action.kind === 'invite' || action.kind === 'password_reset') &&
      !action.consumedAt &&
      !action.revokedAt &&
      action.expiresAt > now &&
      action.user.deactivatedAt === null &&
      (action.kind === 'invite' || action.user.active),
    );
    if (!valid || !action) return { valid: false };
    return {
      valid: true,
      kind: action.kind,
      user: { fullName: action.user.fullName, email: action.user.email },
    };
  });

  app.post('/auth/set-password', async (req, reply) => {
    const { token, password } = req.body as ActionBody;
    if (!token || !password || password.length < 12) {
      return reply.code(400).send({ error: 'Use the secure link and choose a password with at least 12 characters' });
    }

    const action = await prisma.userActionToken.findUnique({
      where: { tokenHash: hashActionToken(token) },
      include: { user: true },
    });
    const now = new Date();
    const valid = Boolean(
      action &&
      (action.kind === 'invite' || action.kind === 'password_reset') &&
      !action.consumedAt &&
      !action.revokedAt &&
      action.expiresAt > now &&
      action.user.deactivatedAt === null &&
      (action.kind === 'invite' || action.user.active),
    );
    if (!valid || !action) return reply.code(400).send({ error: 'This link is invalid or has expired. Request a new one.' });

    const passwordHash = await bcrypt.hash(password, 12);
    let completed = false;
    try {
      completed = await prisma.$transaction(async (tx) => {
        const claimed = await tx.userActionToken.updateMany({
          where: { id: action.id, consumedAt: null, revokedAt: null, expiresAt: { gt: now } },
          data: { consumedAt: now, deliveryStatus: 'confirmed' },
        });
        if (claimed.count !== 1) return false;
        const updated = await tx.user.updateMany({
          where: {
            id: action.userId,
            deactivatedAt: null,
            ...(action.kind === 'password_reset' ? { active: true } : {}),
          },
          data: {
            passwordHash,
            mustChangePassword: false,
            active: true,
            deactivatedAt: null,
            tokenVersion: { increment: 1 },
            ...(action.kind === 'invite' ? { emailVerifiedAt: now } : {}),
          },
        });
        if (updated.count !== 1) throw new Error('ACTION_INVALID');
        await tx.userActionToken.updateMany({
          where: { userId: action.userId, consumedAt: null, revokedAt: null, id: { not: action.id } },
          data: { revokedAt: now, deliveryStatus: 'revoked' },
        });
        return true;
      });
    } catch (error) {
      if (!(error instanceof Error) || error.message !== 'ACTION_INVALID') throw error;
    }
    if (!completed) return reply.code(400).send({ error: 'This link is invalid or has expired. Request a new one.' });
    return { message: 'Password set. You can now sign in.' };
  });

  // Authenticated routes below use the current database account, not only stale JWT claims.
  app.addHook('preHandler', async (req, reply) => {
    const routePath = req.url.split('?')[0];
    // ADMS devices cannot send browser bearer tokens. The handlers validate the
    // device serial number and accept only attendance rows, never biometrics.
    if (publicRoutes.has(routePath) || routePath.startsWith('/iclock/') ||
      (Boolean(process.env.WEB_DIST_DIR) && req.method === 'GET' && (routePath === '/' || routePath.startsWith('/assets/')))) return;

    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) return reply.code(401).send({ error: 'Missing token' });
    try {
      const payload = jwt.verify(authHeader.slice(7), JWT_SECRET) as jwt.JwtPayload;
      if (typeof payload.sub !== 'string') throw new Error('Token subject missing');
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, email: true, username: true, fullName: true, role: true, active: true, tokenVersion: true, mustChangePassword: true },
      });
      if (!user?.active || !['admin', 'hr'].includes(user.role) || Number(payload.ver ?? 0) !== user.tokenVersion) {
        return reply.code(401).send({ error: 'Account is inactive or session expired' });
      }
      (req as any).user = user;
      if (user.mustChangePassword && !['/auth/me', '/auth/change-password'].includes(routePath)) {
        return reply.code(403).send({ code: 'PASSWORD_CHANGE_REQUIRED' });
      }
    } catch {
      return reply.code(401).send({ error: 'Invalid token' });
    }
  });

  app.get('/auth/me', async (req) => (req as any).user);
}
