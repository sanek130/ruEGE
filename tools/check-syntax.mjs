import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.(?:js|mjs)$/.test(entry.name) ? [path] : [];
  });
}

const files = ['public/js', 'server', 'shared', 'tools'].flatMap(sources);
let failed = 0;
for (const path of files) {
  const result = spawnSync(process.execPath, ['--check', path], { stdio: 'inherit' });
  if (result.status !== 0) failed++;
}
console.log(`Проверено JS-модулей: ${files.length}. С ошибками: ${failed}.`);
process.exitCode = failed ? 1 : 0;
