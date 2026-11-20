import prisma from '../src/prisma';

const branches = [
  { code: 'DEMO-ZAM', name: 'Zamalek Branch', address: 'Zamalek, Cairo, Egypt', latitude: 30.0618, longitude: 31.2194, active: true },
  { code: 'DEMO-DOK', name: 'Dokki Branch', address: 'Dokki, Giza, Egypt', latitude: 30.0381, longitude: 31.2122, active: true },
  { code: 'DEMO-NC', name: 'New Cairo Headquarters', address: 'New Cairo, Cairo, Egypt', latitude: 30.0131, longitude: 31.4439, active: true },
  { code: 'DEMO-MAA', name: 'Maadi Operations', address: 'Maadi, Cairo, Egypt', latitude: 29.9602, longitude: 31.2569, active: true },
  { code: 'DEMO-NAS', name: 'Nasr City Support', address: 'Nasr City, Cairo, Egypt', latitude: 30.0527, longitude: 31.3656, active: true },
  { code: 'DEMO-HEL', name: 'Heliopolis Sales', address: 'Heliopolis, Cairo, Egypt', latitude: 30.0914, longitude: 31.3260, active: true },
  { code: 'DEMO-SZ', name: 'Sheikh Zayed Studio', address: 'Sheikh Zayed City, Giza, Egypt', latitude: 30.0183, longitude: 30.9754, active: false },
];

const employees: Array<[string, string, string, string, string, string, string, number, string, string]> = [
  ['Mariam Hassan', 'mariam.hassan', 'People Operations', 'HR Partner', 'DEMO-NC', 'active', 'full_time', 42000, 'EGP', 'month'],
  ['Omar Adel', 'omar.adel', 'Engineering', 'Engineering Lead', 'DEMO-NC', 'active', 'full_time', 78000, 'EGP', 'month'],
  ['Nour Khaled', 'nour.khaled', 'Finance', 'Finance Analyst', 'DEMO-NC', 'active', 'full_time', 39000, 'EGP', 'month'],
  ['Youssef Samir', 'youssef.samir', 'Engineering', 'Frontend Engineer', 'DEMO-NC', 'active', 'full_time', 58000, 'EGP', 'month'],
  ['Salma Nabil', 'salma.nabil', 'Engineering', 'Backend Engineer', 'DEMO-NC', 'active', 'full_time', 61000, 'EGP', 'month'],
  ['Hana Mostafa', 'hana.mostafa', 'People Operations', 'Recruiter', 'DEMO-ZAM', 'active', 'full_time', 34000, 'EGP', 'month'],
  ['Karim Tarek', 'karim.tarek', 'Customer Success', 'Account Manager', 'DEMO-ZAM', 'active', 'full_time', 44000, 'EGP', 'month'],
  ['Layla Fawzy', 'layla.fawzy', 'Marketing', 'Content Designer', 'DEMO-ZAM', 'active', 'full_time', 36000, 'EGP', 'month'],
  ['Ziad Mahmoud', 'ziad.mahmoud', 'Customer Success', 'Support Specialist', 'DEMO-DOK', 'active', 'full_time', 28000, 'EGP', 'month'],
  ['Farah Ashraf', 'farah.ashraf', 'Customer Success', 'Support Specialist', 'DEMO-DOK', 'active', 'full_time', 27500, 'EGP', 'month'],
  ['Adam Hany', 'adam.hany', 'Finance', 'Payroll Specialist', 'DEMO-DOK', 'active', 'full_time', 33500, 'EGP', 'month'],
  ['Dina Amr', 'dina.amr', 'Sales', 'Sales Manager', 'DEMO-HEL', 'active', 'full_time', 52000, 'EGP', 'month'],
  ['Seif Wael', 'seif.wael', 'Sales', 'Sales Executive', 'DEMO-HEL', 'active', 'full_time', 31000, 'EGP', 'month'],
  ['Jana Sherif', 'jana.sherif', 'Sales', 'Sales Coordinator', 'DEMO-HEL', 'active', 'full_time', 29500, 'EGP', 'month'],
  ['Amir Hossam', 'amir.hossam', 'Operations', 'Operations Manager', 'DEMO-MAA', 'active', 'full_time', 49000, 'EGP', 'month'],
  ['Mona Essam', 'mona.essam', 'Operations', 'Office Administrator', 'DEMO-MAA', 'active', 'full_time', 27000, 'EGP', 'month'],
  ['Tamer Fathi', 'tamer.fathi', 'Facilities', 'Facilities Technician', 'DEMO-MAA', 'active', 'full_time', 180, 'EGP', 'hour'],
  ['Rana Emad', 'rana.emad', 'Customer Success', 'Customer Care Lead', 'DEMO-NAS', 'active', 'full_time', 41000, 'EGP', 'month'],
  ['Bassem Atef', 'bassem.atef', 'Customer Success', 'Customer Care Specialist', 'DEMO-NAS', 'active', 'full_time', 26500, 'EGP', 'month'],
  ['Nada Rami', 'nada.rami', 'IT', 'IT Support Engineer', 'DEMO-NAS', 'active', 'full_time', 33000, 'EGP', 'month'],
  ['Fady Nader', 'fady.nader', 'Engineering', 'QA Engineer', 'DEMO-NC', 'on_leave', 'full_time', 48000, 'EGP', 'month'],
  ['Aya Magdy', 'aya.magdy', 'Finance', 'Senior Accountant', 'DEMO-DOK', 'on_leave', 'full_time', 45500, 'EGP', 'month'],
  ['Hussein Reda', 'hussein.reda', 'Marketing', 'Campaign Consultant', 'DEMO-ZAM', 'inactive', 'contract', 900, 'USD', 'day'],
  ['Rania Sherif', 'rania.sherif', 'People Operations', 'HR Coordinator', 'DEMO-HEL', 'inactive', 'part_time', 16000, 'EGP', 'month'],
  ['Peter Wagih', 'peter.wagih', 'Engineering', 'Product Consultant', 'DEMO-SZ', 'active', 'contract', 3200, 'USD', 'month'],
  ['Laila Nasser', 'laila.nasser', 'Operations', 'Project Manager', 'DEMO-SZ', 'active', 'full_time', 12500, 'SAR', 'month'],
  ['Mostafa Said', 'mostafa.said', 'Facilities', 'Facilities Coordinator', 'DEMO-MAA', 'archived', 'full_time', 24000, 'EGP', 'month'],
  ['Nada Younis', 'nada.younis', 'Engineering', 'Software Intern', 'DEMO-NC', 'active', 'intern', 8500, 'EGP', 'month'],
];

