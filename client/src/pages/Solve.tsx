import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi } from '../lib/use-api';
import { answerFormFor, validateAnswerForm } from '../lib/answer-forms';
import type { AttemptDetail, AttemptTaskItem, EngineTask } from '../lib/types';
import { LegacyPage } from '../components/LegacyPage';
import { ErrorState, Loading, Markdown, Tag } from '../components/ui';
import { SolutionTabs } from '../components/engine/SolutionTabs';
import { ToolDock } from '../components/engine/ToolDock';
import { TaskDeck } from '../components/engine/TaskDeck';
import { legacyPages } from '../lib/legacy-pages';
import { cn } from '../lib/utils';

function asEngineTask(task: AttemptTaskItem['task']): EngineTask | null {
  if (!task || typeof task !== 'object' || !('subject' in task)) return null;
  return task as EngineTask;
}

function isEngineAttempt(attempt: AttemptDetail | null | undefined) {
  const task = asEngineTask(attempt?.items?.[0]?.task);
  return Boolean(task && task.subject && task.subject !== 'russian');
}

function SolveCard({ attempt, item, index, onChanged }: { attempt: AttemptDetail; item: AttemptTaskItem; index: number; onChanged: () => void }) {
  const task = asEngineTask(item.task);
  const form = answerFormFor(task);
  const [answer, setAnswer] = useState(item.answer || '');
  const [method, setMethod] = useState(item.solutionMethod || task?.solutionMethods?.[0]?.method || '');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');
  const answerRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const checked = Boolean(item.checked) || attempt.status === 'finished';
  const canEdit = attempt.status !== 'finished' && !item.checked;
  const revealed = Boolean(task?.revealed || checked);
  const validation = useMemo(() => validateAnswerForm(task, answer), [task, answer]);

  async function save() {
    setBusy(true);
    setLocalError('');
    try {
      await api(`/attempts/${attempt._id}/items/${index}`, { method: 'PUT', body: { answer, state: item.state || {}, solutionMethod: method } });
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Не удалось сохранить ответ');
    } finally {
      setBusy(false);
    }
  }

  async function check() {
    const result = validateAnswerForm(task, answer);
    if (!result.ok) {
      setLocalError(result.message || 'Проверьте формат ответа');
      return;
    }
    setBusy(true);
    setLocalError('');
    try {
      await api(`/attempts/${attempt._id}/items/${index}/check`, { method: 'POST', body: { answer, state: item.state || {}, solutionMethod: method } });
      onChanged();
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Не удалось проверить ответ');
    } finally {
      setBusy(false);
    }
  }

  // Ctrl/Cmd+Enter — проверить ответ
  useEffect(() => {
    if (!canEdit) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void check();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEdit, answer, method, task, attempt._id, index]);

  const insertSymbol = (sym: string) => {
    const el = answerRef.current;
    if (!el) {
      setAnswer((prev) => prev + sym);
      return;
    }
    const start = el.selectionStart ?? answer.length;
    const end = el.selectionEnd ?? answer.length;
    const next = answer.slice(0, start) + sym + answer.slice(end);
    setAnswer(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + sym.length, start + sym.length);
    });
  };

  if (!task) return <ErrorState error={new Error('Задание не найдено')} />;
  const verdict = item.pending ? 'На проверке' : item.correct ? 'Верно' : item.checked || attempt.status === 'finished' ? 'Неверно' : '';

  return (
    <div className="engine-solve">
      <header className="engine-head">
        <div>
          <div className="engine-title-row">
            <h1>{attempt.title || `Задание ${task.n}`}</h1>
            <Tag kind="accent">{task.subject}</Tag>
            {task.difficulty ? <Tag>сложность {task.difficulty}</Tag> : null}
          </div>
          {task.instruction ? <Markdown text={task.instruction} className="engine-instruction" /> : null}
        </div>
        <div className="engine-status">
          {verdict ? <span className={cn('engine-verdict', item.correct ? 'is-ok' : item.pending ? 'is-pending' : 'is-bad')}>{verdict}</span> : null}
          {item.score != null && item.max != null ? <span className="muted small">{item.score} / {item.max}</span> : null}
        </div>
      </header>

      <div className="engine-grid">
        <section className="engine-main">
          {task.passage?.body ? (
            <div className="engine-passage">
              {task.passage.title ? <h3>{task.passage.title}</h3> : null}
              <Markdown text={task.passage.body} />
            </div>
          ) : null}
          {task.body ? <Markdown text={task.body} className="engine-body" /> : null}

          <div className="answer-form">
            <label className="answer-form-label" htmlFor="engine-answer">{form.label}</label>
            {form.multiline ? (
              <textarea id="engine-answer" ref={answerRef as React.RefObject<HTMLTextAreaElement>} className="answer-input answer-input-multi" value={answer} disabled={!canEdit}
                placeholder={form.placeholder} onChange={(e) => setAnswer(e.target.value)} />
            ) : (
              <input id="engine-answer" ref={answerRef as React.RefObject<HTMLInputElement>} className="answer-input" inputMode={form.inputMode} value={answer} disabled={!canEdit}
                placeholder={form.placeholder} onChange={(e) => setAnswer(e.target.value)} />
            )}
            {['essay', 'text', 'formula'].includes(form.key) ? (
              <div className="answer-symbols" role="toolbar" aria-label="Символы для ответа">
                {['√', '²', '³', 'π', '°', '×', '÷', '≤', '≥', '≠', '±', '∞', ';', ','].map((sym) => (
                  <button key={sym} type="button" className="answer-symbol" disabled={!canEdit} onClick={() => insertSymbol(sym)}>{sym}</button>
                ))}
                <span className="muted small answer-count">{answer.length} симв.</span>
              </div>
            ) : null}
            {canEdit && form.multiline ? <div className="muted small">Ctrl+Enter — проверить ответ</div> : null}
            {localError ? <div className="form-error">{localError}</div> : null}
            {!validation.ok && answer ? <div className="form-error">{validation.message}</div> : null}
            {task.solutionMethods?.length ? (
              <label className="answer-form-label" htmlFor="engine-method">Способ решения</label>
            ) : null}
            {task.solutionMethods?.length ? (
              <select id="engine-method" className="answer-input" value={method} disabled={!canEdit} onChange={(e) => setMethod(e.target.value)}>
                {task.solutionMethods.map((m) => <option key={m.method} value={m.method}>{m.title || m.method}</option>)}
              </select>
            ) : null}
            <div className="answer-actions">
              {canEdit ? <button type="button" className="btn btn-ghost" disabled={busy} onClick={save}>Сохранить</button> : null}
              {canEdit ? <button type="button" className="btn btn-primary" disabled={busy} onClick={check}>{busy ? 'Проверяем…' : 'Проверить'}</button> : null}
            </div>
          </div>
        </section>

        <div className="engine-side">
          <ToolDock tools={task.tools} task={task} />
          <SolutionTabs solutions={task.solutions} methods={task.solutionMethods} revealed={revealed} />
          {revealed && task.explanation ? <section className="engine-explanation"><h3>Объяснение</h3><Markdown text={task.explanation} /></section> : null}
          {revealed && task.answer ? <p className="muted small">Эталонный ответ: <b>{task.answer}</b></p> : null}
        </div>
      </div>
    </div>
  );
}

