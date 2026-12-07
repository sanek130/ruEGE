import { taskMeta } from '../../shared/subjects/index.js';
import { studyRule, matchesProgress, STUDY_STATUSES } from './study.js';

export const FACETS = ['topic', 'n', 'difficulty', 'format', 'material', 'status'];
export const studyHasAnswer = (task) => Boolean(task.answer && (!task.answerStatus || task.answerStatus === 'ok') && task.answerType !== 'essay');

export function studyFormat(task) {
  if (task.answerType === 'essay') return 'essay';
  if (task.answerType === 'sequence' || task.matching) return 'matching';
  if (task.answerType === 'digits' && taskMeta(task.subject || 'russian', task.n)?.auto === 'rows') {
    return /^\d$/.test(String(task.answer || '').trim()) ? 'single' : 'multiple';
  }
  return 'short';
}

function options(value) {
  return new Set(String(value ?? '').split(',').map((part) => part.trim()).filter(Boolean).slice(0, 40));
}

export function selectStudy(pool, progress, query) {
  const values = Object.fromEntries([...FACETS, 'rule', 'type'].map((key) => [key, options(query[key])]));
  const counts = Object.fromEntries(FACETS.map((key) => [key, Object.create(null)]));
  const filtered = [];
  let withoutStatus = 0;
  for (const task of pool) {
    if (query.task && String(task._id) !== String(query.task)) continue;
    if (values.rule.size && ![...values.rule].some((rule) => studyRule(task, rule))) continue;
    if (values.type.size && !values.type.has(task.type)) continue;
    const tags = {
      topic: [task.topic || 'Авторские задания'],
      n: [String(task.n)],
      difficulty: [String(task.difficulty || 1)],
      format: [studyFormat(task)],
      material: [...(task.passage ? ['text'] : []), ...(studyHasAnswer(task) ? ['key'] : [])],
      status: STUDY_STATUSES.filter((status) => matchesProgress(task, status, progress)),
    };
    const failed = FACETS.filter((key) => values[key].size &&
      (key === 'material' ? ![...values[key]].every((item) => tags[key].includes(item)) : !tags[key].some((item) => values[key].has(item))));
    if (!failed.length) filtered.push(task);
    if (!failed.length || (failed.length === 1 && failed[0] === 'status')) withoutStatus++;
    if (failed.length <= 1) {
      for (const key of failed.length ? failed : FACETS) {
        for (const value of tags[key]) {
          if (key === 'material' && [...values.material].some((item) => !tags.material.includes(item))) continue;
          counts[key][value] = (counts[key][value] || 0) + 1;
        }
      }
    }
  }
  return { filtered, facets: counts, counts: { '': withoutStatus, ...counts.status } };
}
