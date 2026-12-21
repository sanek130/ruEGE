// Валидация staging по контракту импорта (mega/parser-contract.md, task-full.schema.json).
// Запуск: node tools/verify-staging.mjs  (npm run verify:staging)
// Падает (exit 1) при нарушении структуры/схемы. Critical-gaps — не ошибка структуры:
// это состояние draft, они печатаются как сводка блокеров для ревью.

import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const err = (m) => errors.push(m);

const schema = JSON.parse(readFileSync(resolve(root, 'mega/task-full.schema.json'), 'utf8'));
const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(schema);

const stagingDir = resolve(root, 'staging');
if (!existsSync(stagingDir)) { console.error('нет каталога staging/'); process.exit(1); }

const variants = readdirSync(stagingDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^\S+-\d\d$/.test(d.name) && existsSync(resolve(stagingDir, d.name, 'tasks')))
  .map((d) => d.name);
if (!variants.length) { console.error('в staging нет ни одного варианта (<subject>-NN/tasks/)'); process.exit(1); }

const seenSeedKeys = new Set();
let total = 0;
const byPriority = { critical: [], major: [], minor: [] };
const gapsCount = { critical: 0, major: 0, minor: 0 };

for (const variant of variants.sort()) {
  const tasksDir = resolve(stagingDir, variant, 'tasks');
  const manifestPath = resolve(stagingDir, variant, 'manifest.json');
  const manifest = existsSync(manifestPath)
    ? JSON.parse(readFileSync(manifestPath, 'utf8'))
    : null;
  if (!manifest) err(`${variant}: нет manifest.json`);
  if (manifest && manifest.variant !== variant.split('-').pop())
    err(`${variant}: manifest.variant="${manifest.variant}" не совпадает с каталогом`);

  const taskFiles = readdirSync(tasksDir).filter((f) => f.endsWith('.json')).sort();
  if (!taskFiles.length) { err(`${variant}: нет заданий в tasks/`); continue; }

  for (const file of taskFiles) {
    const p = resolve(tasksDir, file);
    let t;
    try { t = JSON.parse(readFileSync(p, 'utf8')); } catch (e) { err(`${variant}/${file}: битый JSON — ${e.message}`); continue; }
    total += 1;
    const k = t.seedKey || '(нет seedKey)';

    // 1. Схема TaskFull
    if (!validate(t)) {
      err(`${variant}/${file}: схема TaskFull — ${validate.errors.map((e) => `${e.instancePath || '/'} ${e.keyword} ${JSON.stringify(e.params)}`).join('; ')}`);
    }
    // 2. seedKey == имя файла, уникален
    if (t.seedKey !== file.replace(/\.json$/, '')) err(`${variant}/${file}: seedKey "${t.seedKey}" != имени файла`);
    if (seenSeedKeys.has(k)) err(`дубль seedKey ${k}`);
    seenSeedKeys.add(k);
    // 3. type = <subject>.<n>.<subtype>
    if (!t.type?.startsWith(`${t.subject}.${t.n}.`)) err(`${variant}/${file}: type "${t.type}" не начинается с "${t.subject}.${t.n}."`);
    // 4. gaps: taskN совпадает, поля заполнены, уникальность по field+what
    const gaps = t.meta?.gaps || [];
    const gapKeys = new Set();
    for (const g of gaps) {
      if (g.taskN !== t.n) err(`${variant}/${file}: gap.taskN=${g.taskN} != n=${t.n}`);
      for (const fld of ['field', 'priority', 'what', 'howToFix'])
        if (!g[fld]) err(`${variant}/${file}: gap без "${fld}"`);
      if (!g.howToFix?.startsWith('TODO(слабая-модель):')) err(`${variant}/${file}: howToFix без метки TODO(слабая-модель) — ${g.field}`);
      const gk = `${g.field}|${g.what}`;
      if (gapKeys.has(gk)) err(`${variant}/${file}: дубль gap ${gk}`);
      gapKeys.add(gk);
      gapsCount[g.priority] = (gapsCount[g.priority] || 0) + 1;
      byPriority[g.priority]?.push(`${k} №${g.taskN} ${g.field}`);
    }
    // 5. главы видео: глава на каждое решение + крайние
    const ch = t.assets?.media?.video?.chapters || [];
    const solIdx = new Set(ch.filter((c) => c.solutionIndex !== null && c.solutionIndex !== undefined).map((c) => c.solutionIndex));
    if (solIdx.size !== (t.solutions?.length ?? 0))
      err(`${variant}/${file}: главы покрывают ${solIdx.size} решений, а solutions=${t.solutions?.length ?? 0}`);
    // 6. статус draft/private — публикация не разрешена
    if (t.pipelineStatus !== 'draft') err(`${variant}/${file}: pipelineStatus="${t.pipelineStatus}" (для импорта допустим только draft)`);
    if (t.visibility !== 'private') err(`${variant}/${file}: visibility="${t.visibility}" (для импорта допустим только private)`);
    // 7. sourceRef обязателен
    if (!t.meta?.sourceRef) err(`${variant}/${file}: нет meta.sourceRef`);
  }
}

// Сводка
console.log(`staging: ${variants.length} вариант(ов), ${total} заданий`);
for (const pri of ['critical', 'major', 'minor'])
  console.log(`  ${pri}: ${gapsCount[pri]}`);
if (gapsCount.critical) {
  console.log(`  ⚠ блокировка публикации (critical):`);
  for (const line of byPriority.critical) console.log(`    ${line}`);
}
if (errors.length) {
  console.error(`\n✖ Ошибок структуры: ${errors.length}`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log('\n✔ Проверка staging пройдена (структура и схема). Critical-gaps — это состояние draft, не ошибка.');