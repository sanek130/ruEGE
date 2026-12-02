// Экспорт заданий для ручного разбора: по номерам, с текстом и формулировкой.
import fs from 'node:fs';

const d = fs.readFileSync('server/seed/ruege-data.js', 'utf8');
const grab = (name) => {
  const i = d.indexOf('export const ' + name + ' = ');
  const s = d.indexOf('[', i);
  let dep = 0, j = s;
  for (; j < d.length; j++) {
    if (d[j] === '[') dep++;
    else if (d[j] === ']') { dep--; if (!dep) break; }
  }
  return JSON.parse(d.slice(s, j + 1));
};
const tasks = grab('tasks');
const passages = grab('passages');
const pass = Object.fromEntries(passages.map((p) => [p.seedKey, p]));

const nums = (process.argv[2] || '4,15').split(',').map(Number);
for (const n of nums) {
  const list = tasks.filter((t) => t.n === n);
  const out = list.map((t, i) => {
    const p = pass[t.passage];
    return [
      `#### ${i + 1}/${list.length} · ${t.seedKey}`,
      `ИНСТРУКЦИЯ: ${t.instruction}`,
      p ? `ТЕКСТ: ${p.body}` : '',
      t.body ? `ЗАДАНИЕ:\n${t.body}` : '',
      `ПРАВИЛА: ${(t.rules || []).join(', ')}  |  тип ответа: ${t.answerType}`,
      '',
    ].filter(Boolean).join('\n');
  });
  fs.writeFileSync(`work/n${n}.md`, `# Задание ${n} — ${list.length} шт.\n\n` + out.join('\n'), 'utf8');
  console.log(`work/n${n}.md: ${list.length} заданий, ${(fs.statSync(`work/n${n}.md`).size / 1024).toFixed(0)} КБ`);
}
