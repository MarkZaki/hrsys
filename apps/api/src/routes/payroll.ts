import { FastifyInstance } from 'fastify';
import prisma from '../prisma';

// Weekly equivalents use a standard 40-hour, 5-day work week and 52-week year.
function weeklyRate(amount: number, unit: string): number {
  switch (unit) {
    case 'hour': return amount * 40;
    case 'day': return amount * 5;
    case 'month': return amount * 12 / 52;
    case 'week':
    default: return amount;
  }
}

export async function payrollRoutes(app: FastifyInstance) {
  app.get('/payroll/weekly', async () => {
    const employees = await prisma.employee.findMany({
      where: { status: 'active' },
      include: { branch: true },
      orderBy: [{ fullName: 'asc' }],
    });

    const rows = employees.map((employee) => ({
      id: employee.id,
      employeeCode: employee.employeeCode,
      fullName: employee.fullName,
      department: employee.department,
      jobTitle: employee.jobTitle,
      branch: employee.branch?.name ?? null,
      rateAmount: employee.rateAmount,
      rateUnit: employee.rateUnit,
      rateCurrency: employee.rateCurrency,
      weeklyAmount: Math.round(weeklyRate(employee.rateAmount, employee.rateUnit) * 100) / 100,
    }));

    const totals = new Map<string, number>();
    for (const row of rows) totals.set(row.rateCurrency, (totals.get(row.rateCurrency) ?? 0) + row.weeklyAmount);

    return {
      employees: rows,
      employeeCount: rows.length,
      totalsByCurrency: [...totals].map(([currency, amount]) => ({
        currency,
        amount: Math.round(amount * 100) / 100,
      })),
      assumptions: { hoursPerWeek: 40, workDaysPerWeek: 5, weeksPerYear: 52 },
    };
  });
}
