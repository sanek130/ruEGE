import russian from './russian.js';
import informatics from './informatics.js';
import { mathProfil } from './math-profil.js';
import { plannedCore } from './planned-core.js';

// Активные предметы. Новый предмет = новый файл каталога + запись здесь.
export const subjects = { russian, mathProfil };
// math-profil активен: каркас в subjects, контент staging — draft/private до ревью.

// Предметы-каркасы: движок/политика/инструменты уже описаны, контент ещё не опубликован.
export const plannedSubjects = { informatics, ...plannedCore };

// Предметы, которые показываются на главной как «скоро»
export const upcoming = [
  { slug: 'math-basic', title: 'Математика', detail: 'Базовый уровень', icon: '∑' },
  { slug: 'social', title: 'Обществознание', icon: 'Об' },
  { slug: 'history', title: 'История', icon: 'Ис' },
  { slug: 'informatics', title: 'Информатика', icon: '01' },
  { slug: 'physics', title: 'Физика', icon: 'Ф' },
  { slug: 'chemistry', title: 'Химия', icon: 'Х' },
  { slug: 'biology', title: 'Биология', icon: 'Б' },
  { slug: 'geography', title: 'География', icon: 'Г' },
  { slug: 'literature', title: 'Литература', icon: 'Л' },
  { slug: 'english', title: 'Английский язык', icon: 'En' },
  { slug: 'german', title: 'Немецкий язык', icon: 'De' },
  { slug: 'french', title: 'Французский язык', icon: 'Fr' },
  { slug: 'spanish', title: 'Испанский язык', icon: 'Es' },
  { slug: 'chinese', title: 'Китайский язык', icon: '中' },
];

export function getSubject(slug = 'russian') {
  if (!slug) return null;
  return Object.values(subjects).find((s) => s.slug === slug) || null;
}

export function getPlannedSubject(slug) {
  if (!slug) return null;
  return Object.values(plannedSubjects).find((s) => s.slug === slug) || null;
}

export function getAnySubject(slug) {
  return getSubject(slug) || getPlannedSubject(slug);
}

export function taskMeta(subject, n) {
  const s = typeof subject === 'string' ? getSubject(subject) : subject;
  return s?.tasks.find((t) => t.n === Number(n)) || null;
}

export function toSecondary(subject, primary) {
  const s = typeof subject === 'string' ? getSubject(subject) : subject;
  if (!s || !s.scale?.length) return 0;
  const p = Math.max(0, Math.min(s.scale.length - 1, Math.round(primary)));
  return s.scale[p];
}
