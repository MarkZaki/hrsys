import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const desktop = path.join(root, 'apps', 'desktop');
const require = createRequire(path.join(desktop, 'package.json'));
const { chromium } = require('playwright');
const edgePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH || path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe');
const port = 5179;
const vite = spawn(process.execPath, [path.join(desktop, 'node_modules', 'vite', 'bin', 'vite.js'), '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  cwd: desktop, windowsHide: true, stdio: 'ignore', env: { ...process.env, VITE_SIMULATOR_ENABLED: 'true', VITE_MULTI_BRANCH_ENABLED: 'false' },
});
let browser;
try {
  const readyBy = Date.now() + 30_000;
  let viteReady = false;
  while (Date.now() < readyBy) {
    try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) { viteReady = true; break; } } catch { /* Vite is starting */ }
    await delay(200);
  }
  if (!viteReady) throw new Error('Vite did not start for the browser crawl.');
  browser = await chromium.launch({ executablePath: edgePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const routes = ['/dashboard', '/employees', '/devices', '/attendance', '/reports', '/payroll', '/rules', '/backup', '/users', '/simulator'];
  const failures = [];
  for (const language of ['en', 'ar']) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 850 } });
    await context.addInitScript((lang) => {
      const payload = btoa(JSON.stringify({ sub: 'crawl-user', role: 'admin', exp: Math.floor(Date.now() / 1000) + 3600 })).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
      localStorage.setItem('hr-language', lang); localStorage.setItem('hr-theme', 'light'); localStorage.setItem('jwt', `x.${payload}.x`);
    }, language);
    const external = [];
    const deviceIoRequests = [];
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (route.request().method() !== 'GET' && /\/api\/devices\/[^/]+\/(sync|test-connection|sync-time)$/.test(url.pathname)) deviceIoRequests.push(`${route.request().method()} ${url.pathname}`);
      if (!['127.0.0.1', 'localhost'].includes(url.hostname)) { external.push(url.href); return route.abort(); }
      if (url.pathname.startsWith('/api/')) {
        const apiPath = `${url.port === '8787' ? '/simulator' : ''}${url.pathname.slice(4)}`;
        const emptySummary = { employees: { total: 0, active: 0, inactive: 0, onLeave: 0, archived: 0, hiresThisMonth: 0, unassigned: 0 }, branches: { total: 0, active: 0, inactive: 0, unlocated: 0, byEmployeeCount: [] }, devices: { total: 0, online: 0, offline: 0 } };
        const body = apiPath === '/auth/me' ? { id: 'crawl-user', role: 'admin', fullName: language === 'ar' ? 'مدير اختبار' : 'Test Admin', mustChangePassword: false }
          : apiPath === '/dashboard/summary' ? emptySummary
          : apiPath === '/attendance' ? { records: [] }
          : apiPath === '/users' ? { items: [], total: 0 }
          : apiPath === '/rules' ? { global: {}, employeesWithOverrides: [], history: [] }
          : apiPath === '/reports/overall' ? { from: '2026-12-01', to: '2026-12-23', employeeCount: 0, employees: [], totalsByCurrency: [] }
          : apiPath === '/payroll/weekly' ? { employees: [], employeeCount: 0, totalsByCurrency: [], assumptions: { hoursPerWeek: 48, workDaysPerWeek: 6, weeksPerYear: 52 } }
          : apiPath === '/payroll/periods' ? []
          : apiPath === '/payroll/periods/preview' ? { startsOn: '2026-12-17', endsOn: '2026-12-23', employeeCount: 0, totalsByCurrency: [], employees: [] }
          : apiPath === '/simulator/state' ? { serial: 'SIM-LOCAL', model: 'ZKTeco Eco', firmware: '1.0', tcpPort: 4371, deviceClock: '2026-12-23T12:00:00Z', failure: 'none', count: 0, users: [], logs: [] }
          : apiPath === '/simulator/scenario' || apiPath === '/simulator/failure' ? { ok: true }
          : apiPath === '/simulator/reset' || apiPath === '/simulator/punch' ? { ok: true }
          : apiPath.startsWith('/branches') || apiPath.startsWith('/employees') || apiPath.startsWith('/devices') || apiPath.startsWith('/attendance/conflicts') ? []
          : {};
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
      }
      return route.continue();
    });
    const page = await context.newPage();
    let consoleErrors = [];
    page.on('pageerror', (error) => consoleErrors.push(error.stack || error.message));
    for (const route of routes) {
      consoleErrors = [];
      await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'domcontentloaded' });
      await page.locator('#root').waitFor({ state: 'attached' });
      await delay(250);
      const text = await page.locator('body').innerText();
      if (language === 'ar') {
        const latin = [...new Set(text.match(/[A-Za-z][A-Za-z0-9_-]*/g) || [])].filter((word) => !/^(Tickin|T|EGP|USD|EUR|IP|ZKTeco|ADMS|TCP|CSV|XLSX?|Excel|PDF|ZIP|JSON|USB|HTTP|LAN|SIM|ID|M2|Eco|PostgreSQL|SIM-LOCAL)$/.test(word));
        if (latin.length) failures.push(`${language} ${route}: Latin UI text ${latin.join(', ')}`);
      } else if (/[\u0621-\u064a]/.test(text)) failures.push(`${language} ${route}: Arabic UI text is visible`);
      if (/\b[a-z][A-Za-z0-9]+[A-Z][A-Za-z0-9]*\b/.test(text)) failures.push(`${language} ${route}: possible raw translation key visible (${text.match(/\b[a-z][A-Za-z0-9]+[A-Z][A-Za-z0-9]*\b/)?.[0]})`);
      if (consoleErrors.length) failures.push(`${language} ${route}: browser errors ${consoleErrors.join('; ')}`);
    }
    if (external.length) failures.push(`${language}: attempted external runtime requests ${external.join(', ')}`);
    if (deviceIoRequests.length) failures.push(`${language}: page navigation initiated device I/O ${deviceIoRequests.join(', ')}`);
    await context.close();
  }
  if (failures.length) throw new Error(failures.join('\n'));
  console.log('Playwright i18n crawl passed: 10 routes in English and Arabic, no raw keys, browser errors or external requests.');
} finally {
  await browser?.close();
  vite.kill();
}
