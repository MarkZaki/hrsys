import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root = path.resolve(import.meta.dirname, '..');
const desktop = JSON.parse(fs.readFileSync(path.join(root, 'apps/desktop/package.json'), 'utf8'));
let commit = process.env.GIT_COMMIT || '';
if (!commit) { try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(); } catch {} }
const metadata = { version: desktop.version, buildNumber: process.env.BUILD_NUMBER || 'local', commit };
fs.writeFileSync(path.join(root, 'apps/desktop/dist/build-meta.json'), JSON.stringify(metadata, null, 2));
