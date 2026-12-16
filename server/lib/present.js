import { stripBody } from '../../shared/dsl.js';
import { taskMeta, getAnySubject } from '../../shared/subjects/index.js';
import { toolsFor } from '../../shared/engine/tools.js';
import { examPolicy } from '../../shared/engine/policy.js';
import { explainTask } from './task-explain.js';

export const userBrief = (u) => (u && u._id ? { _id: u._id, name: u.name || 'Без имени', role: u.role } : null);

export function publicTask(t, { reveal = false, full = false } = {}) {
  if (!t) return null;
  const meta = taskMeta(t.subject, t.n) || {};
  const subjectObj = getAnySubject(t.subject);
  const mergedPolicy = subjectObj
    ? { ...subjectObj, examPolicy: { ...(subjectObj.examPolicy || {}), ...(t.examPolicy || {}) } }
    : (t.examPolicy ? { examPolicy: t.examPolicy } : null);
  const policy = examPolicy(mergedPolicy);
  const toolIds = t.tools?.length ? t.tools : (policy.tools || subjectObj?.tools || []);
  const o = {
    _id: t._id,
    sourceId: t.sourceId,
    topic: t.topic,
    archived: !!t.archived,
    subject: t.subject,
    n: t.n,
    type: t.type,
    difficulty: t.difficulty,
    instruction: t.instruction,
    body: reveal || full ? t.body : stripBody(t.body),
    passage: t.passage && t.passage.body ? { _id: t.passage._id, title: t.passage.title, body: t.passage.body, source: t.passage.source } : (t.passage || null),
    matching: t.matching && t.matching.left?.length ? { leftTitle: t.matching.leftTitle, rightTitle: t.matching.rightTitle, left: t.matching.left, right: t.matching.right } : null,
    answerType: t.answerType || meta.answer || 'digits',
    answerStatus: t.answerStatus || 'ok',
    // Слова, которые в КИМ выделены (подчёркнуты или набраны заглавными),
    // движок показывает жирным. В части номеров заглавные — обычные
    // аббревиатуры (СМИ, РФ), там флаг не ставим.
    hintCaps: !!meta.hintCaps,
    max: meta.max ?? 1,
    hintsCount: (t.hints || []).length,
    rules: t.rules?.length ? t.rules : (meta.rules || []),
    author: userBrief(t.author),
    visibility: t.visibility,
    official: !!t.official,
    source: t.source,
    stats: t.stats,
    tools: toolsFor({ tools: toolIds }),
    examPolicy: policy,
    solutionMethods: (t.solutions || []).map((s) => ({ method: s.method, title: s.title || '' })),
    revealed: !!(reveal || full),
  };
  if (t.solutions?.length && (reveal || full)) o.solutions = t.solutions;
  if (reveal || full) {
    o.answer = t.answer;
    o.explanation = explainTask(t);
    o.hints = t.hints;
  }
  return o;
}
