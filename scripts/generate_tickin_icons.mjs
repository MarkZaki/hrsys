import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const publicDir = join(root, 'apps/desktop/public');
const svg = join(publicDir, 'tickin-logo.svg');
const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean).map((dir) => join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find(existsSync);
if (!existsSync(svg) || !edge) throw new Error('Logo SVG or local Edge was not found.');
const profile = join(root, '.dev', `edge-icon-render-${process.pid}`); mkdirSync(profile, { recursive: true });
const child = spawn(edge, ['--headless', '--disable-gpu', '--no-first-run', '--disable-extensions', '--disable-sync', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { detached: true, stdio: 'ignore', windowsHide: true }); child.unref();
const portFile = join(profile, 'DevToolsActivePort'); let port = 0;
for (let i = 0; i < 40 && !port; i++) { if (existsSync(portFile)) port = Number(readFileSync(portFile, 'utf8').split(/\r?\n/)[0]); else await delay(250); }
if (!port) throw new Error('Edge DevTools did not start.');
const endpoint = `http://127.0.0.1:${port}`;
const target = await (await fetch(`${endpoint}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolveOpen, reject) => { ws.addEventListener('open', resolveOpen, { once: true }); ws.addEventListener('error', reject, { once: true }); });
let id = 0; const pending = new Map();
ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data.toString()); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((resolveCommand, reject) => { const current = ++id; pending.set(current, (m) => m.error ? reject(new Error(m.error.message)) : resolveCommand(m.result)); ws.send(JSON.stringify({ id: current, method, params })); });
const svgData = `data:image/svg+xml;base64,${readFileSync(svg).toString('base64')}`;
await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 512, height: 512, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'about:blank' });
const sizes = [16, 32, 180, 192, 256, 512];
const images = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async()=>{const image=new Image();image.src=${JSON.stringify(svgData)};await image.decode();return await Promise.all(${JSON.stringify(sizes)}.map(async size=>{const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;canvas.getContext('2d').drawImage(image,0,0,size,size);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return [size,btoa(binary)];}));})()` });
if (images.exceptionDetails) throw new Error(images.exceptionDetails.text);
const pngs = Object.fromEntries(images.result.value.map(([size, base64]) => [size, Buffer.from(base64, 'base64')]));
for (const size of [16, 32, 180, 192, 512]) writeFileSync(join(publicDir, size === 180 ? 'apple-touch-icon.png' : `tickin-icon-${size}.png`), pngs[size]);
const png = pngs[256]; const header = Buffer.alloc(22); header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4); header.writeUInt8(0, 6); header.writeUInt8(0, 7); header.writeUInt8(0, 8); header.writeUInt8(0, 9); header.writeUInt16LE(1, 10); header.writeUInt16LE(32, 12); header.writeUInt32LE(png.length, 14); header.writeUInt32LE(22, 18);
writeFileSync(join(publicDir, 'favicon.ico'), Buffer.concat([header, png]));
ws.close(); try { process.kill(child.pid); } catch { /* edge exited */ }
console.log(JSON.stringify({ generated: [...sizes, 'favicon.ico'] }));

