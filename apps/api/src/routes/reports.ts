import { FastifyInstance } from 'fastify';
import { resolve } from 'node:path';
import { zipSync } from 'fflate';
import * as XLSX from 'xlsx';
import prisma from '../prisma';
import { calculatePayrollSnapshot } from './payroll';

const labels = {
  en: { report: 'Employee attendance and pay report', company: 'Tickin', period: 'Period', generated: 'Generated', employee: 'Employee', summary: 'Summary', present: 'Days present', absent: 'Absent', notified: 'With permission', late: 'Late', early: 'Early departure', earlyArrival: 'Early arrival', shift: 'Shift', overtime: 'Overtime', deductions: 'Deductions', net: 'Net pay', day: 'Date', status: 'Status', in: 'Check-in', out: 'Check-out', minutes: 'Minutes', rule: 'Pay calculation details', base: 'Base pay', addition: 'Additions', currency: 'Currency' },
  ar: { report: 'تقرير الحضور والأجور للموظف', company: 'Tickin', period: 'الفترة', generated: 'تاريخ الإنشاء', employee: 'الموظف', summary: 'الملخص', present: 'أيام الحضور', absent: 'غياب', notified: 'بإذن', late: 'التأخير', early: 'الانصراف المبكر', earlyArrival: 'الحضور المبكر', shift: 'الوردية', overtime: 'الوقت الإضافي', deductions: 'الخصومات', net: 'صافي الأجر', day: 'التاريخ', status: 'الحالة', in: 'الحضور', out: 'الانصراف', minutes: 'الدقائق', rule: 'تفاصيل حساب الأجر', base: 'الأجر الأساسي', addition: 'الإضافات', currency: 'العملة' },
  fr: { report: 'Rapport de présence et de paie', company: 'Tickin', period: 'Période', generated: 'Généré le', employee: 'Employé', summary: 'Résumé', present: 'Jours présents', absent: 'Absences', notified: 'Autorisées', late: 'Retards', early: 'Départs anticipés', earlyArrival: 'Arrivées anticipées', shift: 'Équipe', overtime: 'Heures supplémentaires', deductions: 'Déductions', net: 'Net à payer', day: 'Date', status: 'Statut', in: 'Entrée', out: 'Sortie', minutes: 'Minutes', rule: 'Détail du calcul', base: 'Salaire de base', addition: 'Ajouts', currency: 'Devise' },
};
type Language = keyof typeof labels;
const langValue = (input?: string): Language => input === 'ar' || input === 'fr' ? input : 'en';
type DisplayUnit = 'minutes' | 'hours' | 'days' | 'clock';
const unitValue = (input?: string): DisplayUnit => input === 'hours' || input === 'days' || input === 'clock' ? input : 'minutes';
const durationValue = (minutes: number, unit: DisplayUnit) => unit === 'hours' ? Math.round(minutes / 60 * 100) / 100 : unit === 'days' ? Math.round(minutes / 480 * 100) / 100 : unit === 'clock' ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}` : minutes;
const unitName = (lang: Language, unit: DisplayUnit) => unit === 'clock' ? 'h:mm' : ({ minutes: { en: 'minutes', fr: 'minutes', ar: 'دقائق' }, hours: { en: 'hours', fr: 'heures', ar: 'ساعات' }, days: { en: 'days', fr: 'jours', ar: 'أيام' } }[unit][lang]);
function periodRange(query: { from?: string; to?: string }) {
  if (!query.from || !query.to || !/^\d{4}-\d{2}-\d{2}$/.test(query.from) || !/^\d{4}-\d{2}-\d{2}$/.test(query.to) || query.from > query.to) return null;
  const from = new Date(`${query.from}T00:00:00.000Z`); const to = new Date(`${query.to}T00:00:00.000Z`);
  if ((to.getTime() - from.getTime()) / 86_400_000 > 366) return null;
  return { from, to };
}
async function getReport(from: Date, to: Date, employeeId?: string) {
  const closed = await prisma.payrollPeriod.findFirst({ where: { startsOn: from, endsOn: to, status: 'closed' }, select: { snapshot: true } });
  const payroll: any = closed?.snapshot ?? await calculatePayrollSnapshot(from, to);
  const attendance = await prisma.attendanceRecord.findMany({ where: { workDate: { gte: from, lte: to }, ...(employeeId ? { employeeId } : {}) }, include: { employee: { select: { id: true, fullName: true, employeeCode: true, department: true, jobTitle: true, shiftStart: true, shiftEnd: true } } }, orderBy: [{ employee: { fullName: 'asc' } }, { workDate: 'asc' }] });
  const employeeIds = attendance.map((day) => day.employeeId);
  const pins = await prisma.devicePin.findMany({ where: { employeeId: { in: employeeIds } }, select: { employeeId: true, deviceId: true, pin: true } });
  const rawPunches = employeeIds.length ? await prisma.rawPunch.findMany({
    where: { voidedAt: null, punchedAt: { gte: new Date(from.getTime() - 86_400_000), lte: new Date(to.getTime() + 172_800_000) }, OR: [{ employeeId: { in: employeeIds } }, ...pins.map((pin) => ({ deviceId: pin.deviceId, pin: pin.pin }))] },
    select: { id: true, employeeId: true, deviceId: true, pin: true, punchedAt: true, source: true, confirmedByPunchId: true },
  }) : [];
  const linkedDevicePunches = new Set(rawPunches.map((punch) => punch.confirmedByPunchId).filter((id): id is string => Boolean(id)));
  const pinEmployee = new Map(pins.map((pin) => [`${pin.deviceId}:${pin.pin}`, pin.employeeId]));
  const sourceByEmployeeTime = new Map<string, string>();
  for (const punch of rawPunches) {
    if (linkedDevicePunches.has(punch.id)) continue;
    const owner = punch.employeeId || pinEmployee.get(`${punch.deviceId}:${punch.pin}`);
    if (owner) sourceByEmployeeTime.set(`${owner}:${punch.punchedAt.getTime()}`, punch.source);
  }
  const sourceAt = (day: typeof attendance[number], instant: Date | null) => {
    if (!instant) return null;
    return sourceByEmployeeTime.get(`${day.employeeId}:${instant.getTime()}`) ?? null;
  };
  const rows = payroll.employees.filter((employee: any) => !employeeId || employee.employeeId === employeeId).map((employee: any) => {
    const days = attendance.filter((day) => day.employeeId === employee.employeeId);
    return { ...employee, daysPresent: days.filter((d) => ['on_time', 'early_arrival', 'late', 'early_departure', 'overtime'].includes(d.status)).length, absentWithPermission: days.filter((d) => d.status === 'absent' && d.absenceNotified).length, absentWithoutPermission: days.filter((d) => d.status === 'absent' && !d.absenceNotified).length, leaves: days.filter((d) => d.status === 'leave').length, lateDays: days.filter((d) => d.lateMinutes > 0).length, lateMinutes: days.reduce((n, d) => n + d.lateMinutes, 0), earlyDepartureDays: days.filter((d) => d.earlyOutMinutes > 0).length, earlyDepartureMinutes: days.reduce((n, d) => n + d.earlyOutMinutes, 0), earlyArrivalDays: days.filter((d) => d.earlyMinutes > 0).length, earlyArrivalMinutes: days.reduce((n, d) => n + d.earlyMinutes, 0), overtimeMinutes: days.reduce((n, d) => n + d.overtimeMinutes, 0), days: days.map((d) => ({ date: d.workDate.toISOString().slice(0, 10), status: d.status, punchIn: d.punchIn, punchOut: d.punchOut, punchInSource: sourceAt(d, d.punchIn), punchOutSource: sourceAt(d, d.punchOut), shiftStart: d.shiftStart, shiftEnd: d.shiftEnd, lateMinutes: d.lateMinutes, earlyMinutes: d.earlyMinutes, earlyOutMinutes: d.earlyOutMinutes, overtimeMinutes: d.overtimeMinutes })) };
  });
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10), employeeCount: rows.length, totalsByCurrency: payroll.totalsByCurrency, employees: rows };
}
function csvCell(value: unknown) { return `"${String(value ?? '').replaceAll('"', '""')}"`; }
async function createReportPdf(report: any, employee: any, lang: Language, unit: DisplayUnit = 'minutes') {
  const copy = { ...labels[lang], minutes: unitName(lang, unit) }; const direction = lang === 'ar' ? 'rtl' : 'ltr';
  const blocks: any[] = [
    { type: 'text', text: copy.company, direction, fontSize: 21, marginBottom: 8 },
    { type: 'text', text: copy.report, direction, fontSize: 16, marginBottom: 8 },
    { type: 'text', text: `${copy.period}: ${report.from} – ${report.to}`, direction, fontSize: 10 },
    { type: 'text', text: `${copy.generated}: ${new Date().toISOString().slice(0, 10)}`, direction, fontSize: 10, marginBottom: 8 },
    { type: 'rule' },
  ];
  const employees = employee ? report.employees.filter((row: any) => row.employeeId === employee.employeeId) : report.employees;
  for (const row of employees) {
    blocks.push({ type: 'text', text: `${copy.employee}: ${row.fullName} (${row.employeeCode})`, direction, fontSize: 14, marginBottom: 6 });
    blocks.push({ type: 'text', text: `${copy.base}: ${row.baseAmount} ${row.currency} · ${copy.deductions}: ${row.deductions} · ${copy.addition}: ${row.additions} · ${copy.net}: ${row.netAmount} ${row.currency}`, direction, fontSize: 10, marginBottom: 5 });
    blocks.push({ type: 'text', text: `${copy.summary}: ${copy.present} ${row.daysPresent}, ${copy.absent} ${row.absentWithoutPermission + row.absentWithPermission} (${copy.notified} ${row.absentWithPermission}), ${copy.late} ${row.lateDays}/${durationValue(row.lateMinutes, unit)} ${copy.minutes}, ${copy.early} ${row.earlyDepartureDays}/${durationValue(row.earlyDepartureMinutes, unit)} ${copy.minutes}, ${copy.earlyArrival} ${row.earlyArrivalDays}/${durationValue(row.earlyArrivalMinutes, unit)} ${copy.minutes}, ${copy.overtime} ${durationValue(row.overtimeMinutes, unit)} ${copy.minutes}`, direction, fontSize: 10, marginBottom: 6 });
    blocks.push({ type: 'text', text: copy.rule, direction, fontSize: 11, marginBottom: 4 });
    for (const line of row.lines) blocks.push({ type: 'text', text: `${line.type}: ${line.count} · ${line.quantity} ${line.unit} · ${line.amount} ${row.currency} (${line.source}: ${line.rule})`, direction, fontSize: 9, marginBottom: 3 });
    blocks.push({ type: 'text', text: `${copy.day} | ${copy.status} | ${copy.shift} | ${copy.in} | ${copy.out} | ${copy.minutes}: ${copy.late}/${copy.early}/${copy.overtime}`, direction, fontSize: 9, marginBottom: 3 });
    for (const day of row.days) blocks.push({ type: 'text', text: `${day.date} | ${day.status} | ${day.shiftStart ? new Date(day.shiftStart).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' }) : '—'}–${day.shiftEnd ? new Date(day.shiftEnd).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' }) : '—'} | ${day.punchIn ? new Date(day.punchIn).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' }) : '—'}${day.punchInSource === 'manual' ? ' [M]' : day.punchInSource === 'simulator' ? ' [S]' : ''} | ${day.punchOut ? new Date(day.punchOut).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' }) : '—'}${day.punchOutSource === 'manual' ? ' [M]' : day.punchOutSource === 'simulator' ? ' [S]' : ''} | ${durationValue(day.lateMinutes, unit)}/${durationValue(day.earlyOutMinutes, unit)}/${durationValue(day.overtimeMinutes, unit)} ${copy.minutes}`, direction, fontSize: 8, marginBottom: 2 });
    blocks.push({ type: 'spacer', height: 10 }, { type: 'rule', marginBottom: 8 });
  }
  const importModule = new Function('name', 'return import(name)') as (name: string) => Promise<any>;
  const rtlPdf = await importModule('rtl-pdf');
  const fontPath = resolve(__dirname, '../../assets/fonts/NotoNaskhArabic-Regular.ttf');
  const pdf = await rtlPdf.createPdf({ fonts: { rtl: fontPath, ltr: fontPath }, metadata: { title: copy.report, author: copy.company, language: lang }, blocks, defaults: { fontSize: 10, direction } });
  const { PDFDocument, StandardFonts, rgb } = await importModule('pdf-lib');
  const document = await PDFDocument.load(pdf); const font = await document.embedFont(StandardFonts.Helvetica);
  document.getPages().forEach((page: any, index: number) => page.drawText(`${index + 1} / ${document.getPageCount()}`, { x: 40, y: 20, size: 8, font, color: rgb(0.35, 0.38, 0.42) }));
  return Buffer.from(await document.save());
}

