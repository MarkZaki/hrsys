import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(root, 'apps', 'desktop', 'src');
const allow = new Set(['Tickin', 'ZKTeco', 'ADMS', 'TCP/IP', 'EGP', 'USD', 'EUR', 'IP', 'CSV', 'XLS', 'XLSX', 'PDF', 'ZIP', 'JSON', 'USB', 'HTTP', 'LAN']);
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(file) : /\.tsx$/.test(entry.name) ? [file] : [];
});
const findings = [];
for (const file of walk(sourceRoot)) {
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/>([^<>]*?)<\/[A-Za-z]/g)) {
    const text = match[1].trim();
    if (!/^[A-Za-z][A-Za-z0-9 ,.!?'’():/-]*$/.test(text) || /^[A-Za-z]$/.test(text) || allow.has(text)) continue;
    if (/^(?:\d+|[\d\s.,:/–—-]+)$/.test(text)) continue;
    const line = source.slice(0, match.index).split('\n').length;
    findings.push(`${path.relative(root, file)}:${line}: hardcoded JSX text: ${text}`);
  }
  for (const match of source.matchAll(/\b(label|title|placeholder|helperText|aria-label)="([^"]+)"/g)) {
    const text = match[2];
    if (!/[A-Za-z]/.test(text) || allow.has(text)) continue;
    const line = source.slice(0, match.index).split('\n').length;
    findings.push(`${path.relative(root, file)}:${line}: hardcoded ${match[1]}: ${text}`);
  }
}
if (findings.length) throw new Error(findings.join('\n'));
console.log('UI literal check passed: no unapproved English JSX text or label/placeholder/title literals.');
