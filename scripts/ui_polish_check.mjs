import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const envFile = join(root, '.dev', 'runtime.env');
const env = Object.fromEntries(readFileSync(envFile, 'utf8').split(/\r?\n/).filter((line) => line && !line.startsWith('#')).map((line) => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1)]; }));
const webPort = env.WEB_HOST_PORT || '5173';
const apiPort = env.API_HOST_PORT || '3000';
const baseUrl = `http://localhost:${webPort}`;
const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean).map((dir) => join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find(existsSync);
if (!edge) throw new Error('Microsoft Edge is required for the local headless visual check.');
if (!existsSync(envFile)) throw new Error('Start Docker with py scripts/dev.py first; .dev/runtime.env is missing.');

const loginResponse = await fetch(`http://127.0.0.1:${apiPort}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier: env.SEED_ADMIN_USERNAME, password: env.SEED_ADMIN_PASSWORD }) });
if (!loginResponse.ok) throw new Error(`Admin login check failed (${loginResponse.status}).`);
const { token } = await loginResponse.json();
const employeeResponse = await fetch(`http://127.0.0.1:${apiPort}/employees`, { headers: { authorization: `Bearer ${token}` } });
const employees = employeeResponse.ok ? await employeeResponse.json() : [];
const employeePath = employees[0] ? `/employees/${employees[0].id}` : '/employees';

const userData = join(root, '.dev', `edge-ui-polish-${process.pid}`);
const browser = spawn(edge, ['--headless', '--disable-gpu', '--no-first-run', '--disable-extensions', '--disable-sync', '--remote-debugging-port=0', `--user-data-dir=${userData}`, 'about:blank'], { detached: true, stdio: 'ignore', windowsHide: true });
browser.unref();
let target;
const portFile = join(userData, 'DevToolsActivePort');
let debugPort;
for (let attempt = 0; attempt < 40; attempt++) {
  if (existsSync(portFile)) { debugPort = Number(readFileSync(portFile, 'utf8').split(/\r?\n/)[0]); if (debugPort) break; }
  await delay(250);
}
if (!debugPort) throw new Error('Headless Edge did not publish a private DevTools port.');
const debugUrl = `http://127.0.0.1:${debugPort}`;
const targetsResponse = await fetch(`${debugUrl}/json/new?${encodeURIComponent(baseUrl)}`, { method: 'PUT' });
if (!targetsResponse.ok) throw new Error('Could not create a headless browser tab.');
target = await targetsResponse.json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolveOpen, reject) => { ws.addEventListener('open', resolveOpen, { once: true }); ws.addEventListener('error', reject, { once: true }); });
let nextId = 0;
const pending = new Map();
const issues = { exceptions: [], externalRequests: [], overflow: [], clipping: [], overlays: [], overlaps: [], placeholders: [], accessibility: [] };
ws.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data.toString());
  if (message.id && pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
  if (message.method === 'Runtime.exceptionThrown') issues.exceptions.push(message.params.exceptionDetails.text || 'Uncaught browser exception');
  if (message.method === 'Network.requestWillBeSent') { const url = message.params.request.url; const isHttp = url.startsWith('http://') || url.startsWith('https://'); if (isHttp && !url.startsWith(baseUrl) && !url.startsWith('http://127.0.0.1:')) issues.externalRequests.push(url); }
});
const send = (method, params = {}) => new Promise((resolveCommand, reject) => {
  const id = ++nextId; pending.set(id, (message) => message.error ? reject(new Error(message.error.message)) : resolveCommand(message.result)); ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;
const waitForUi = async () => { await delay(Number(process.env.UI_WAIT_MS || 700)); return evaluate('document.body.innerText'); };
const spaNavigate = async (route) => {
  await evaluate(`history.pushState({},'',${JSON.stringify(route)});window.dispatchEvent(new PopStateEvent('popstate'));`);
  return waitForUi();
};
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: baseUrl }); await waitForUi();
await evaluate(`localStorage.setItem('jwt',${JSON.stringify(token)});`);

