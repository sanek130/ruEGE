import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { TopicCatalog } from '../components/TopicCatalog';
import { Empty, ErrorState, Loading, PageHead, Tag } from '../components/ui';
import { api } from '../lib/api';
import { createAttempt } from '../lib/attempts';
import { currentSubjectSlug, subjectBySlug, taskMetaByNumber, useAppState } from '../lib/app-store';
import { DIFFICULTY_LABELS, pluralN } from '../lib/format';
import { startStudy } from '../lib/study-actions';
import { useApi } from '../lib/use-api';
import type { StatsMe, TaskCountsResponse } from '../lib/types';

interface VariantItem { _id: string; title: string; code?: string; tasksCount?: number }
interface VariantsResponse { items: VariantItem[] }
interface MistakesResponse { items: Array<{ _id: string; n?: number }> }
interface CountRow { n?: number; type?: string; difficulty?: number; count: number }

export function TrainIndexPage() {
  const { user, meta } = useAppState();
  const navigate = useNavigate();
  const subjectSlug = currentSubjectSlug(meta);
  const subject = subjectBySlug(subjectSlug, meta);
  const counts = useApi<TaskCountsResponse>(subject ? `/tasks/counts?subject=${subject.slug}` : null);
  const stats = useApi<StatsMe>(user ? '/stats/me' : null, [user?._id], true);

  if (!subject) return null;
  if (counts.loading) return <Loading />;
  if (counts.error) return <ErrorState error={counts.error} onRetry={counts.reload} />;

  return (
    <div>
      <PageHead
        title="Тренировка"
        sub={`Все задания: ${subject.title}`}
        actions={
          <div className="row">
            <Link className="btn btn-ghost" to="/mistakes"><Icon name="repeat" size={16} />Работа над ошибками</Link>
            <Link className="btn btn-primary" to="/bank">Банк заданий</Link>
          </div>
        }
      />
      <section className="card workspace-quick">
        <div>
          <h2>Короткая тренировка</h2>
          <p className="muted">Открытые ошибки и похожие задания на выбранное время.</p>
        </div>
        <div className="row">
          {[5, 15].map((minutes) => (
            <button key={minutes} className="btn btn-ghost" type="button" onClick={() => startStudy({ quick: minutes, subject: subject.slug }, navigate).catch(() => {})}>
              <Icon name="clock" size={16} />{minutes} минут
            </button>
          ))}
          <Link className="btn btn-ghost" to="/variants?kind=exam">Полный пробник</Link>
        </div>
      </section>
      <TopicCatalog rows={counts.data?.rows || []} stats={stats.data?.byN || []} subject={subject} />
    </div>
  );
}

