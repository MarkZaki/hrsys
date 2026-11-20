import { createHash, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import prisma from '../prisma';

export type UserActionKind = 'invite' | 'password_reset';
export type EmailDeliveryStatus = 'sent' | 'logged' | 'failed' | 'revoked' | 'confirmed' | 'expired';

const transport = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    })
  : null;

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character] as string));

export const hashActionToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

export async function createAndSendUserAction(input: {
  userId: string;
  email: string;
  fullName: string;
  kind: UserActionKind;
  createdById?: string;
}) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (input.kind === 'invite' ? 24 : 1) * 60 * 60 * 1000);

  await prisma.userActionToken.updateMany({
    where: { userId: input.userId, consumedAt: null, revokedAt: null },
    data: { revokedAt: now, deliveryStatus: 'revoked' },
  });

  const rawToken = randomBytes(32).toString('base64url');
  const record = await prisma.userActionToken.create({
    data: {
      userId: input.userId,
      createdById: input.createdById,
      emailSnapshot: input.email,
      tokenHash: hashActionToken(rawToken),
      kind: input.kind,
      expiresAt,
      deliveryStatus: 'pending',
    },
  });

  const configuredBaseUrl = process.env.APP_BASE_URL?.trim();
  if (process.env.NODE_ENV === 'production' && !configuredBaseUrl) {
    throw new Error('APP_BASE_URL must be configured to send account emails in production.');
  }
  const baseUrl = (configuredBaseUrl || 'http://127.0.0.1:5173').replace(/\/$/, '');
  const link = `${baseUrl}/set-password?token=${encodeURIComponent(rawToken)}`;
  const isInvite = input.kind === 'invite';
  const subject = isInvite ? 'Your HR System account' : 'Reset your HR System password';
  const greeting = escapeHtml(input.fullName || input.email);
  const heading = isInvite ? 'Set up your account' : 'Reset your password';
  const action = isInvite ? 'Set password' : 'Choose a new password';
  const text = `Hello ${input.fullName || input.email},\n\n${heading}: ${link}\n\nThis link expires in ${isInvite ? '24 hours' : '1 hour'} and can only be used once.`;

  try {
    let deliveryStatus: EmailDeliveryStatus = 'sent';
    if (transport) {
      await transport.sendMail({
        from: process.env.SMTP_FROM || 'HR System <no-reply@localhost>',
        to: input.email,
        subject,
        text,
        html: `<p>Hello ${greeting},</p><p>${heading} using the secure link below.</p><p><a href="${link}">${action}</a></p><p>This link expires in ${isInvite ? '24 hours' : '1 hour'} and can only be used once.</p>`,
      });
    } else if (process.env.NODE_ENV === 'production') {
      throw new Error('SMTP_HOST must be configured to send account emails in production.');
    } else {
      deliveryStatus = 'logged';
      console.info(`[development email] ${subject} to ${input.email}: ${link}`);
    }

    return await prisma.userActionToken.update({
      where: { id: record.id },
      data: { deliveryStatus, sentAt: new Date() },
      select: { id: true, kind: true, deliveryStatus: true, sentAt: true, expiresAt: true, createdAt: true },
    });
  } catch (error) {
    await prisma.userActionToken.update({
      where: { id: record.id },
      data: { deliveryStatus: 'failed' },
    });
    throw error;
  }
}
