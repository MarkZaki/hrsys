import { FastifyInstance } from 'fastify';
import { Prisma } from '../generated-client';
import prisma from '../prisma';
import { createAndSendUserAction } from '../services/user-actions';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { passwordProblem } from '../services/password-policy';

const userSelection = {
  id: true,
  username: true,
  email: true,
  fullName: true,
  role: true,
  active: true,
  deactivatedAt: true,
  emailVerifiedAt: true,
  lastLoginAt: true,
  mustChangePassword: true,
  lockedUntil: true,
  createdAt: true,
  updatedAt: true,
  actionTokens: {
    orderBy: { createdAt: 'desc' as const },
    take: 10,
    select: {
      id: true,
      kind: true,
      emailSnapshot: true,
      deliveryStatus: true,
      expiresAt: true,
      sentAt: true,
      consumedAt: true,
      revokedAt: true,
      createdAt: true,
    },
  },
};

const normalizeEmail = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
};

const normalizeRole = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const role = value.trim().toLowerCase();
  return role === 'admin' || role === 'hr' ? role : null;
};

function statusOf(user: { active: boolean; deactivatedAt: Date | null }) {
  if (user.deactivatedAt) return 'deactivated';
  return user.active ? 'active' : 'invited';
}

async function uniqueUsername(email: string, desired?: unknown, exceptId?: string) {
  const cleanDesired = typeof desired === 'string' ? desired.trim().toLowerCase() : '';
  const base = (cleanDesired || email.split('@')[0].replace(/[^a-z0-9._-]/g, '') || 'user').slice(0, 50);
  let candidate = base;
  let suffix = 1;
  while (true) {
    const existing = await prisma.user.findUnique({ where: { username: candidate }, select: { id: true } });
    if (!existing || existing.id === exceptId) return candidate;
    suffix += 1;
    candidate = `${base.slice(0, 45)}${suffix}`;
  }
}

async function ensureAdminRemains(client: Prisma.TransactionClient, current: { role: string; active: boolean; deactivatedAt: Date | null }, nextRole: string, nextActive: boolean) {
  if (current.role === 'admin' && current.active && !current.deactivatedAt && (nextRole !== 'admin' || !nextActive)) {
    const count = await client.user.count({ where: { role: 'admin', active: true, deactivatedAt: null } });
    if (count <= 1) throw new Error('LAST_ACTIVE_ADMIN');
  }
}

async function sendInvite(user: { id: string; email: string | null; fullName: string }, actorId: string) {
  if (!user.email) return null;
  try {
    return await createAndSendUserAction({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      kind: 'invite',
      createdById: actorId,
    });
  } catch (error) {
    return { deliveryStatus: 'failed', error: error instanceof Error ? error.message : 'Email delivery failed' };
  }
}