export async function reportRoutes(app: FastifyInstance) {
  app.get('/reports/employee', async (request, reply) => {
    const query = request.query as { from?: string; to?: string; employeeId?: string };
    const range = periodRange(query); if (!range || !query.employeeId) return reply.code(400).send({ error: 'Provide employeeId and a date range of at most 367 days.' });
    const report = await getReport(range.from, range.to, query.employeeId);
    if (!report.employees.length) return reply.code(404).send({ error: 'Employee not found or inactive.' });
    return report.employees[0];
  });
  app.get('/reports/overall', async (request, reply) => {
    const range = periodRange(request.query as { from?: string; to?: string }); if (!range) return reply.code(400).send({ error: 'Provide a valid date range of at most 367 days.' });
    return getReport(range.from, range.to);
  });
  app.get('/reports/export.csv', async (request, reply) => {
    const query = request.query as { from?: string; to?: string; unit?: string }; const unit = unitValue(query.unit);
    const range = periodRange(query); if (!range) return reply.code(400).send({ error: 'Provide a valid date range.' });
    const report = await getReport(range.from, range.to);
    const rows: unknown[][] = [['employee_code', 'employee', 'currency', 'base', 'deductions', 'additions', 'net', 'date', 'status', 'shift_start', 'shift_end', 'check_in', 'check_out', 'check_in_source', 'check_out_source', `late_${unit}`, `early_arrival_${unit}`, `early_departure_${unit}`, `overtime_${unit}`, 'deduction_lines']];
    for (const employee of report.employees) {
      const deductionLines = employee.lines.filter((line: any) => line.type !== 'overtime' && line.type !== 'early_arrival_bonus').map((line: any) => `${line.type}: ${line.quantity} ${line.unit} × ${line.rule} = ${line.amount} ${employee.currency}`).join('; ');
      if (!employee.days.length) rows.push([employee.employeeCode, employee.fullName, employee.currency, employee.baseAmount, employee.deductions, employee.additions, employee.netAmount, '', '', '', '', '', '', '', '', '', '', '', '', deductionLines]);
      for (const day of employee.days) rows.push([employee.employeeCode, employee.fullName, employee.currency, employee.baseAmount, employee.deductions, employee.additions, employee.netAmount, day.date, day.status, day.shiftStart || '', day.shiftEnd || '', day.punchIn || '', day.punchOut || '', day.punchInSource || '', day.punchOutSource || '', durationValue(day.lateMinutes, unit), durationValue(day.earlyMinutes, unit), durationValue(day.earlyOutMinutes, unit), durationValue(day.overtimeMinutes, unit), deductionLines]);
    }
    reply.header('content-type', 'text/csv; charset=utf-8').header('content-disposition', `attachment; filename="hr-report-${report.from}-${report.to}.csv"`);
    return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  });
  app.get('/reports/export.xlsx', async (request, reply) => {
    const query = request.query as { from?: string; to?: string; unit?: string }; const unit = unitValue(query.unit);
    const range = periodRange(query); if (!range) return reply.code(400).send({ error: 'Provide a valid date range.' });
    const report = await getReport(range.from, range.to);
    const summary = report.employees.map((employee: any) => ({ employeeCode: employee.employeeCode, employee: employee.fullName, currency: employee.currency, daysPresent: employee.daysPresent, absentWithPermission: employee.absentWithPermission, absentWithoutPermission: employee.absentWithoutPermission, lateDays: employee.lateDays, [`late_${unit}`]: durationValue(employee.lateMinutes, unit), earlyDepartureDays: employee.earlyDepartureDays, [`early_departure_${unit}`]: durationValue(employee.earlyDepartureMinutes, unit), earlyArrivalDays: employee.earlyArrivalDays, [`early_arrival_${unit}`]: durationValue(employee.earlyArrivalMinutes, unit), [`overtime_${unit}`]: durationValue(employee.overtimeMinutes, unit), base: employee.baseAmount, deductions: employee.deductions, additions: employee.additions, net: employee.netAmount }));
    const days = report.employees.flatMap((employee: any) => employee.days.map((day: any) => ({ employeeCode: employee.employeeCode, employee: employee.fullName, date: day.date, status: day.status, shiftStart: day.shiftStart, shiftEnd: day.shiftEnd, checkIn: day.punchIn, checkOut: day.punchOut, checkInSource: day.punchInSource, checkOutSource: day.punchOutSource, [`late_${unit}`]: durationValue(day.lateMinutes, unit), [`early_arrival_${unit}`]: durationValue(day.earlyMinutes, unit), [`early_departure_${unit}`]: durationValue(day.earlyOutMinutes, unit), [`overtime_${unit}`]: durationValue(day.overtimeMinutes, unit) })));
    const lines = report.employees.flatMap((employee: any) => employee.lines.map((line: any) => ({ employeeCode: employee.employeeCode, employee: employee.fullName, type: line.type, count: line.count, quantity: line.quantity, unit: line.unit, rule: line.rule, source: line.source, amount: line.amount, dates: line.dates.join(', ') })));
    const workbook = XLSX.utils.book_new();
    for (const [name, rows] of [['Summary', summary], ['Attendance', days], ['Pay breakdown', lines]] as const) XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), name);
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    reply.header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').header('content-disposition', `attachment; filename="hr-report-${report.from}-${report.to}.xlsx"`);
    return reply.send(buffer);
  });
  app.get('/reports/employee.pdf', async (request, reply) => {
    const query = request.query as { from?: string; to?: string; employeeId?: string; lang?: string; unit?: string };
    const range = periodRange(query); if (!range || !query.employeeId) return reply.code(400).send({ error: 'Provide employeeId and a valid date range.' });
    const report = await getReport(range.from, range.to, query.employeeId); if (!report.employees.length) return reply.code(404).send({ error: 'Employee not found.' });
    const row = report.employees[0]; const pdf = await createReportPdf(report, row, langValue(query.lang), unitValue(query.unit));
    reply.header('content-type', 'application/pdf').header('content-disposition', `attachment; filename="${row.employeeCode}-${report.from}-${report.to}.pdf"`); return reply.send(pdf);
  });
  app.get('/reports/combined.pdf', async (request, reply) => {
    const query = request.query as { from?: string; to?: string; lang?: string; unit?: string };
    const range = periodRange(query); if (!range) return reply.code(400).send({ error: 'Provide a valid date range.' });
    const report = await getReport(range.from, range.to); const pdf = await createReportPdf(report, null, langValue(query.lang), unitValue(query.unit));
    reply.header('content-type', 'application/pdf').header('content-disposition', `attachment; filename="hr-report-${report.from}-${report.to}.pdf"`); return reply.send(pdf);
  });
  app.get('/reports/export.zip', async (request, reply) => {
    const query = request.query as { from?: string; to?: string; lang?: string; unit?: string };
    const range = periodRange(query); if (!range) return reply.code(400).send({ error: 'Provide a valid date range.' });
    const report = await getReport(range.from, range.to); const language = langValue(query.lang);
    const files: Record<string, Uint8Array> = { 'combined.pdf': await createReportPdf(report, null, language, unitValue(query.unit)) };
    for (const employee of report.employees) files[`${employee.employeeCode}.pdf`] = await createReportPdf(report, employee, language, unitValue(query.unit));
    const zip = zipSync(files);
    reply.header('content-type', 'application/zip').header('content-disposition', `attachment; filename="hr-reports-${report.from}-${report.to}.zip"`); return reply.send(Buffer.from(zip));
  });
}
