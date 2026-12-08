import { readFileSync } from 'node:fs';
import { tasks as archivedTasks, passages as archivedPassages } from '../server/seed/ruege-data.js';
import { seedOid } from '../server/lib/catalog.js';
import { scoreAnswer } from '../shared/scoring.js';
import { reviewInstruction } from './content/normalize.mjs';
import { russian } from '../shared/subjects/russian.js';
import { rules } from '../shared/subjects/russian-rules.js';

const bank = JSON.parse(readFileSync(new URL('../server/seed/src/new-bank.json', import.meta.url), 'utf8'));
const metadata = new Map(russian.tasks.map((task) => [task.n, task]));
const ruleKeys = new Set(rules.map((rule) => rule.key));
const normalize = (value) => String(value ?? '').normalize('NFC').replace(/\s+/gu, ' ').trim();

const issues = [];
const duplicates = new Map();
const topics = new Map();
const topicFrequency = new Map();
for (const task of bank.tasks) {
  const key = JSON.stringify([task.n, normalize(task.topic)]);
  topicFrequency.set(key, (topicFrequency.get(key) ?? 0) + 1);
}
for (const [source, tasks, passages] of [
  ['активный', bank.tasks, bank.passages],
  ['архив', archivedTasks, archivedPassages],
]) {
  const texts = new Map(passages.map((passage) => [passage.seedKey, passage.body]));
  for (const task of tasks) {
    const id = String(seedOid(task.seedKey));
    const meta = metadata.get(task.n);
    const add = (problem, fix, priority) => issues.push([id, source, task.n, problem, fix, priority]);
    const topic = normalize(task.topic);
    const essay = task.answerType === 'essay';
    if (topic) {
      if (!topics.has(task.n)) topics.set(task.n, new Set());
      topics.get(task.n).add(topic);
    } else add('Тема отсутствует', 'Сопоставить с номером и проверить по условию', 'Высокий');
    if (!meta || !meta.types.some(([type]) => type === task.type)) {
      add('Тип отсутствует или отсутствует в справочнике номера', 'Сверить тип по условию', 'Высокий');
    }
    if (![1, 2, 3].includes(task.difficulty)) add('Некорректная или отсутствующая сложность', 'Разметить сложность', 'Высокий');
    if (!normalize(task.explanation)) add('Нет объяснения', 'Добавить разбор с опорой на условие', 'Высокий');
    if (task.n !== 27 && !normalize(task.answer)) {
      add('Нет ключа', 'Сверить с первоисточником и проверить решением', 'Критический');
    } else if (task.n !== 27 && task.answerStatus !== 'ok') {
      add('Ключ требует проверки', 'Подтвердить ответ разбором', 'Высокий');
    }
    if (meta && !essay && task.answerStatus === 'ok' && normalize(task.answer)) {
      const scoringTask = { ...task, auto: meta.auto, max: meta.max };
      if (task.answer.split('|').some((answer) => !scoreAnswer(scoringTask, answer).correct)) {
        add('Проверка отклоняет сохранённый ключ', 'Сверить разделители и формат ключа', 'Критический');
      }
    }
    if (task.n === 22 && !task.matching && reviewInstruction(task.instruction, task.body) !== task.instruction) {
      add('Инструкция требует пять ответов при четырёх пропусках', 'Указать порядок А, Б, В, Г', 'Высокий');
    }
    if (meta && task.answerType !== meta.answer) {
      add('Формат ответа расходится с метаданными номера', 'Проверить формат по условию и правила проверки', 'Высокий');
    }
    if (task.passage && !texts.has(task.passage)) add('Отсутствует исходный текст', 'Восстановить ссылку на текст', 'Критический');
    if (meta?.text && !task.passage) add('Нет отдельной ссылки на исходный текст', 'Проверить, включён ли текст в условие', 'Высокий');
    if (!normalize(task.instruction) && !normalize(task.body) && !task.matching?.left?.length) {
      add('Пустое условие', 'Восстановить условие из источника', 'Критический');
    }
    if (/(?:^|\n)\s*(?:правильный\s+)?ответ\s*:\s*[^\n]/iu.test(task.body ?? '')) {
      add('В условии есть строка с пометкой «Ответ»', 'Проверить, раскрывает ли строка ключ или является частью исходного текста', 'Высокий');
    }
    if (task.rules?.some((key) => !ruleKeys.has(key))) {
      add('Неизвестный ключ правила', 'Сверить привязку к справочнику правил', 'Высокий');
    }
    if (topic && source === 'активный' && topicFrequency.get(JSON.stringify([task.n, topic])) === 1) {
      add('Тема встречается только один раз у этого номера', 'Проверить соответствие темы условию', 'Средний');
    }
    if (essay && task.n === 27 && normalize(task.answer)) {
      add('У сочинения заполнен ключ', 'Проверить источник и критерии ручной оценки', 'Средний');
    }

    const fingerprint = JSON.stringify([
      normalize(task.instruction), normalize(task.body), normalize(texts.get(task.passage)),
      task.matching && [task.matching.leftTitle, task.matching.rightTitle, task.matching.left, task.matching.right],
    ]);
    if (!duplicates.has(fingerprint)) duplicates.set(fingerprint, []);
    duplicates.get(fingerprint).push({ id, source, n: task.n });
  }
}
for (const group of duplicates.values()) {
  if (group.length < 2) continue;
  const ids = group.map((task) => task.id).join(', ');
  for (const { id, source, n } of group) {
    issues.push([id, source, n, 'Совпадение условия и текста', 'Сверить ключи и источники группы ' + ids, 'Средний']);
  }
}

if (process.argv.includes('--issues')) {
  const csv = (row) => row.map((field) => '"' + String(field).replaceAll('"', '""') + '"').join(',');
  console.log(csv(['ID задания', 'Банк', 'Номер ЕГЭ', 'Проблема', 'Как исправить', 'Приоритет']));
  for (const issue of issues) console.log(csv(issue));
} else {
  console.log('| № | Тема по справочнику | Темы в банке | Подтипы | Формат | Правила |');
  console.log('|---|---|---|---|---|---|');
  for (const { n, title, types, answer, auto, rules: keys } of russian.tasks) {
    console.log(`| ${n} | ${title} | ${[...(topics.get(n) ?? [])].join('; ')} | ${types.map(([, label]) => label).join('; ')} | ${answer}${auto ? ' / ' + auto : ''} | ${keys.join(', ')} |`);
  }
}
