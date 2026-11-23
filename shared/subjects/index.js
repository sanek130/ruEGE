import russian from './russian.js';

// Активные предметы. Новый предмет = новый файл каталога + запись здесь.
export const subjects = { russian };

// Предметы, которые показываются на главной как «скоро»
export const upcoming = [
  { slug: 'math', title: 'Математика' },
  { slug: 'social', title: 'Обществознание' },
  { slug: 'literature', title: 'Литература' },
  { slug: 'history', title: 'История' },
  { slug: 'english', title: 'Английский язык' },
];

export function getSubject(slug = 'russian') {
  return subjects[slug] || null;
}

export function taskMeta(subject, n) {
  const s = typeof subject === 'string' ? getSubject(subject) : subject;
  return s?.tasks.find((t) => t.n === Number(n)) || null;
}

export function toSecondary(subject, primary) {
  const s = typeof subject === 'string' ? getSubject(subject) : subject;
  if (!s) return 0;
  const p = Math.max(0, Math.min(s.scale.length - 1, Math.round(primary)));
  return s.scale[p];
}
