import prisma from '../src/prisma';

const week = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
const people = [
  ['M2-001', 'مريم حسن', '09:00', '17:00', 1200],
  ['M2-002', 'Omar Demo', '09:00', '17:00', 1200],
  ['M2-003', 'Nour Demo', '09:00', '17:00', 1200],
  ['M2-004', 'Youssef Demo', '08:00', '16:00', 1200],
  ['M2-005', 'Salma Demo', '10:00', '18:00', 1200],
  ['M2-006', 'Hana Demo', '14:00', '22:00', 1200],
  ['M2-007', 'Karim Demo', '16:00', '00:00', 1200],
  ['M2-008', 'Layla Demo', '09:00', '17:00', 1200],
] as const;

function instant(date: string, time: string, nextDay = false) {
  const [year, month, day] = date.split('-').map(Number);
  const base = new Date(Date.UTC(year, month - 1, day + (nextDay ? 1 : 0)));
  const local = `${base.toISOString().slice(0, 10)}T${time}:00+02:00`;
  return new Date(local);
}

async function main() {
  const branch = await prisma.branch.findUnique({ where: { code: 'DEFAULT' } });
  if (!branch) throw new Error('Start the single-branch API once before seeding demo data.');
  const device = await prisma.device.upsert({
    where: { serialNumber: 'SIM-MEETING2-PULL' },
    update: process.env.SIMULATOR_ENABLED === 'true' ? { model: 'ZKTeco Eco simulator', protocol: 'zkteco', ip: 'simulator', port: 4370, isSimulator: true } : {},
    create: { serialNumber: 'SIM-MEETING2-PULL', model: 'ZKTeco Eco simulator', protocol: 'zkteco', ip: process.env.SIMULATOR_ENABLED === 'true' ? 'simulator' : '192.168.1.201', port: 4370, branchId: branch.id, status: 'offline', isSimulator: process.env.SIMULATOR_ENABLED === 'true' },
  });
  let seeded = 0;
  for (let i = 0; i < people.length; i++) {
    const [employeeCode, fullName, shiftStart, shiftEnd, rateAmount] = people[i];
    const employee = await prisma.employee.upsert({
      where: { employeeCode },
      update: {},
      create: { employeeCode, fullName, department: 'Demo', jobTitle: 'Sample employee', homeBranchId: branch.id, shiftStart, shiftEnd, vacationDays: [], rateAmount, rateCurrency: 'EGP', rateUnit: 'week', deviceUserId: 9001 + i },
    });
    const pin = String(employee.deviceUserId || 9001 + i);
    if (!await prisma.devicePin.findFirst({ where: { deviceId: device.id, pin } })) await prisma.devicePin.create({ data: { deviceId: device.id, pin, employeeId: employee.id } });
    const isNight = shiftEnd <= shiftStart;
    for (let dayIndex = 0; dayIndex < week.length; dayIndex++) {
      const date = week[dayIndex];
      const absent = i === 2 && dayIndex === 1;
      const incomplete = i === 7 && dayIndex === 4;
      const late = i === 1 && dayIndex === 0;
      const earlyOut = i === 3 && dayIndex === 2;
      const overtime = i === 4 && dayIndex === 3;
      const early = i === 5 && dayIndex === 0;
      const shiftStartInstant = instant(date, shiftStart);
      const shiftEndInstant = instant(date, shiftEnd, isNight);
      const inAt = absent ? null : instant(date, shiftStart, false);
      const punchIn = inAt ? new Date(inAt.getTime() + (late ? 20 : early ? -10 : 0) * 60_000) : null;
      const punchOut = absent || incomplete ? null : new Date(shiftEndInstant.getTime() + (earlyOut ? -20 : overtime ? 60 : 0) * 60_000);
      const source = process.env.SIMULATOR_ENABLED === 'true' ? 'simulator' : 'device';
      if (punchIn) await prisma.rawPunch.createMany({ data: [{ deviceId: device.id, pin, punchedAt: punchIn, source, statusRaw: '1', verifyRaw: '1', payloadRaw: 'meeting-2 demo fixture' }], skipDuplicates: true });
      if (punchOut) await prisma.rawPunch.createMany({ data: [{ deviceId: device.id, pin, punchedAt: punchOut, source, statusRaw: '0', verifyRaw: '1', payloadRaw: 'meeting-2 demo fixture' }], skipDuplicates: true });
      await prisma.attendanceRecord.upsert({
        where: { employeeId_workDate: { employeeId: employee.id, workDate: new Date(`${date}T00:00:00.000Z`) } },
        update: {},
        create: { employeeId: employee.id, workDate: new Date(`${date}T00:00:00.000Z`), shiftStart: shiftStartInstant, shiftEnd: shiftEndInstant, punchIn, punchOut, status: absent ? 'absent' : incomplete ? 'incomplete' : late ? 'late' : earlyOut ? 'early_departure' : overtime ? 'overtime' : early ? 'early_arrival' : 'on_time', absenceNotified: false, earlyMinutes: early ? 10 : 0, lateMinutes: late ? 20 : 0, earlyOutMinutes: earlyOut ? 20 : 0, overtimeMinutes: overtime ? 60 : 0 },
      });
    }
    seeded++;
  }
  const overriddenEmployee = await prisma.employee.findUnique({ where: { employeeCode: 'M2-008' }, select: { id: true } });
  if (overriddenEmployee) await prisma.employeeRuleOverride.upsert({ where: { employeeId: overriddenEmployee.id }, update: { values: { lateArrivalRatio: 4 } }, create: { employeeId: overriddenEmployee.id, values: { lateArrivalRatio: 4 } } });
  const counter = await prisma.deviceIdentityCounter.findUnique({ where: { id: 'global' } });
  if (!counter) await prisma.deviceIdentityCounter.create({ data: { id: 'global', value: 9008 } });
  else if (counter.value < 9008) await prisma.deviceIdentityCounter.update({ where: { id: 'global' }, data: { value: 9008 } });
  console.log(`Meeting 2 demo ready: ${seeded} employees, six days of sample attendance, device ${device.serialNumber}.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
