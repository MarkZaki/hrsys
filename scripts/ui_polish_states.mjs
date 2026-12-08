import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const runtimePath = join(root, '.dev', 'runtime.env');
const env = Object.fromEntries(readFileSync(runtimePath, 'utf8').split(/\r?\n/).filter((line) => line && !line.startsWith('#')).map((line) => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1)]; }));
const baseUrl = `http://localhost:${env.WEB_HOST_PORT || '5173'}`;
const apiPort = env.API_HOST_PORT || '3000';
const loginResponse = await fetch(`http://127.0.0.1:${apiPort}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier: env.SEED_ADMIN_USERNAME, password: env.SEED_ADMIN_PASSWORD }) });
if (!loginResponse.ok) throw new Error(`Login failed (${loginResponse.status}).`);
const { token } = await loginResponse.json();
const employeeResponse = await fetch(`http://127.0.0.1:${apiPort}/employees`, { headers: { authorization: `Bearer ${token}` } });
const employeeSeed = employeeResponse.ok ? await employeeResponse.json() : [];
const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean).map((dir) => join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find(existsSync);
if (!edge) throw new Error('Microsoft Edge is required for local state screenshots.');
const userData = join(root, '.dev', `edge-ui-states-${process.pid}`);
const portFile = join(userData, 'DevToolsActivePort');
const browser = spawn(edge, ['--headless', '--disable-gpu', '--no-first-run', '--disable-extensions', '--disable-sync', '--remote-debugging-port=0', `--user-data-dir=${userData}`, 'about:blank'], { detached: true, stdio: 'ignore', windowsHide: true });
browser.unref();
let port = 0;
for (let attempt = 0; attempt < 40 && !port; attempt++) { if (existsSync(portFile)) port = Number(readFileSync(portFile, 'utf8').split(/\r?\n/)[0]); else await delay(250); }
if (!port) throw new Error('Headless Edge did not provide a private DevTools port.');
const debugUrl = `http://127.0.0.1:${port}`;
const targetResponse = await fetch(`${debugUrl}/json/new?${encodeURIComponent(baseUrl)}`, { method: 'PUT' });
const target = await targetResponse.json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolveOpen, reject) => { ws.addEventListener('open', resolveOpen, { once: true }); ws.addEventListener('error', reject, { once: true }); });
let nextId = 0;
const pending = new Map();
const errors = [];
let employeeMockMode = 'pass';
ws.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data.toString());
  if (message.id && pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
  if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
  if (message.method === 'Fetch.requestPaused') {
    const { requestId, request } = message.params;
    const path = new URL(request.url).pathname;
    if (path !== '/api/employees' || employeeMockMode === 'pass') { void send('Fetch.continueRequest', { requestId }); return; }
    const rows = employeeMockMode === 'empty' ? [] : Array.from({ length: 150 }, (_, index) => ({
      ...employeeSeed[index % Math.max(employeeSeed.length, 1)],
      id: `polish-edge-${index + 1}`,
      employeeCode: `EDGE-${String(index + 1).padStart(3, '0')}`,
      fullName: index === 0 ? 'Very Long English Employee Name for Overflow Review' : index === 1 ? 'موظفة عربية باسم طويل جداً لاختبار التفاف النص وتجاوزه للمساحة' : `Polish Demo ${index + 1}`,
      jobTitle: index === 0 ? 'Senior International Workforce Operations and Payroll Coordinator' : index === 1 ? 'مدير عمليات الموارد البشرية والرواتب والشؤون الإدارية' : 'Demo employee',
      department: index === 0 ? 'People Operations and Administration' : 'Sample department',
      rateAmount: index < 2 ? 999999999.99 : employeeSeed[index % Math.max(employeeSeed.length, 1)]?.rateAmount ?? 1200,
      rateCurrency: 'EGP',
    }));
    const body = Buffer.from(JSON.stringify(rows)).toString('base64');
    void send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'application/json; charset=utf-8' }], body });
  }
});
const send = (method, params = {}) => new Promise((resolveCommand, reject) => { const id = ++nextId; pending.set(id, (message) => message.error ? reject(new Error(message.error.message)) : resolveCommand(message.result)); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Fetch.enable', { patterns: [{ urlPattern: '*://*/api/employees*', requestStage: 'Request' }] });
const outDir = join(root, process.env.UI_OUT_DIR || 'design/polish/before', 'states'); mkdirSync(outDir, { recursive: true });
const themes = [{ theme: 'light', lang: 'en' }, { theme: 'dark', lang: 'en' }, { theme: 'light', lang: 'ar' }, { theme: 'dark', lang: 'ar' }];
const states = [];
const wait = async (ms = 700) => { await delay(ms); return evaluate('document.body.innerText'); };
const navigate = async (route) => { await evaluate(`history.pushState({},'',${JSON.stringify(route)});window.dispatchEvent(new PopStateEvent('popstate'));`); return wait(); };
const capture = async (name, combo, width) => {
  const file = `${name}-${combo.theme}-${combo.lang}-${width}.png`;
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  writeFileSync(join(outDir, file), Buffer.from(shot.data, 'base64'));
  states.push(file);
};
const click = async (expression) => evaluate(`(() => { const el = ${expression}; if (!el) return false; el.click(); return true; })()`);
const clearOverlay = async () => { await evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));"); await wait(180); };

await evaluate(`localStorage.setItem('hr-theme','light');localStorage.setItem('hr-language','en');localStorage.setItem('jwt',${JSON.stringify(token)});`);
await send('Page.navigate', { url: `${baseUrl}/dashboard` }); await wait(1500);

for (const combo of themes) {
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await evaluate(`localStorage.setItem('hr-theme',${JSON.stringify(combo.theme)});localStorage.setItem('hr-language',${JSON.stringify(combo.lang)});localStorage.setItem('jwt',${JSON.stringify(token)});`);
  await send('Page.navigate', { url: `${baseUrl}/dashboard` }); await wait(900);

  await click("document.querySelector('.tickin-topbar .MuiIconButton-root')"); await wait();
  if (await evaluate("!!document.querySelector('[role=dialog]')")) await capture('quick-search', combo, 1366);
  await clearOverlay();

  for (const [name, route, selector] of [
    ['employee-create', '/employees', "document.querySelector('.MuiButton-contained')"],
    ['employee-edit', '/employees', "document.querySelector('tbody tr button')"],
    ['employee-archive', '/employees', "document.querySelector('tbody tr button[aria-label]~button')"],
    ['device-create', '/devices', "document.querySelector('.MuiButton-contained')"],
    ['device-edit', '/devices', "document.querySelector('tbody tr button')"],
    ['user-create', '/users', "document.querySelector('.MuiButton-contained')"],
    ['user-actions', '/users', "document.querySelector('tbody tr button[aria-label]~button')"],
    ['attendance-correction', '/attendance', "[...document.querySelectorAll('tbody button')].find((button) => button.innerText.trim())"],
    ['rules-exception', '/rules', "[...document.querySelectorAll('.MuiButton-contained')].at(-1)"],
    ['payroll-close', '/payroll', "[...document.querySelectorAll('button')].find((button) => /close period/i.test(button.innerText))"],
  ]) {
    await navigate(route);
    await click(selector); await wait();
    const visible = await evaluate("!!document.querySelector('[role=dialog],.MuiPopover-paper,.MuiMenu-paper')");
    if (visible) await capture(name, combo, 1366);
    else states.push(`${name}-${combo.theme}-${combo.lang}-not-opened`);
    await clearOverlay();
  }

  for (const [name, route] of [['reports-filter', '/reports'], ['rules-filter', '/rules']]) {
    await navigate(route);
    await evaluate("(() => { const el=document.querySelector('.MuiSelect-select'); if(el){el.focus();el.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));} })()"); await wait(350);
    if (await evaluate("!!document.querySelector('[role=listbox],.MuiMenu-paper')")) await capture(name, combo, 1366);
    else states.push(`${name}-${combo.theme}-${combo.lang}-not-opened`);
    await clearOverlay();
  }

  await navigate('/employees');
  await evaluate("(() => { const input=document.querySelector('input[type=text]'); if(!input)return; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(input,'no-polish-match-999'); input.dispatchEvent(new Event('input',{bubbles:true})); input.dispatchEvent(new Event('change',{bubbles:true})); })()");
  await wait(); await capture('employees-no-results', combo, 1366);
  await navigate('/dashboard');
  employeeMockMode = '150';
  await navigate('/employees'); await wait(1100); await capture('employees-edge-150', combo, 1366);
  await navigate('/dashboard');
  employeeMockMode = 'empty';
  await navigate('/employees'); await wait(700); await capture('employees-zero-data', combo, 1366);
  await navigate('/dashboard');
  employeeMockMode = 'pass';
  await navigate('/dashboard');
  await send('Network.setBlockedURLs', { urls: ['*api/employees*'] });
  await navigate('/employees'); await wait(300);
  await capture('employees-api-error', combo, 1366);
  await send('Network.setBlockedURLs', { urls: [] });

  await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false });
  await navigate('/employees');
  await click("document.querySelector('.MuiButton-contained')"); await wait(300);
  if (await evaluate("!!document.querySelector('[role=dialog]')")) await capture('employee-create', combo, 1024);
  await clearOverlay();
  await navigate('/dashboard');
  await click("document.querySelector('.tickin-topbar .MuiIconButton-root')"); await wait(250);
  if (await evaluate("!!document.querySelector('.MuiBackdrop-root') && Number.parseFloat(getComputedStyle(document.querySelector('.MuiBackdrop-root')).opacity)>0")) await capture('navigation-drawer', combo, 1024);
  await clearOverlay();
}

const report = { captures: states.filter((state) => state.endsWith('.png')).length, states, runtimeErrors: errors };
writeFileSync(join(outDir, 'state-captures.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
ws.close();
try { process.kill(browser.pid); } catch { /* Edge may already have exited */ }
