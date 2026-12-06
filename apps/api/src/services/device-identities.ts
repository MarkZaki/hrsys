import prisma from '../prisma';

export async function ensureDeviceUserIds() {
  await prisma.$transaction(async (tx) => {
    const max = await tx.employee.aggregate({ _max: { deviceUserId: true } });
    const current = await tx.deviceIdentityCounter.findUnique({ where: { id: 'global' } });
    if (!current) await tx.deviceIdentityCounter.create({ data: { id: 'global', value: max._max.deviceUserId || 0 } });
    else if (current.value < (max._max.deviceUserId || 0)) await tx.deviceIdentityCounter.update({ where: { id: 'global' }, data: { value: max._max.deviceUserId || 0 } });
    let next = (await tx.deviceIdentityCounter.findUniqueOrThrow({ where: { id: 'global' } })).value;
    const missing = await tx.employee.findMany({ where: { deviceUserId: null }, orderBy: { employeeCode: 'asc' }, select: { id: true } });
    for (const employee of missing) { next += 1; await tx.employee.update({ where: { id: employee.id }, data: { deviceUserId: next } }); }
    if (missing.length) await tx.deviceIdentityCounter.update({ where: { id: 'global' }, data: { value: next } });
  });
}
