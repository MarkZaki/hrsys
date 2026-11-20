import bcrypt from 'bcryptjs';
import prisma from '../src/prisma';

async function main() {
  const username = (process.env.SEED_ADMIN_USERNAME || 'hradmin').trim();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const checkOnly = process.argv.includes('--check');

  const existing = await prisma.user.findUnique({ where: { username } });
  if (checkOnly) {
    console.log(JSON.stringify({ username, exists: Boolean(existing), active: existing?.active ?? false }));
    return;
  }
  if (existing) {
    console.log(`Admin account already exists: ${username}`);
    return;
  }

  if (!password) {
    throw new Error('Set SEED_ADMIN_PASSWORD before seeding.');
  }
  if (password.length < 12) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 12 characters long.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({
    data: { username, passwordHash, role: 'admin', active: true },
  });

  console.log(`Seeded admin account: ${username}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