export function TrainByNumberPage() {
  const { n } = useParams();
  const number = Number(n);
  const { user, meta } = useAppState();
  const navigate = useNavigate();
  const [type, setType] = useState('');
  const [difficulty, setDifficulty] = useState(0);
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);

  const subjectSlug = currentSubjectSlug(meta);
  const subjectTitle = subjectBySlug(subjectSlug, meta)?.title || 'предмет';
  const metaTask = taskMetaByNumber(number, subjectSlug, meta);
  const counts = useApi<TaskCountsResponse>(metaTask ? `/tasks/counts?subject=${subjectSlug}` : null);
  const trainings = useApi<VariantsResponse>(metaTask ? `/variants?kind=training&n=${number}&limit=12` : null);
  const stats = useApi<StatsMe>(user && metaTask ? '/stats/me' : null, [user?._id], true);
  const mistakes = useApi<MistakesResponse>(user && metaTask ? `/stats/mistakes?n=${number}&status=open` : null, [number, user?._id], true);

  const rows = useMemo(() => ((counts.data?.rows || []) as CountRow[]).filter((row) => row.n === number), [counts.data, number]);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const countBy = (rowType = '', rowDifficulty = 0) => rows
    .filter((row) => (!rowType || row.type === rowType) && (!rowDifficulty || row.difficulty === rowDifficulty))
    .reduce((sum, row) => sum + row.count, 0);
  const available = countBy(type, difficulty);
  const quantities = useMemo(() => [...new Set([1, 3, 5, 10, 15, 20, 30, Math.min(30, available)].filter((value) => value > 0 && value <= available))].sort((a, b) => a - b), [available]);
  const selectedCount = count && quantities.includes(count) ? count : quantities[quantities.length - 1] || 1;
  const stat = stats.data?.byN?.find((item) => item.n === number);
  const rules = (meta?.rules?.[subjectSlug] || []).filter((rule) => rule.n === number || metaTask?.rules?.includes(rule.key));

  if (!metaTask) return <Empty title="Такого номера нет" action={<Link className="btn btn-primary" to="/train">К списку номеров</Link>} />;
  if (counts.loading) return <Loading />;
  if (counts.error) return <ErrorState error={counts.error} onRetry={counts.reload} />;

  async function solve() {
    setBusy(true);
    try {
      const attempt = await createAttempt({ training: { n: number, type: type || undefined, difficulty: difficulty || undefined, count: selectedCount }, subject: subjectSlug });
      navigate(`/solve/${attempt._id}`);
    } finally {
      setBusy(false);
    }
  }

  async function solveMistakes() {
    const attempt = await createAttempt({ mistakes: { n: number } });
    navigate(`/solve/${attempt._id}`);
  }

  return (
    <div>
      <Link className="link-btn mb" to="/train"><Icon name="chevronL" size={15} />Все номера</Link>
      <PageHead
        title={`Задание ${number}. ${metaTask.title}`}
        sub={`${metaTask.max} ${metaTask.max === 1 ? 'балл' : metaTask.max < 5 ? 'балла' : 'баллов'} на экзамене · ${pluralN(total, 'задание', 'задания', 'заданий')} в банке`}
        actions={
          <div className="row">
            <Link className="btn btn-ghost" to={`/theory/zadanie-${number}`}><Icon name="book" size={16} />Теория</Link>
            <Link className="btn btn-primary" to={`/bank?n=${number}`}>Фильтры банка</Link>
          </div>
        }
      />
      <div className="grid train-layout">
        <div className="card stack">
          <h2>Собрать тренировку</h2>
          <div className="field">
            <span className="label">Тип задания</span>
            <div className="chips">
              <button type="button" className={`chip${type === '' ? ' on' : ''}`} onClick={() => setType('')}>Все типы <span className="muted small">{countBy('', difficulty)}</span></button>
              {metaTask.types.map(([key, label]) => (
                <button key={key} type="button" className={`chip${type === key ? ' on' : ''}`} onClick={() => setType(key)}>{label} <span className="muted small">{countBy(key, difficulty)}</span></button>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="label">Уровень</span>
            <div className="seg">
              {[0, 1, 2, 3].map((value) => (
                <button key={value} type="button" className={difficulty === value ? 'on' : ''} onClick={() => setDifficulty(value)}>{value === 0 ? 'Любой' : DIFFICULTY_LABELS[value]}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="label">Количество</span>
            <div className="row">
              <select className="input" style={{ maxWidth: 140 }} value={selectedCount} onChange={(event) => setCount(Number(event.target.value))}>
                {quantities.map((value) => <option key={value} value={value}>{pluralN(value, 'задание', 'задания', 'заданий')}</option>)}
              </select>
              <span className="muted small">{available ? `Доступно ${pluralN(available, 'задание', 'задания', 'заданий')}` : 'С такими параметрами заданий пока нет'}</span>
            </div>
          </div>
          <div className="row mt">
            <button className="btn btn-primary btn-lg" type="button" disabled={!available || busy} onClick={solve}><Icon name="play" size={16} />{busy ? 'Создаём…' : 'Решать'}</button>
            <button className="btn btn-ghost btn-lg" type="button" onClick={() => startStudy({ endless: number, subject: subjectSlug }, navigate).catch(() => {})}><Icon name="repeat" size={16} />Без конца</button>
            {mistakes.data?.items?.length ? <button className="btn btn-ghost btn-lg" type="button" onClick={solveMistakes}><Icon name="repeat" size={16} />Мои ошибки ({mistakes.data.items.length})</button> : null}
          </div>
          <p className="small muted">В тренировке каждое задание проверяется сразу, а после проверки открывается разбор по каждому пропуску и правила.</p>
        </div>
        <div className="stack">
          {stat ? <div className="card card-sm"><div className="kpi-label">Ваш результат по номеру</div><div className="kpi-value">{stat.percent}%</div><div className="kpi-sub">решено {stat.solved}, верно {stat.correct}</div></div> : null}
          <div className="card card-sm">
            <h3>Правила к заданию</h3>
            <div className="row mb">
              <Link className="chip" to={`/drill/${number}`}>Проверить правила</Link>
              <Link className="chip" to={`/practice/${number}`}>Короткая практика</Link>
            </div>
            <div className="stack" style={{ gap: 4 }}>
              {rules.length ? rules.map((rule) => <Link key={rule.key} className="small" to={`/theory/${rule.theory || 'kak-reshat'}${rule.anchor ? `#${rule.anchor}` : ''}`}>{rule.title}</Link>) : <span className="muted small">Правила пока не привязаны.</span>}
            </div>
          </div>
        </div>
      </div>
      <section className="section">
        <h2 className="section-title">Тренировки по заданию {number}</h2>
        {trainings.loading ? <Loading /> : trainings.data?.items?.length ? (
          <div className="grid grid-auto">
            {trainings.data.items.map((variant) => (
              <article className="v-card" key={variant._id}>
                <div className="tags"><Tag>{pluralN(variant.tasksCount || 0, 'задание', 'задания', 'заданий')}</Tag></div>
                <h3><Link to={variant.code ? `/v/${variant.code}` : `/variants`}>{variant.title}</Link></h3>
              </article>
            ))}
          </div>
        ) : <p className="muted">Готовых тренировок по этому номеру пока нет — соберите свою выше.</p>}
      </section>
    </div>
  );
}
