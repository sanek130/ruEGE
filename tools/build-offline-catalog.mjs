import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { annotateWordGaps } from '../server/seed/gap-notes.js';
import { tasks as engineExampleTasks } from '../server/seed/engine-example.js';
import { lessons } from '../server/seed/lessons.js';
import { theory as seedTheoryRu } from '../server/seed/theory.js';
import { russian } from '../shared/subjects/russian.js';
import { rules as russianRules } from '../shared/subjects/russian-rules.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const outDir = path.join(root, 'prototypes/ege-study/public/data');
mkdirSync(outDir, { recursive: true });

const bank = JSON.parse(readFileSync(path.join(root, 'server/seed/src/new-bank.json'), 'utf8'));

const tasks = bank.tasks.map((t) => {
  const meta = russian.tasks[t.n - 1];
  const body = annotateWordGaps(t, meta?.letters);
  const item = {
    id: t.seedKey,
    subject: 'russian',
    n: t.n,
    sourceId: t.sourceId || '',
    topic: t.topic || meta?.title || `Задание ${t.n}`,
    difficulty: t.difficulty || 1,
    instruction: t.instruction || '',
    body,
    answer: t.answer ?? '',
    answerType: t.answerType || meta?.answer || 'digits',
    max: meta?.max ?? 1,
  };
  if (t.passage) item.passage = t.passage;
  if (t.matching?.left?.length) item.matching = t.matching;
  if (t.hints?.length) item.hints = t.hints;
  if (t.explanation) item.explanation = t.explanation;
  if (t.rules?.length) item.rules = t.rules;
  else if (meta?.rules?.length) item.rules = meta.rules;
  return item;
});

const passages = Object.fromEntries(
  bank.passages.map((p) => [
    p.seedKey,
    {
      id: p.seedKey,
      title: p.title || 'Исходный текст',
      body: p.body || '',
      source: p.source || '',
    },
  ]),
);

const variants = bank.variants.map((v) => ({
  id: v.seedKey,
  subject: v.subject || 'russian',
  title: v.title,
  description: v.description || '',
  kind: v.kind || 'exam',
  tasks: v.tasks || [],
  timeLimit: v.settings?.timeLimit || (v.kind === 'exam' ? 210 : 30),
}));

const engineTasks = engineExampleTasks.map((t) => ({
  id: t.seedKey,
  subject: t.subject === 'informatics' ? 'cs' : t.subject === 'math' ? 'math' : t.subject,
  n: t.n || 1,
  sourceId: t.seedKey.toUpperCase(),
  topic: t.topic || 'Задание',
  difficulty: t.difficulty || 1,
  instruction: t.instruction || '',
  body: t.body || '',
  answer: t.answer ?? '',
  answerType: t.answerType || 'word',
  max: 1,
  tools: t.tools || [],
  solutions: t.solutions || [],
}));

const theory = seedTheoryRu.map((article) => {
  const match = article.slug.match(/^zadanie-(\d+)$/);
  const n = Number(match?.[1]);
  if (!lessons[n]) return article;
  const [notes, , ...examples] = lessons[n];
  const quick = examples
    .slice(0, 3)
    .map(([context, , answer, , , why]) => `- **${context}** → ${answer}. ${why}`)
    .join('\n');
  return {
    slug: article.slug,
    n: article.n || (n ? [n] : []),
    subject: article.subject || 'russian',
    title: `Задание ${n}. ${russian.tasks[n - 1]?.title || article.title}`,
    summary: article.summary || '',
    body: `## Как решать\n\n${notes}\n\n## Примеры\n\n${quick}\n\n---\n\n${article.body}`,
  };
});

const catalogPayload = {
  tasks,
  passages,
  variants,
  engineTasks,
  rules: russianRules,
};

const catalogPath = path.join(outDir, 'catalog.json');
const theoryPath = path.join(outDir, 'theory.json');
writeFileSync(catalogPath, JSON.stringify(catalogPayload));
writeFileSync(theoryPath, JSON.stringify(theory));

console.log(
  `Built offline catalog: ${tasks.length} Russian tasks, ${Object.keys(passages).length} passages, ${variants.length} variants, ${engineTasks.length} engine tasks, ${russianRules.length} rules, ${theory.length} theory articles.`,
);