const outDir = resolve(root, process.env.UI_OUT_DIR || 'design/polish/after'); mkdirSync(outDir, { recursive: true });
const allScreens = ['/dashboard', '/devices', '/employees', employeePath, '/attendance', '/reports', '/payroll', '/rules', '/backup', '/users', '/__styleguide'];
const screens = process.env.UI_ROUTE ? [process.env.UI_ROUTE] : process.env.UI_ROUTES ? process.env.UI_ROUTES.split(',').map((route) => route.trim()).filter(Boolean) : allScreens;
const combinations = [
  { theme: 'light', lang: 'en' }, { theme: 'dark', lang: 'en' },
  { theme: 'light', lang: 'ar' }, { theme: 'dark', lang: 'ar' },
].filter((combo) => (!process.env.UI_THEME || combo.theme === process.env.UI_THEME) && (!process.env.UI_LANG || combo.lang === process.env.UI_LANG));
const requestedWidths = (process.env.UI_WIDTHS || process.env.UI_WIDTH || '1440,1100').split(',').map(Number);
const viewports = requestedWidths.map((width) => ({ width, height: Math.max(768, Math.round(width * 0.6944)) }));
const results = [];
const textManifest = {};
const baseline = process.env.UI_TEXT_BASELINE ? JSON.parse(readFileSync(resolve(root, process.env.UI_TEXT_BASELINE), 'utf8')) : null;
const saveCapture = async (route, viewport, combo, bodyText) => {
  const file = `${route.slice(1).replaceAll('/', '-') || 'home'}-${combo.theme}-${combo.lang}-${viewport.width}.png`;
  const screenshot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  writeFileSync(join(outDir, file), Buffer.from(screenshot.data, 'base64'));
  const key = `${viewport.width}/${combo.theme}/${combo.lang}${route}`;
  // Compare visible words and counts independent of list ordering; API result
  // order can change between baseline and after captures.
  textManifest[key] = bodyText.replace(/\s+/g, ' ').trim().split(' ').sort().join(' ');
  results.push({ viewport: viewport.width, ...combo, route, screenshot: file });
};
for (const viewport of viewports) {
  await send('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 1, mobile: false });
  for (const combo of combinations) {
    await evaluate(`localStorage.setItem('hr-theme',${JSON.stringify(combo.theme)});localStorage.setItem('hr-language',${JSON.stringify(combo.lang)});`);
    await evaluate("localStorage.removeItem('jwt');");
    await send('Page.navigate', { url: `${baseUrl}/` });
    let anonText = await waitForUi() || '';
    await saveCapture('/login', viewport, combo, anonText);
    for (const route of ['/forgot-password', '/set-password']) {
      anonText = await spaNavigate(route) || '';
      await saveCapture(route, viewport, combo, anonText);
    }
    await evaluate(`localStorage.setItem('jwt',${JSON.stringify(token)});`);
    await send('Page.navigate', { url: `${baseUrl}/dashboard` });
    await waitForUi();
    for (const route of screens) {
      const text = await spaNavigate(route) || '';
      if (!text.trim()) issues.placeholders.push(`${viewport.width}/${combo.theme}/${combo.lang}${route}: empty page`);
      if (/\b(undefined|null|NaN)\b/.test(text)) issues.placeholders.push(`${viewport.width}/${combo.theme}/${combo.lang}${route}: raw placeholder text`);
      const overflow = JSON.parse(await evaluate(`JSON.stringify((()=>{const els=[...document.querySelectorAll('*')].map(el=>({el,right:el.getBoundingClientRect().right,width:el.getBoundingClientRect().width})).filter(x=>x.right>innerWidth+1).sort((a,b)=>b.right-a.right).slice(0,5).map(x=>({tag:x.el.tagName,className:typeof x.el.className==='string'?x.el.className:'',right:x.right,width:x.width,overflow:getComputedStyle(x.el).overflowX}));return {has:document.documentElement.scrollWidth>innerWidth+1,inner:innerWidth,doc:document.documentElement.scrollWidth,body:document.body.scrollWidth,root:document.querySelector('#root')?.scrollWidth,main:document.querySelector('main')?.scrollWidth,els}})())`));
      if (overflow.has) issues.overflow.push({ page: `${viewport.width}/${combo.theme}/${combo.lang}${route}`, ...overflow });
      const layoutFindings = JSON.parse(await evaluate(`JSON.stringify((()=>{
        const visible=(el)=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&Number(s.opacity)>0};
        const clipped=[...document.querySelectorAll('p,span,button,a,th,td,.MuiChip-label')].filter(el=>visible(el)&&el.getBoundingClientRect().width>2&&el.getBoundingClientRect().height>2&&el.textContent.trim()&&(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2)&&getComputedStyle(el).textOverflow!=='ellipsis').slice(0,8).map(el=>({tag:el.tagName,text:el.innerText.trim().slice(0,60),scroll:[el.scrollWidth,el.scrollHeight],client:[el.clientWidth,el.clientHeight]}));
        const overlays=[...document.querySelectorAll('.MuiDialog-paper,.MuiPopover-paper,.MuiMenu-paper,.MuiTooltip-tooltip')].filter(visible).map(el=>{const r=el.getBoundingClientRect();return {tag:el.tagName,className:typeof el.className==='string'?el.className:'',rect:{left:r.left,top:r.top,right:r.right,bottom:r.bottom}}}).filter(x=>x.rect.left < -1||x.rect.top < -1||x.rect.right > innerWidth+1||x.rect.bottom > innerHeight+1).slice(0,8);
        const candidates=[...document.querySelectorAll('button,a,input,select,textarea,[role=button]')].filter(visible); const overlaps=[];
        for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){const a=candidates[i],b=candidates[j];if(a.parentElement!==b.parentElement)continue;const x=a.getBoundingClientRect(),y=b.getBoundingClientRect(),w=Math.min(x.right,y.right)-Math.max(x.left,y.left),h=Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top);if(w>2&&h>2)overlaps.push({a:a.tagName+' '+(a.innerText||a.getAttribute('aria-label')||'').slice(0,24),b:b.tagName+' '+(b.innerText||b.getAttribute('aria-label')||'').slice(0,24),area:Math.round(w*h)});}
        return {clipped,overlays,overlaps:overlaps.slice(0,8)};
      })())`));
      const pageKey = `${viewport.width}/${combo.theme}/${combo.lang}${route}`;
      if (layoutFindings.clipped.length) issues.clipping.push({ page: pageKey, elements: layoutFindings.clipped });
      if (layoutFindings.overlays.length) issues.overlays.push({ page: pageKey, elements: layoutFindings.overlays });
      if (layoutFindings.overlaps.length) issues.overlaps.push({ page: pageKey, elements: layoutFindings.overlaps });
      const a11y = JSON.parse(await evaluate(`JSON.stringify({interactive:[...document.querySelectorAll('button,a,[role="button"]')].filter(el=>!((el.getAttribute('aria-label')||el.getAttribute('title')||el.getAttribute('aria-labelledby')||el.innerText||'').trim())).slice(0,8).map(el=>el.outerHTML.slice(0,140)),inputs:[...document.querySelectorAll('input:not([type="hidden"]),textarea,select')].filter(el=>!el.hidden&&!el.hasAttribute('hidden')&&!el.hasAttribute('aria-hidden')&&el.getAttribute('tabindex')!=='-1'&&!(el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')||el.labels?.length||el.closest('label')||el.getAttribute('placeholder'))).slice(0,8).map(el=>el.outerHTML.slice(0,140))})`));
      if (a11y.interactive.length || a11y.inputs.length) issues.accessibility.push({ page: `${viewport.width}/${combo.theme}/${combo.lang}${route}`, ...a11y });
      await saveCapture(route, viewport, combo, text);
    }
  }
}

// Exercise navigation links and the employee-name profile click-through.
await spaNavigate('/dashboard');
const navClick = await evaluate(`(() => { const a=document.querySelector('a[href="/employees"]'); if(!a) return false; a.click(); return true; })()`);
await delay(500);
const employeeRoute = await evaluate('location.pathname');
if (!navClick || employeeRoute !== '/employees') issues.placeholders.push('Employees navigation click did not reach Employees.');
const profileClick = await evaluate(`(() => { const a=document.querySelector('a[href^="/employees/"]'); if(!a) return false; a.click(); return true; })()`);
await delay(500);
if (employees.length && (!profileClick || !(await evaluate('location.pathname')).startsWith('/employees/'))) issues.placeholders.push('Employee name did not open a profile.');
await spaNavigate('/dashboard');
const kpiClick = await evaluate(`(() => { const a=document.querySelector('a[href="/employees?status=active"]'); if(!a) return false; a.click(); return true; })()`);
await delay(500);
if (!kpiClick || !(await evaluate('location.pathname + location.search')).includes('/employees?status=active')) issues.placeholders.push('Active employees KPI did not open its filtered list.');

const normalizeText = (text) => String(text).replace(/\b\d{1,2}\/\d{1,2}\/\d{4},?\s+\d{1,2}:\d{2}:\d{2}\s+(?:AM|PM)\b/gi, '[time]').replace(/\s+/g, ' ').trim().split(' ').filter((word) => word !== '文').sort().join(' ');
const textIssues = baseline ? Object.entries(textManifest).filter(([key, text]) => baseline[key] !== undefined && normalizeText(baseline[key]) !== normalizeText(text)).map(([key, text]) => ({ key, before: baseline[key], after: text })) : [];
const summary = { screenshots: results.length, issues, textIssues };
writeFileSync(join(outDir, 'text-manifest.json'), JSON.stringify(textManifest, null, 2));
writeFileSync(join(root, '.dev', 'ui-visual-check.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
ws.close();
try { process.kill(browser.pid); } catch { /* Edge may already have exited */ }
