import { FastifyInstance } from 'fastify';
import { randomBytes } from 'node:crypto';
import prisma from '../prisma';
import { ensureDefaultBranch } from '../services/default-branch';

export async function employeeRoutes(app: FastifyInstance) {
  // List employees
  app.get('/employees', async () => {
    return prisma.employee.findMany({ include: { branch: true } });
  });

  // Get employee by ID
  app.get('/employees/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const emp = await prisma.employee.findUnique({ where: { id }, include: { branch: true } });
    if (!emp) return reply.code(404).send({ error: 'Employee not found' });
    return emp;
  });

  // Create employee
  app.post('/employees', async (req, reply) => {
    const data = req.body as {
      fullName: string;
      email?: string;
      phone?: string;
      nationalId?: string;
      dateOfBirth?: string;
      hireDate?: string;
      homeBranchId?: string;
      jobTitle?: string;
      department?: string;
      address?: string;
      employmentType?: string;
      shiftStart?: string;
      shiftEnd?: string;
      vacationDays?: string[];
      rateAmount?: number;
      rateUnit?: 'week' | 'hour' | 'day' | 'month';
      rateCurrency?: string;
    };
    if (data.rateUnit && !['week', 'hour', 'day', 'month'].includes(data.rateUnit)) {
      return reply.code(400).send({ error: 'Invalid pay rate unit.' });
    }
    const scheduleError = validateSchedule(data.shiftStart, data.shiftEnd, data.vacationDays);
    if (scheduleError) return reply.code(400).send({ error: scheduleError });
    const employeeCode = `EMP-${randomBytes(6).toString('hex').toUpperCase()}`;
    const homeBranchId = process.env.MULTI_BRANCH_ENABLED === 'true' ? data.homeBranchId : (await ensureDefaultBranch()).id;
    const emp = await prisma.employee.create({
      data: {
        ...data,
        homeBranchId,
        employeeCode,
        email: data.email?.trim().toLowerCase() || null,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
        hireDate: data.hireDate ? new Date(data.hireDate) : undefined,
      },
    });
    return reply.code(201).send(emp);
  });

  // Update employee
  app.put('/employees/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const data = req.body as Partial<{
      fullName: string;
      email: string | null;
      phone: string;
      nationalId: string;
      dateOfBirth: string | null;
      hireDate: string;
      homeBranchId: string;
      jobTitle: string;
      department: string;
      address: string;
      employmentType: string;
      shiftStart: string;
      shiftEnd: string;
      vacationDays: string[];
      rateAmount: number;
      rateUnit: 'week' | 'hour' | 'day' | 'month';
      rateCurrency: string;
      status: string;
    }>;
    const allowedStatuses = ['active', 'inactive', 'on_leave', 'archived'];
    if (data.status && !allowedStatuses.includes(data.status)) {
      return reply.code(400).send({ error: 'Invalid employee status.' });
    }
    if (data.rateUnit && !['week', 'hour', 'day', 'month'].includes(data.rateUnit)) {
      return reply.code(400).send({ error: 'Invalid pay rate unit.' });
    }
    const scheduleError = validateSchedule(data.shiftStart, data.shiftEnd, data.vacationDays);
    if (scheduleError) return reply.code(400).send({ error: scheduleError });
    const updated = await prisma.employee.update({
      where: { id },
      data: {
        ...data,
        email: data.email === undefined ? undefined : data.email?.trim().toLowerCase() || null,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : data.dateOfBirth,
        hireDate: data.hireDate ? new Date(data.hireDate) : undefined,
      },
    });
    return updated;
  });

  // Soft‑delete (archive) employee
  app.delete('/employees/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const archived = await prisma.employee.update({
      where: { id },
      data: { status: 'archived' },
    });
    return archived;
  });
}

function validateSchedule(start?: string, end?: string, vacationDays?: string[]): string | null {
  const validTime = (value?: string) => value === undefined || /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  if (!validTime(start) || !validTime(end)) return 'Shift hours must use HH:mm in 24-hour time.';
  if (start !== undefined && end !== undefined && start === end) return 'Shift start and end cannot be the same.';
  if (vacationDays !== undefined && (!Array.isArray(vacationDays) || vacationDays.some((day) => !days.includes(day)))) {
    return 'Vacation days must be valid weekday values.';
  }
  return null;
}
