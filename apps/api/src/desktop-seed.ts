import bcrypt from 'bcryptjs';
import prisma from './prisma';

async function seedFirstAdmin() {
  const username = (process.env.SEED_ADMIN_USERNAME || 'hradmin').trim();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 12) throw new Error('A generated administrator password of at least 12 characters is required.');
  const existing = await prisma.user.findUnique({ where: { username } });
  const passwordHash = await bcrypt.hash(password, 12);
  if (!existing) {
    await prisma.user.create({ data: { username, passwordHash, role: 'admin', active: true } });
  } else if (process.env.SEED_RESET_PASSWORD === 'true') {
    await prisma.user.update({ where: { username }, data: { passwordHash, role: 'admin', active: true, deactivatedAt: null } });
  }
}

seedFirstAdmin().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
