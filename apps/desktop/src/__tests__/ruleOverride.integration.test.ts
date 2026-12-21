import axios from 'axios';
import { afterAll, describe, expect, it } from 'vitest';
import prisma from '../../../api/src/prisma';

const base = process.env.API_BASE || `${process.env.WEB_BASE || 'http://127.0.0.1:5173'}/api`;
const username = process.env.SEED_ADMIN_USERNAME;
const password = process.env.SEED_ADMIN_PASSWORD;

describe.skipIf(!process.env.DATABASE_URL || !username || !password)('employee rule override persistence', () => {
  afterAll(async () => { await prisma.$disconnect(); });

  it('persists edits and inheritance through the authenticated API', async () => {
    const employee = await prisma.employee.create({ data: { employeeCode: `rule-test-${Date.now()}`, fullName: 'Rule Persistence Test' } });
    try {
      const login = await axios.post(`${base}/auth/login`, { username, password });
      const auth = { headers: { Authorization: `Bearer ${login.data.token}` } };
      await axios.put(`${base}/rules/employees/${employee.id}`, { overrides: { lateArrivalRatio: 0, overtimeMultiplier: 2 } }, auth);
      const saved = await axios.get(`${base}/rules/employees/${employee.id}`, auth);
      expect(saved.data.overrides).toMatchObject({ lateArrivalRatio: 0, overtimeMultiplier: 2 });
      expect(saved.data.effective).toMatchObject({ lateArrivalRatio: 0, overtimeMultiplier: 2 });

      await axios.put(`${base}/rules/employees/${employee.id}`, { overrides: { lateArrivalRatio: null } }, auth);
      const inherited = await axios.get(`${base}/rules/employees/${employee.id}`, auth);
      expect(inherited.data.overrides).not.toHaveProperty('lateArrivalRatio');
      expect(inherited.data.effective.lateArrivalRatio).toBe(inherited.data.global.lateArrivalRatio);
      expect(inherited.data.overrides.overtimeMultiplier).toBe(2);
    } finally {
      await prisma.employee.delete({ where: { id: employee.id } });
    }
  });
});