const devices = [
  ['DEMO-CLK-001', 'ZKTeco SpeedFace V5L', 'v3.2.1', 'DEMO-NC', 'online'],
  ['DEMO-CLK-002', 'ZKTeco iClock 680', 'v2.8.0', 'DEMO-ZAM', 'online'],
  ['DEMO-CLK-003', 'Hikvision MinMoe', 'v1.7.4', 'DEMO-DOK', 'offline'],
  ['DEMO-CLK-004', 'ZKTeco K40 Pro', 'v4.0.2', 'DEMO-HEL', 'online'],
  ['DEMO-CLK-005', 'Anviz FaceDeep 3', 'v1.9.3', 'DEMO-MAA', 'online'],
  ['DEMO-CLK-006', 'ZKTeco MB20', 'v2.1.0', 'DEMO-NAS', 'offline'],
  ['DEMO-CLK-007', 'Hikvision MinMoe', 'v1.7.4', 'DEMO-SZ', 'offline'],
] as const;

function toWeeklyRate(amount: number, unit: string): number {
  if (unit === 'hour') return amount * 40;
  if (unit === 'day') return amount * 5;
  if (unit === 'month') return amount * 12 / 52;
  return amount;
}

async function main() {
  const branchIds = new Map<string, string>();
  let createdBranches = 0;
  let adoptedBranches = 0;
  let mergedDuplicateBranches = 0;
  let createdEmployees = 0;

  for (const branch of branches) {
    const existingByCode = await prisma.branch.findUnique({ where: { code: branch.code } });
    const existingByName = await prisma.branch.findFirst({
      where: { name: { equals: branch.name, mode: 'insensitive' }, code: { not: branch.code } },
    });
    let record: NonNullable<typeof existingByCode>;

    if (existingByName) {
      record = existingByName;
      if (record.latitude == null || record.longitude == null) {
        record = await prisma.branch.update({
          where: { id: record.id },
          data: {
            latitude: branch.latitude,
            longitude: branch.longitude,
            address: record.address || branch.address,
          },
        });
      }
      adoptedBranches += 1;

      if (existingByCode && existingByCode.id !== record.id) {
        await prisma.employee.updateMany({ where: { homeBranchId: existingByCode.id }, data: { homeBranchId: record.id } });
        await prisma.device.updateMany({ where: { branchId: existingByCode.id }, data: { branchId: record.id } });
        await prisma.branch.delete({ where: { id: existingByCode.id } });
        mergedDuplicateBranches += 1;
      }
    } else if (existingByCode) {
      record = existingByCode;
    } else {
      record = await prisma.branch.create({ data: { ...branch, timezone: 'Africa/Cairo' } });
      createdBranches += 1;
    }

    branchIds.set(branch.code, record.id);
  }

  const now = new Date();
  for (const [index, row] of employees.entries()) {
    const [fullName, username, department, jobTitle, branchCode, status, employmentType, rateAmount, rateCurrency, rateUnit] = row;
    const employeeCode = `DEMO-${String(index + 1).padStart(4, '0')}`;
    const existing = await prisma.employee.findUnique({ where: { employeeCode }, select: { id: true } });
    const weeklyAmount = Math.round(toWeeklyRate(rateAmount, rateUnit) * 100) / 100;
    const shifts = [['08:00', '16:00'], ['09:00', '17:00'], ['10:00', '18:00'], ['14:00', '22:00'], ['16:00', '00:00']];
    const [shiftStart, shiftEnd] = shifts[index % shifts.length];
    const vacationDays = index % 3 === 0 ? ['fri', 'sat'] : index % 5 === 0 ? ['sun'] : [];
    if (existing) {
      // Bring older demo records to weekly pay and refresh their sample schedules.
      const existingPay = await prisma.employee.findUnique({ where: { id: existing.id }, select: { rateUnit: true } });
      await prisma.employee.update({
        where: { id: existing.id },
        data: {
          rateAmount: existingPay?.rateUnit === 'week' ? undefined : weeklyAmount,
          rateUnit: 'week',
          shiftStart,
          shiftEnd,
          vacationDays,
        },
      });
      continue;
    }

    const recentHire = index < 5;
    const hireDate = recentHire
      ? new Date(now.getFullYear(), now.getMonth(), index + 2)
      : new Date(2021 + (index % 5), (index * 2) % 12, 3 + (index % 24));
    await prisma.employee.create({
      data: {
        employeeCode,
        fullName,
        email: `${username}@example.test`,
        dateOfBirth: new Date(1982 + (index % 17), index % 12, 4 + (index % 24)),
        hireDate,
        homeBranchId: branchIds.get(branchCode)!,
        jobTitle,
        department,
        employmentType,
        status,
        rateAmount: weeklyAmount,
        rateCurrency,
        rateUnit: 'week',
        shiftStart,
        shiftEnd,
        vacationDays,
      },
    });
    createdEmployees += 1;
  }

  let createdDevices = 0;
  for (const [index, [serialNumber, model, firmware, branchCode, status]] of devices.entries()) {
    const existing = await prisma.device.findUnique({ where: { serialNumber }, select: { id: true } });
    if (existing) continue;
    await prisma.device.create({
      data: {
        serialNumber,
        model,
        firmware,
        protocol: 'adms',
        branchId: branchIds.get(branchCode)!,
        status,
        lastSeenAt: status === 'online' ? new Date(Date.now() - (index + 1) * 60 * 60 * 1000) : null,
        lastIp: status === 'online' ? `192.168.10.${40 + index}` : null,
      },
    });
    createdDevices += 1;
  }

  console.log(`Demo seed complete: ${createdBranches} branches, ${createdEmployees} employees, and ${createdDevices} devices added; ${adoptedBranches} existing branches reused; ${mergedDuplicateBranches} duplicate demo branches merged.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
