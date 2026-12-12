import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const api = path.join(root, 'apps', 'api');
execFileSync(process.execPath, [path.join(root, 'scripts', 'make-icons.mjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'generate'], { cwd: api, stdio: 'inherit' });
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.json'], { cwd: api, stdio: 'inherit' });
const generated = path.join(api, 'src', 'generated-client');
const generatedTarget = path.join(api, 'dist', 'generated-client');
mkdirSync(generatedTarget, { recursive: true });
cpSync(generated, generatedTarget, { recursive: true, force: true });
