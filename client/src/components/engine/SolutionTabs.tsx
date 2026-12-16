import { useMemo, useState } from 'react';
import type { EngineSolution } from '../../lib/types';
import { Markdown } from '../ui';
import { cn } from '../../lib/utils';

const METHOD_LABELS: Record<string, string> = {
  analytic: 'Аналитический',
  graph: 'Граф',
  code: 'Код',
  enumerate: 'Перебор',
  visual: 'Визуальный',
  table: 'Таблица',
};

export function SolutionTabs({ solutions, methods, revealed }: {
  solutions?: EngineSolution[];
  methods?: Array<{ method: string; title?: string }>;
  revealed?: boolean;
}) {
  const list = solutions?.length ? solutions : [];
  const tabs = methods?.length ? methods : list.map((s) => ({ method: s.method, title: s.title }));
  const [active, setActive] = useState(0);
  const current = useMemo(() => list[active] || list.find((s) => s.method === tabs[active]?.method) || list[0], [list, active, tabs]);
  if (!tabs.length) return null;
  return (
    <section className="solution-tabs" aria-label="Способы решения">
      <div className="solution-tabs-head">
        <h3>Разбор</h3>
        {!revealed ? <span className="muted small">Откроется после проверки</span> : null}
      </div>
      <div className="solution-tabs-list" role="tablist">
        {tabs.map((tab, index) => (
          <button key={`${tab.method}-${index}`} type="button" role="tab" aria-selected={index === active}
            className={cn('solution-tab', index === active && 'is-active')} onClick={() => setActive(index)}>
            {tab.title || METHOD_LABELS[tab.method] || tab.method}
          </button>
        ))}
      </div>
      {revealed && current ? (
        <div className="solution-panel">
          {current.body ? <Markdown text={current.body} /> : null}
          {current.code ? <pre className="code-block"><code>{current.code}</code></pre> : null}
          {current.answer ? <p className="muted small">Ответ способа: <b>{current.answer}</b></p> : null}
        </div>
      ) : (
        <div className="solution-panel muted">Выберите способ после того, как ответ будет проверен.</div>
      )}
    </section>
  );
}
