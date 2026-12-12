import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../apps/desktop/dist');
const forbidden = ['localhost:8787', 'SIMULATOR_ENABLED=true', '/__styleguide', 'sourceMappingURL='];
function visit(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) visit(file);
    else {
      const content = fs.readFileSync(file);
      if (file.endsWith('.map')) throw new Error(`Production source map found: ${file}`);
      const text = content.toString('utf8');
      for (const marker of forbidden) if (text.includes(marker)) throw new Error(`Production bundle contains forbidden marker "${marker}" in ${file}`);
    }
  }
}
visit(root);
console.log('Production bundle check passed: no simulator endpoint, styleguide, debug flag or source map.');
