import bcrypt from 'bcryptjs';
import prisma from './prisma';

async function seedFirstAdmin() {
  const username = (process.env.SEED_ADMIN_USERNAME || 'hradmin').trim();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 12) throw new Error('A generated administrator password of at least 12 characters is required.');
  const existing = await prisma.user.findUnique({ where: { username } });
  if (!existing) {
    await prisma.user.create({ data: { username, passwordHash: await bcrypt.hash(password, 12), role: 'admin', active: true } });
  }
}

seedFirstAdmin().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
