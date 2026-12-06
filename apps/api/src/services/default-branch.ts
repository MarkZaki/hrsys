import prisma from '../prisma';

/** Stable implicit branch for single-branch deployments; existing branches are retained. */
export async function ensureDefaultBranch() {
  const code = process.env.DEFAULT_BRANCH_CODE || 'DEFAULT';
  return prisma.branch.upsert({
    where: { code },
    update: {},
    create: {
      name: process.env.DEFAULT_BRANCH_NAME || 'Main Office',
      code,
      timezone: process.env.DEFAULT_BRANCH_TIMEZONE || 'Africa/Cairo',
      active: true,
    },
  });
}
