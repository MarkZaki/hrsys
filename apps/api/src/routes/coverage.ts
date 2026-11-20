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
      weekdayIndex: weekdayIndex < 0 ? 0 : weekdayIndex,
      minuteOfDay: hour * 60 + minute,
      localTime: `${values.hour}:${values.minute}`,
    };
  } catch {
    const utc = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
    const values = Object.fromEntries(utc.map(({ type, value }) => [type, value]));
    const weekdayIndex = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(values.weekday);
    return { weekday: weekdays[weekdayIndex < 0 ? 0 : weekdayIndex], weekdayIndex: weekdayIndex < 0 ? 0 : weekdayIndex, minuteOfDay: Number(values.hour) * 60 + Number(values.minute), localTime: `${values.hour}:${values.minute}` };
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
      const nextDay = weekdays[(clock.weekdayIndex + 1) % 7];
      const employeeRows = branch.employees.map((employee) => {
        const start = minutes(employee.shiftStart);
        const end = minutes(employee.shiftEnd);
        const onVacation = employee.vacationDays.includes(today);
        const ranges: Array<{ start: number; end: number }> = [];
        let workingNow = false;

        // Build a rolling 24-hour window starting at the branch's current local
        // time. Vacation days suppress shifts that start that day; an overnight
        // shift already started the previous day still runs to its end.
        for (const dayOffset of [-1, 0, 1, 2]) {
          const shiftWeekday = weekdays[(clock.weekdayIndex + dayOffset + 7) % 7];
          if (employee.vacationDays.includes(shiftWeekday)) continue;
          const duration = start < end ? end - start : 1440 - start + end;
          const shiftStart = dayOffset * 1440 + start - clock.minuteOfDay;
          const shiftEnd = shiftStart + duration;
          if (shiftStart <= 0 && shiftEnd > 0) workingNow = true;
          const visibleStart = Math.max(0, shiftStart);
          const visibleEnd = Math.min(1440, shiftEnd);
          if (visibleEnd > visibleStart) ranges.push({ start: visibleStart, end: visibleEnd });
        }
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
        nextWeekday: nextDay,
        minuteOfDay: clock.minuteOfDay,
        workingNowCount: workingNow.length,
        workingNow: workingNow.map(({ id, fullName, jobTitle, shiftStart, shiftEnd }) => ({ id, fullName, jobTitle, shiftStart, shiftEnd })),
        employees: employeeRows,
      };
    });
  });
}