export async function userRoutes(app: FastifyInstance) {
  app.addHook('preHandler', async (req, reply) => {
    if ((req as any).user?.role !== 'admin') {
      return reply.code(403).send({ error: 'Administrator access required' });
    }
  });

  app.get('/', async (req) => {
    const query = req.query as { page?: string; pageSize?: string };
    const page = Math.max(1, Number.parseInt(query.page || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(query.pageSize || '25', 10) || 25));
    const [users, total] = await prisma.$transaction([
      prisma.user.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * pageSize, take: pageSize, select: userSelection }),
      prisma.user.count(),
    ]);
    return { items: users.map((user) => ({ ...user, status: statusOf(user) })), total, page, pageSize };
  });

  app.get('/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const user = await prisma.user.findUnique({ where: { id }, select: userSelection });
    if (!user) return reply.code(404).send({ error: 'User not found' });
    return { ...user, status: statusOf(user) };
  });

  app.post('/', async (req, reply) => {
    const body = req.body as { fullName?: string; email?: string; username?: string; role?: string };
    const fullName = body.fullName?.trim();
    const email = normalizeEmail(body.email);
    const role = body.role === undefined ? 'hr' : normalizeRole(body.role);
    if (!fullName || !email || !role) return reply.code(400).send({ error: 'Name, valid email, and a supported role are required' });

    const username = await uniqueUsername(email, body.username);
    const actorId = (req as any).user.id as string;
    try {
      const user = await prisma.user.create({
        data: {
          fullName,
          email,
          username,
          role,
          active: false,
          passwordHash: null,
        },
        select: userSelection,
      });
      const invitation = await sendInvite(user, actorId);
      return reply.code(201).send({ ...user, status: statusOf(user), invitation });
    } catch (error: any) {
      if (error?.code === 'P2002') return reply.code(409).send({ error: 'Email or username is already in use' });
      throw error;
    }
  });

  app.put('/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = req.body as { fullName?: string; email?: string; username?: string; role?: string };
    const fullName = body.fullName?.trim();
    const email = normalizeEmail(body.email);
    const role = normalizeRole(body.role);
    if (!fullName || !email || !role) return reply.code(400).send({ error: 'Name, valid email, and a supported role are required' });
    const username = await uniqueUsername(email, body.username, id);
    let emailChanged = false;
    try {
      const user = await prisma.$transaction(async (tx) => {
        const current = await tx.user.findUnique({ where: { id } });
        if (!current) throw new Error('USER_NOT_FOUND');
        emailChanged = email !== current.email;
        await ensureAdminRemains(tx, current, role, current.active);
        return tx.user.update({
          where: { id },
          data: {
            fullName,
            email,
            username,
            role,
            ...(emailChanged ? { emailVerifiedAt: null } : {}),
            ...(role !== current.role && !emailChanged ? { tokenVersion: { increment: 1 } } : {}),
          },
          select: userSelection,
        });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      const invitation = emailChanged ? await sendInvite(user, (req as any).user.id) : null;
      return { ...user, status: statusOf(user), invitation };
    } catch (error: any) {
      if (error?.code === 'P2002') return reply.code(409).send({ error: 'Email or username is already in use' });
      if (error?.code === 'P2034') return reply.code(409).send({ error: 'This account changed concurrently. Refresh the user list and try again.' });
      if (error?.message === 'USER_NOT_FOUND') return reply.code(404).send({ error: 'User not found' });
      if (error?.message === 'LAST_ACTIVE_ADMIN') return reply.code(409).send({ error: 'At least one active admin must remain' });
      throw error;
    }
  });

  // Deactivation is reversible and preserves the account's audit history.
  app.delete('/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const actorId = (req as any).user.id as string;
    if (id === actorId) return reply.code(409).send({ error: 'You cannot deactivate your own account' });
    const now = new Date();
    let updated;
    try {
      updated = await prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({ where: { id } });
        if (!user) throw new Error('USER_NOT_FOUND');
        await ensureAdminRemains(tx, user, user.role, false);
        const result = await tx.user.update({ where: { id }, data: { active: false, deactivatedAt: now, tokenVersion: { increment: 1 } }, select: userSelection });
        await tx.userActionToken.updateMany({ where: { userId: id, consumedAt: null, revokedAt: null }, data: { revokedAt: now, deliveryStatus: 'revoked' } });
        return result;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error: any) {
      if (error?.message === 'USER_NOT_FOUND') return reply.code(404).send({ error: 'User not found' });
      if (error?.message === 'LAST_ACTIVE_ADMIN' || error?.code === 'P2034') return reply.code(409).send({ error: 'At least one active admin must remain' });
      throw error;
    }
    return { ...updated, status: statusOf(updated) };
  });

  app.patch('/:id/activate', async (req, reply) => {
    const { id } = req.params as { id: string };
    const current = await prisma.user.findUnique({ where: { id } });
    if (!current) return reply.code(404).send({ error: 'User not found' });
    if (!current.passwordHash || !current.emailVerifiedAt) {
      return reply.code(409).send({ error: 'This user has not completed setup. Resend the invitation instead.' });
    }
    const updated = await prisma.user.update({ where: { id }, data: { active: true, deactivatedAt: null, tokenVersion: { increment: 1 } }, select: userSelection });
    return { ...updated, status: statusOf(updated) };
  });

  app.post('/:id/invite', async (req, reply) => {
    const { id } = req.params as { id: string };
    const user = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true, fullName: true, passwordHash: true, emailVerifiedAt: true, deactivatedAt: true } });
    if (!user) return reply.code(404).send({ error: 'User not found' });
    if (!user.email) return reply.code(409).send({ error: 'Add an email before inviting this user' });
    if (user.deactivatedAt) return reply.code(409).send({ error: 'Reactivate this account before inviting the user' });
    if (user.passwordHash && user.emailVerifiedAt) return reply.code(409).send({ error: 'This account is already set up. Send a password reset instead.' });
    const invitation = await sendInvite(user, (req as any).user.id);
    if (invitation?.deliveryStatus === 'failed') return reply.code(502).send({ error: ('error' in invitation && invitation.error) || 'Invitation email could not be sent' });
    return { message: 'Invitation sent', invitation };
  });

  app.post('/:id/reset-password', async (req, reply) => {
    const { id } = req.params as { id: string };
    const user = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true, fullName: true, active: true, deactivatedAt: true, emailVerifiedAt: true } });
    if (!user) return reply.code(404).send({ error: 'User not found' });
    if (!user.email) return reply.code(409).send({ error: 'Add an email before sending a password reset' });
    if (!user.active || user.deactivatedAt) return reply.code(409).send({ error: 'Reactivate this account before resetting its password' });
    if (!user.emailVerifiedAt) return reply.code(409).send({ error: 'Verify this email with the invitation link before sending password resets' });
    const reset = await createAndSendUserAction({ userId: user.id, email: user.email, fullName: user.fullName, kind: 'password_reset', createdById: (req as any).user.id });
    return { message: 'Password reset email sent', reset };
  });

  app.post('/:id/set-temporary-password', async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = req.body as { password?: string };
    const user = await prisma.user.findUnique({ where: { id }, select: { id: true, username: true, active: true, deactivatedAt: true } });
    if (!user) return reply.code(404).send({ code: 'USER_NOT_FOUND' });
    if (!user.active || user.deactivatedAt) return reply.code(409).send({ code: 'USER_INACTIVE' });
    const password = body.password || randomBytes(18).toString('base64url');
    const issue = passwordProblem(password, user.username);
    if (issue) return reply.code(400).send({ code: `PASSWORD_${issue.toUpperCase()}` });
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 12), mustChangePassword: true, tokenVersion: { increment: 1 }, failedLoginCount: 0, lockedUntil: null } });
      await tx.passwordAudit.create({ data: { userId: id, actorId: (req as any).user.id, source: 'admin_reset' } });
    });
    return { reset: true, temporaryPassword: password };
  });

  app.post('/:id/unlock', async (req, reply) => {
    const { id } = req.params as { id: string };
    const result = await prisma.user.updateMany({ where: { id }, data: { failedLoginCount: 0, lockedUntil: null } });
    if (!result.count) return reply.code(404).send({ code: 'USER_NOT_FOUND' });
    return { unlocked: true };
  });
}
