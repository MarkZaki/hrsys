import { FastifyInstance } from 'fastify';
import prisma from '../prisma';

export async function dashboardRoutes(app: FastifyInstance) {
  app.get('/dashboard/summary', async () => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const [
      branches,
      employeeTotal,
      activeEmployees,
      inactiveEmployees,
      onLeaveEmployees,
      archivedEmployees,
      unassignedEmployees,
      hiresThisMonth,
      employeeGroups,
      deviceGroups,
    ] = await Promise.all([
      prisma.branch.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, name: true, code: true, active: true, address: true, latitude: true, longitude: true },
      }),
      prisma.employee.count(),
      prisma.employee.count({ where: { status: 'active' } }),
      prisma.employee.count({ where: { status: 'inactive' } }),
      prisma.employee.count({ where: { status: 'on_leave' } }),
      prisma.employee.count({ where: { status: 'archived' } }),
      prisma.employee.count({ where: { homeBranchId: null, status: 'active' } }),
      prisma.employee.count({ where: { hireDate: { gte: monthStart, lt: nextMonthStart } } }),
      prisma.employee.groupBy({
        by: ['homeBranchId'],
        where: { status: 'active', homeBranchId: { not: null } },
        _count: { _all: true },
      }),
      prisma.device.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);

    const activeByBranch = new Map(
      employeeGroups.map((group) => [group.homeBranchId, group._count._all]),
    );
    const deviceCount = (status: string) =>
      deviceGroups.find((group) => group.status === status)?._count._all ?? 0;

    return {
      employees: {
        total: employeeTotal,
        active: activeEmployees,
        inactive: inactiveEmployees,
        onLeave: onLeaveEmployees,
        archived: archivedEmployees,
        hiresThisMonth,
        unassigned: unassignedEmployees,
      },
      branches: {
        total: branches.length,
        active: branches.filter((branch) => branch.active).length,
        inactive: branches.filter((branch) => !branch.active).length,
        unlocated: branches.filter((branch) => branch.latitude == null || branch.longitude == null).length,
        byEmployeeCount: branches.map((branch) => ({
          id: branch.id,
          name: branch.name,
          code: branch.code,
          active: branch.active,
          address: branch.address,
          latitude: branch.latitude,
          longitude: branch.longitude,
          activeEmployees: activeByBranch.get(branch.id) ?? 0,
        })),
      },
      devices: {
        total: deviceGroups.reduce((sum, group) => sum + group._count._all, 0),
        online: deviceCount('online'),
        offline: deviceCount('offline'),
      },
    };
  });
}
