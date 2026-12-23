import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const i18nPath = path.join(root, 'apps', 'desktop', 'src', 'i18n.ts');
const sourceRoot = path.join(root, 'apps', 'desktop', 'src');
const source = fs.readFileSync(i18nPath, 'utf8');
const dictionaries = new Map();
for (const locale of ['en', 'fr', 'ar']) {
  const match = source.match(new RegExp(`const ${locale}[^=]*= \\{([\\s\\S]*?)\\n\\};`));
  if (!match) throw new Error(`Could not find ${locale} translation dictionary in ${i18nPath}`);
  const keys = new Set([...match[1].matchAll(/(?:^|,)\s*([A-Za-z_][A-Za-z0-9_]*)\s*:/gm)].map((item) => item[1]));
  dictionaries.set(locale, keys);
}
const en = dictionaries.get('en');
const dictionaryErrors = [];
for (const locale of ['fr', 'ar']) {
  for (const key of en) if (!dictionaries.get(locale).has(key)) dictionaryErrors.push(`Missing ${locale} translation: ${key}`);
  for (const key of dictionaries.get(locale)) {
    const pluralBase = key.replace(/_(zero|one|two|few|many|other)$/, '');
    if (!en.has(key) && !(locale === 'ar' && en.has(pluralBase))) dictionaryErrors.push(`Unknown ${locale} translation key: ${key}`);
  }
}
const englishBlock = source.match(/const en = \{([\s\S]*?)\n\};/)?.[1] || '';
const countKeys = [...englishBlock.matchAll(/(?:^|,)\s*([A-Za-z_][A-Za-z0-9_]*):\s*'[^']*\{\{count\}\}[^']*'/gm)].map((item) => item[1]).filter((key) => key !== 'pagination');
const pluralCategories = { pluralEn: ['one', 'other'], pluralFr: ['one', 'other'], pluralAr: ['zero', 'one', 'two', 'few', 'many', 'other'] };
for (const [name, categories] of Object.entries(pluralCategories)) {
  const match = source.match(new RegExp(`const ${name} = \\{([\\s\\S]*?)\\n\\};`));
  if (!match) { dictionaryErrors.push(`Missing plural dictionary ${name}`); continue; }
  const keys = new Set([...match[1].matchAll(/(?:^|,)\s*([A-Za-z_][A-Za-z0-9_]*)\s*:/gm)].map((item) => item[1]));
  for (const base of countKeys) for (const category of categories) if (!keys.has(`${base}_${category}`)) dictionaryErrors.push(`Missing ${name} plural: ${base}_${category}`);
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(file);
    return /\.(tsx|ts)$/.test(entry.name) && file !== i18nPath ? [file] : [];
  });
}
const errors = [];
for (const file of walk(sourceRoot)) {
  const content = fs.readFileSync(file, 'utf8');
  for (const match of content.matchAll(/\bt\(\s*(['"])([^'"\n]+)\1/g)) {
    const key = match[2];
    if (key.includes('${')) continue;
    if (!en.has(key)) errors.push(`${path.relative(root, file)}: missing translation key ${key}`);
  }
}
// Rule metadata and simulator enums pass translation keys to t() dynamically.
// Keep their key sources in this check so a typo cannot silently render raw.
const rulesSource = fs.readFileSync(path.join(sourceRoot, 'pages', 'RulesPage.tsx'), 'utf8');
for (const match of rulesSource.matchAll(/(?:label|help):\s*'([^']+)'|\[['"][^'"]+['"],\s*'([^']+)'\]/g)) {
  const key = match[1] || match[2];
  if (!en.has(key)) errors.push(`RulesPage.tsx: missing dynamic translation key ${key}`);
}
for (const key of [...en].filter((value) => value.startsWith('simulatorScenario_') || value.startsWith('simulatorFailure_'))) {
  for (const locale of ['fr', 'ar']) if (!dictionaries.get(locale).has(key)) errors.push(`Missing ${locale} dynamic simulator translation: ${key}`);
}
if (dictionaryErrors.length || errors.length) throw new Error([...dictionaryErrors, ...errors].join('\n'));
console.log(`i18n check passed: ${en.size} keys are present in en/fr/ar; all static t() keys resolve.`);
