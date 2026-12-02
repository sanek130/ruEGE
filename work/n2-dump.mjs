// Выгрузка: аккуратно собирает N2 в валидный модуль.
import { writeFileSync, readFileSync } from 'node:fs';
const src = readFileSync('work/n2-answers.mjs', 'utf8');
writeFileSync('/tmp/n2-backup.mjs', src);
console.log('бэкап сделан, длина', src.length);
