import { FastifyInstance } from 'fastify';
import prisma from '../prisma';

const weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function branchClock(timezone: string, now: Date) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    const weekdayIndex = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(values.weekday);
    const hour = Number(values.hour);
    const minute = Number(values.minute);
    return {
      weekday: weekdays[weekdayIndex < 0 ? 0 : weekdayIndex],
      minuteOfDay: hour * 60 + minute,
      localTime: `${values.hour}:${values.minute}`,
    };
  } catch {
    const utc = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
    const values = Object.fromEntries(utc.map(({ type, value }) => [type, value]));
    const weekdayIndex = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(values.weekday);
    return { weekday: weekdays[weekdayIndex < 0 ? 0 : weekdayIndex], minuteOfDay: Number(values.hour) * 60 + Number(values.minute), localTime: `${values.hour}:${values.minute}` };
  }
}

function minutes(time: string) {
  const [hours, mins] = time.split(':').map(Number);
  return hours * 60 + mins;
}

export async function coverageRoutes(app: FastifyInstance) {
  app.get('/dashboard/branch-coverage', async () => {
    const now = new Date();
    const branches = await prisma.branch.findMany({
      orderBy: { name: 'asc' },
      include: {
        employees: {
          where: { status: 'active' },
          orderBy: { fullName: 'asc' },
          select: { id: true, employeeCode: true, fullName: true, department: true, jobTitle: true, shiftStart: true, shiftEnd: true, vacationDays: true },
        },
      },
    });

    return branches.map((branch) => {
      const clock = branchClock(branch.timezone || 'UTC', now);
      const today = clock.weekday;
      const previous = weekdays[(weekdays.indexOf(today) + 6) % 7];
      const employeeRows = branch.employees.map((employee) => {
        const start = minutes(employee.shiftStart);
        const end = minutes(employee.shiftEnd);
        const onVacation = employee.vacationDays.includes(today);
        const ranges: Array<{ start: number; end: number }> = onVacation ? [] : start < end
          ? [{ start, end }]
          : [{ start, end: 1440 }, { start: 0, end }];
        const previousDayOvernight = start > end && clock.minuteOfDay < end && !employee.vacationDays.includes(previous);
        const workingNow = !onVacation && (start < end
          ? clock.minuteOfDay >= start && clock.minuteOfDay < end
          : clock.minuteOfDay >= start || previousDayOvernight);
        return { ...employee, onVacation, workingNow, ranges };
      });
      const workingNow = employeeRows.filter((employee) => employee.workingNow);
      return {
        id: branch.id,
        name: branch.name,
        active: branch.active,
        timezone: branch.timezone,
        localTime: clock.localTime,
        weekday: today,
        minuteOfDay: clock.minuteOfDay,
        workingNowCount: workingNow.length,
        workingNow: workingNow.map(({ id, fullName, jobTitle, shiftStart, shiftEnd }) => ({ id, fullName, jobTitle, shiftStart, shiftEnd })),
        employees: employeeRows,
      };
    });
  });
}
