import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const require = createRequire(join(root, 'apps/desktop/package.json'));
const { chromium } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const env = Object.fromEntries(readFileSync(join(root, '.dev/runtime.env'), 'utf8').split(/\r?\n/).filter((line) => line && !line.startsWith('#')).map((line) => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1)]; }));
const baseUrl = `http://localhost:${env.WEB_HOST_PORT || '5173'}`;
const apiUrl = `http://127.0.0.1:${env.API_HOST_PORT || '3000'}`;
const loginResponse = await fetch(`${apiUrl}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier: env.SEED_ADMIN_USERNAME, password: env.SEED_ADMIN_PASSWORD }) });
if (!loginResponse.ok) throw new Error(`Login check failed (${loginResponse.status}).`);
const { token } = await loginResponse.json();
const employeesResponse = await fetch(`${apiUrl}/employees`, { headers: { authorization: `Bearer ${token}` } });
const employees = employeesResponse.ok ? await employeesResponse.json() : [];
const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean).map((dir) => join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find(existsSync);
if (!edge) throw new Error('Microsoft Edge is required for the local Playwright run.');
const output = resolve(root, process.env.UI_OUT_DIR || 'design/polish/after'); mkdirSync(output, { recursive: true });
const baseline = process.env.UI_TEXT_BASELINE ? JSON.parse(readFileSync(resolve(root, process.env.UI_TEXT_BASELINE), 'utf8')) : null;
const browser = await chromium.launch({ headless: true, executablePath: edge, args: ['--disable-extensions', '--disable-sync', '--no-first-run'] });
const issues = { pageErrors: [], consoleErrors: [], externalRequests: [], overflow: [], clipping: [], overlays: [], overlaps: [], placeholders: [], accessibility: [], axeSerious: [], axeCritical: [] };
const screenshots = []; const manifest = {};
const routes = ['/dashboard', '/devices', '/employees', ...(employees[0] ? [`/employees/${employees[0].id}`] : []), '/attendance', '/reports', '/payroll', '/rules', '/backup', '/users', '/__styleguide'];
const widths = (process.env.UI_WIDTHS || process.env.UI_WIDTH || '1024,1366,1536,1920').split(',').map(Number);
const combos = [{ theme:'light',lang:'en' },{ theme:'dark',lang:'en' },{ theme:'light',lang:'ar' },{ theme:'dark',lang:'ar' }].filter(x=>(!process.env.UI_THEME||x.theme===process.env.UI_THEME)&&(!process.env.UI_LANG||x.lang===process.env.UI_LANG));
const selectedRoutes = process.env.UI_ROUTE ? [process.env.UI_ROUTE] : process.env.UI_ROUTES ? process.env.UI_ROUTES.split(',').map(x=>x.trim()).filter(Boolean) : routes;
const normalize = (text) => String(text).replace(/\b\d{1,2}\/\d{1,2}\/\d{4},?\s+\d{1,2}:\d{2}:\d{2}\s+(?:AM|PM)\b/gi,'[time]').replace(/\s+/g,' ').trim().split(' ').filter(word=>word!=='文').sort().join(' ');

for (const width of widths) for (const combo of combos) {
  const context = await browser.newContext({ viewport: { width, height: Math.max(768, Math.round(width * .6944)) }, deviceScaleFactor: 1 });
  await context.addInitScript(({theme,lang,jwt}) => { localStorage.setItem('hr-theme',theme);localStorage.setItem('hr-language',lang);if(jwt)localStorage.setItem('jwt',jwt);else localStorage.removeItem('jwt'); }, { ...combo, jwt: '' });
  const page = await context.newPage();
  page.on('pageerror', error=>issues.pageErrors.push(`${width}/${combo.theme}/${combo.lang}: ${error.message}`));
  page.on('console', message=>{if(message.type()==='error')issues.consoleErrors.push(`${width}/${combo.theme}/${combo.lang}: ${message.text()}`);});
  page.on('request', request=>{const u=new URL(request.url());if(['http:','https:'].includes(u.protocol)&&u.origin!==baseUrl)issues.externalRequests.push(request.url());});
  const save = async (route,text) => { const file=`${route.slice(1).replaceAll('/','-')||'home'}-${combo.theme}-${combo.lang}-${width}.png`;await page.screenshot({path:join(output,file),animations:'disabled'});screenshots.push(file);manifest[`${width}/${combo.theme}/${combo.lang}${route}`]=text.replace(/\s+/g,' ').trim(); };
  const go = async route => { await page.goto(`${baseUrl}${route}`,{waitUntil:'domcontentloaded'});await page.waitForTimeout(Number(process.env.UI_WAIT_MS||700));return page.locator('body').innerText().catch(()=> ''); };
  let text = await go('/'); await save('/login',text);
  for (const route of ['/forgot-password','/set-password']) { text=await go(route);await save(route,text); }
  await context.addInitScript(({theme,lang,jwt})=>{localStorage.setItem('hr-theme',theme);localStorage.setItem('hr-language',lang);localStorage.setItem('jwt',jwt);},{...combo,jwt:token});
  for (const route of selectedRoutes) {
    text=await go(route);
    if(!text.trim())issues.placeholders.push(`${width}/${combo.theme}/${combo.lang}${route}: empty page`);
    if(/\b(undefined|null|NaN)\b/.test(text))issues.placeholders.push(`${width}/${combo.theme}/${combo.lang}${route}: raw placeholder`);
    const findings=await page.evaluate(()=>{
      const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>2&&r.height>2&&s.visibility!=='hidden'&&s.display!=='none'&&Number(s.opacity)>0};
      const clipped=[...document.querySelectorAll('p,span,button,a,th,td,.MuiChip-label')].filter(el=>visible(el)&&el.textContent.trim()&&(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2)&&getComputedStyle(el).textOverflow!=='ellipsis').slice(0,8).map(el=>({tag:el.tagName,text:el.innerText.trim().slice(0,60)}));
      const overlays=[...document.querySelectorAll('.MuiDialog-paper,.MuiPopover-paper,.MuiMenu-paper,.MuiTooltip-tooltip')].filter(visible).map(el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom}}).filter(r=>r.left < -1||r.top < -1||r.right>innerWidth+1||r.bottom>innerHeight+1).slice(0,8);
      const controls=[...document.querySelectorAll('button,a,input,select,textarea,[role=button]')].filter(visible),overlaps=[];
      for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){if(controls[i].parentElement!==controls[j].parentElement)continue;const a=controls[i].getBoundingClientRect(),b=controls[j].getBoundingClientRect(),w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>2&&h>2)overlaps.push({a:controls[i].innerText.slice(0,28),b:controls[j].innerText.slice(0,28)});}
      const names=[...document.querySelectorAll('button,a,[role=button]')].filter(el=>!(el.getAttribute('aria-label')||el.getAttribute('title')||el.getAttribute('aria-labelledby')||el.innerText||'').trim()).slice(0,8).map(el=>el.outerHTML.slice(0,140));
      const noInputName=[...document.querySelectorAll('input:not([type=hidden]),textarea,select')].filter(el=>!el.hidden&&!el.hasAttribute('hidden')&&!el.hasAttribute('aria-hidden')&&el.getAttribute('tabindex')!=='-1'&&!(el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')||el.labels?.length||el.closest('label')||el.getAttribute('placeholder'))).slice(0,8).map(el=>el.outerHTML.slice(0,140));
      return {pageOverflow:document.documentElement.scrollWidth>innerWidth+1,doc:document.documentElement.scrollWidth,innerWidth,clipped,overlays,overlaps:overlaps.slice(0,8),names,noInputName};
    });
    const key=`${width}/${combo.theme}/${combo.lang}${route}`;
    if(findings.pageOverflow)issues.overflow.push({page:key,...findings});
    if(findings.clipped.length)issues.clipping.push({page:key,elements:findings.clipped});
    if(findings.overlays.length)issues.overlays.push({page:key,elements:findings.overlays});
    if(findings.overlaps.length)issues.overlaps.push({page:key,elements:findings.overlaps});
    if(findings.names.length||findings.noInputName.length)issues.accessibility.push({page:key,interactive:findings.names,inputs:findings.noInputName});
    if(width===1366){const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();for(const violation of axe.violations.filter(item=>['serious','critical'].includes(item.impact))){const record={page:key,id:violation.id,impact:violation.impact,help:violation.help,nodes:violation.nodes.map(node=>node.target)};(violation.impact==='critical'?issues.axeCritical:issues.axeSerious).push(record);}}
    await save(route,text);
  }
  await context.close();
}
const textIssues=baseline?Object.entries(manifest).filter(([key,text])=>baseline[key]!==undefined&&normalize(baseline[key])!==normalize(text)).map(([key,text])=>({key,before:baseline[key],after:text})):[];
writeFileSync(join(output,'text-manifest.json'),JSON.stringify(manifest,null,2));
const summary={screenshots:screenshots.length,issues,textIssues};writeFileSync(join(root,'.dev/ui-visual-check-playwright.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));await browser.close();