export function SolveRoute() {
  const { id = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, error, loading, reload } = useApi<{ attempt: AttemptDetail }>(`/attempts/${id}`, [id], true);
  const attempt = data?.attempt || null;
  const index = Math.max(0, Math.min((attempt?.items.length || 1) - 1, Math.trunc(Number(searchParams.get('i')) || 0)));
  const item = attempt?.items[index];
  const dirRef = useRef<-1 | 0 | 1>(0);

  if (loading && !attempt) return <Loading />;
  if (error || !attempt || !item) return <ErrorState error={error || new Error('Попытка не найдена')} onRetry={reload} />;
  if (!isEngineAttempt(attempt)) return <LegacyPage loader={legacyPages.solve} />;

  const total = attempt.items.length;
  const go = (next: number) => {
    if (next < 0 || next > total - 1) return;
    dirRef.current = next > index ? 1 : -1;
    setSearchParams(next === 0 ? {} : { i: String(next) }, { replace: false });
  };

  // More than one card → wrap the task in a flippable deck.
  if (total <= 1) {
    return <SolveCard key={`${attempt._id}-${index}-${item.checked ? 'done' : 'open'}`} attempt={attempt} item={item} index={index} onChanged={reload} />;
  }

  return (
    <TaskDeck
      cardKey={`${attempt._id}-${index}-${item.checked ? 'done' : 'open'}`}
      title={attempt.title || 'Решение'}
      subtitle={asEngineTask(item.task)?.subject}
      position={index}
      total={total}
      direction={dirRef.current}
      onPrev={() => go(index - 1)}
      onNext={() => go(index + 1)}
    >
      <SolveCard key={`${attempt._id}-${index}-${item.checked ? 'done' : 'open'}`} attempt={attempt} item={item} index={index} onChanged={reload} />
    </TaskDeck>
  );
}