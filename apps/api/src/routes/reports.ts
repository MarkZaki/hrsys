import { FastifyInstance } from 'fastify';
import { resolve } from 'node:path';
import { zipSync } from 'fflate';
import prisma from '../prisma';
import { calculatePayrollSnapshot } from './payroll';

const labels = {
  en: { report: 'Employee attendance and pay report', company: 'HR System', period: 'Period', generated: 'Generated', employee: 'Employee', summary: 'Summary', present: 'Days present', absent: 'Absent', notified: 'With permission', late: 'Late', early: 'Early departure', overtime: 'Overtime', deductions: 'Deductions', net: 'Net pay', day: 'Date', status: 'Status', in: 'Check-in', out: 'Check-out', minutes: 'Minutes', rule: 'Pay calculation details', base: 'Base pay', addition: 'Additions', currency: 'Currency' },
  ar: { report: 'تقرير الحضور والأجور للموظف', company: 'نظام الموارد البشرية', period: 'الفترة', generated: 'تاريخ الإنشاء', employee: 'الموظف', summary: 'الملخص', present: 'أيام الحضور', absent: 'غياب', notified: 'بإذن', late: 'التأخير', early: 'الانصراف المبكر', overtime: 'الوقت الإضافي', deductions: 'الخصومات', net: 'صافي الأجر', day: 'التاريخ', status: 'الحالة', in: 'الحضور', out: 'الانصراف', minutes: 'الدقائق', rule: 'تفاصيل حساب الأجر', base: 'الأجر الأساسي', addition: 'الإضافات', currency: 'العملة' },
  fr: { report: 'Rapport de présence et de paie', company: 'Système RH', period: 'Période', generated: 'Généré le', employee: 'Employé', summary: 'Résumé', present: 'Jours présents', absent: 'Absences', notified: 'Autorisées', late: 'Retards', early: 'Départs anticipés', overtime: 'Heures supplémentaires', deductions: 'Déductions', net: 'Net à payer', day: 'Date', status: 'Statut', in: 'Entrée', out: 'Sortie', minutes: 'Minutes', rule: 'Détail du calcul', base: 'Salaire de base', addition: 'Ajouts', currency: 'Devise' },
};
type Language = keyof typeof labels;
const langValue = (input?: string): Language => input === 'ar' || input === 'fr' ? input : 'en';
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
  const rows = payroll.employees.filter((employee: any) => !employeeId || employee.employeeId === employeeId).map((employee: any) => {
    const days = attendance.filter((day) => day.employeeId === employee.employeeId);
    return { ...employee, daysPresent: days.filter((d) => ['on_time', 'early_arrival', 'late', 'early_departure', 'overtime'].includes(d.status)).length, absentWithPermission: days.filter((d) => d.status === 'absent' && d.absenceNotified).length, absentWithoutPermission: days.filter((d) => d.status === 'absent' && !d.absenceNotified).length, leaves: days.filter((d) => d.status === 'leave').length, days: days.map((d) => ({ date: d.workDate.toISOString().slice(0, 10), status: d.status, punchIn: d.punchIn, punchOut: d.punchOut, shiftStart: d.shiftStart, shiftEnd: d.shiftEnd, lateMinutes: d.lateMinutes, earlyMinutes: d.earlyMinutes, earlyOutMinutes: d.earlyOutMinutes, overtimeMinutes: d.overtimeMinutes })) };
  });
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10), employeeCount: rows.length, totalsByCurrency: payroll.totalsByCurrency, employees: rows };
}
function csvCell(value: unknown) { return `"${String(value ?? '').replaceAll('"', '""')}"`; }
async function createReportPdf(report: any, employee: any, lang: Language) {
  const copy = labels[lang]; const direction = lang === 'ar' ? 'rtl' : 'ltr';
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
    blocks.push({ type: 'text', text: `${copy.summary}: ${copy.present} ${row.daysPresent}, ${copy.absent} ${row.absentWithoutPermission + row.absentWithPermission} (${copy.notified} ${row.absentWithPermission}), ${copy.late} ${row.attendance.filter((d: any) => d.lateMinutes > 0).length}, ${copy.early} ${row.attendance.filter((d: any) => d.earlyOutMinutes > 0).length}, ${copy.overtime} ${row.attendance.reduce((n: number, d: any) => n + d.overtimeMinutes, 0)} ${copy.minutes}`, direction, fontSize: 10, marginBottom: 6 });
    blocks.push({ type: 'text', text: copy.rule, direction, fontSize: 11, marginBottom: 4 });
    for (const line of row.lines) blocks.push({ type: 'text', text: `${line.type}: ${line.count} · ${line.quantity} ${line.unit} · ${line.amount} ${row.currency} (${line.source}: ${line.rule})`, direction, fontSize: 9, marginBottom: 3 });
    blocks.push({ type: 'text', text: `${copy.day} | ${copy.status} | ${copy.in} | ${copy.out} | ${copy.minutes}: ${copy.late}/${copy.early}/${copy.overtime}`, direction, fontSize: 9, marginBottom: 3 });
    for (const day of row.days) blocks.push({ type: 'text', text: `${day.date} | ${day.status} | ${day.punchIn ? new Date(day.punchIn).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' }) : '—'} | ${day.punchOut ? new Date(day.punchOut).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' }) : '—'} | ${day.lateMinutes}/${day.earlyOutMinutes}/${day.overtimeMinutes}`, direction, fontSize: 8, marginBottom: 2 });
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
    const range = periodRange(request.query as { from?: string; to?: string }); if (!range) return reply.code(400).send({ error: 'Provide a valid date range.' });
    const report = await getReport(range.from, range.to);
    const rows: unknown[][] = [['employee_code', 'employee', 'currency', 'base', 'deductions', 'additions', 'net', 'date', 'status', 'check_in', 'check_out', 'late_minutes', 'early_departure_minutes', 'overtime_minutes']];
    for (const employee of report.employees) {
      if (!employee.days.length) rows.push([employee.employeeCode, employee.fullName, employee.currency, employee.baseAmount, employee.deductions, employee.additions, employee.netAmount, '', '', '', '', '', '', '']);
      for (const day of employee.days) rows.push([employee.employeeCode, employee.fullName, employee.currency, employee.baseAmount, employee.deductions, employee.additions, employee.netAmount, day.date, day.status, day.punchIn || '', day.punchOut || '', day.lateMinutes, day.earlyOutMinutes, day.overtimeMinutes]);
    }
    reply.header('content-type', 'text/csv; charset=utf-8').header('content-disposition', `attachment; filename="hr-report-${report.from}-${report.to}.csv"`);
    return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  });
  app.get('/reports/employee.pdf', async (request, reply) => {
    const query = request.query as { from?: string; to?: string; employeeId?: string; lang?: string };
    const range = periodRange(query); if (!range || !query.employeeId) return reply.code(400).send({ error: 'Provide employeeId and a valid date range.' });
    const report = await getReport(range.from, range.to, query.employeeId); if (!report.employees.length) return reply.code(404).send({ error: 'Employee not found.' });
    const row = report.employees[0]; const pdf = await createReportPdf(report, row, langValue(query.lang));
    reply.header('content-type', 'application/pdf').header('content-disposition', `attachment; filename="${row.employeeCode}-${report.from}-${report.to}.pdf"`); return reply.send(pdf);
  });
  app.get('/reports/combined.pdf', async (request, reply) => {
    const query = request.query as { from?: string; to?: string; lang?: string };
    const range = periodRange(query); if (!range) return reply.code(400).send({ error: 'Provide a valid date range.' });
    const report = await getReport(range.from, range.to); const pdf = await createReportPdf(report, null, langValue(query.lang));
    reply.header('content-type', 'application/pdf').header('content-disposition', `attachment; filename="hr-report-${report.from}-${report.to}.pdf"`); return reply.send(pdf);
  });
  app.get('/reports/export.zip', async (request, reply) => {
    const query = request.query as { from?: string; to?: string; lang?: string };
    const range = periodRange(query); if (!range) return reply.code(400).send({ error: 'Provide a valid date range.' });
    const report = await getReport(range.from, range.to); const language = langValue(query.lang);
    const files: Record<string, Uint8Array> = { 'combined.pdf': await createReportPdf(report, null, language) };
    for (const employee of report.employees) files[`${employee.employeeCode}.pdf`] = await createReportPdf(report, employee, language);
    const zip = zipSync(files);
    reply.header('content-type', 'application/zip').header('content-disposition', `attachment; filename="hr-reports-${report.from}-${report.to}.zip"`); return reply.send(Buffer.from(zip));
  });
}
