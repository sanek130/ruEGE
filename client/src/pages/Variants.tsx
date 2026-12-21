import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { Empty, ErrorState, Loading, PageHead, Tag } from '../components/ui';
import { api } from '../lib/api';
import { createAttempt } from '../lib/attempts';
import { currentSubjectSlug, subjectBySlug, useAppState } from '../lib/app-store';
import { fmtDateTime, pluralN } from '../lib/format';
import { startStudy } from '../lib/study-actions';
import { useApi } from '../lib/use-api';
import { toast } from '../lib/toast';

interface VariantAuthor { name?: string }
interface VariantMy { active?: string; best?: { _id: string; primary?: number; secondary?: number; maxPrimary?: number; fullExam?: boolean } }
interface Variant {
  _id: string;
  code: string;
  title: string;
  description?: string;
  kind: 'exam' | 'training';
  official?: boolean;
  author?: VariantAuthor;
  visibility: string;
  tasksCount?: number;
  attemptsCount?: number;
  settings?: { timeLimit?: number; allowHints?: boolean; showTable?: boolean };
  tasks?: Array<{ n: number }>;
  my?: VariantMy;
  canEdit?: boolean;
}
interface VariantsResponse { items: Variant[]; total: number; limit: number }
interface VariantResponse { variant: Variant }
interface ResultsResponse {
  title: string;
  mode?: string;
  columns: Array<{ n?: number; i: number }>;
  rows: Array<{ name: string; self?: boolean; user?: string; attempt?: string; primary?: number; maxPrimary?: number; secondary?: number; fullExam?: boolean; status?: string; cells?: Array<{ score?: number | null; max?: number; pending?: boolean }> }>;
  avg?: Array<number | null>;
  canManage?: boolean;
}

function scoreText(my?: VariantMy['best']) {
  if (!my) return '';
  return my.fullExam ? `${my.secondary}` : `${my.primary}/${my.maxPrimary}`;
}

function VariantCard({ variant }: { variant: Variant }) {
  const my = variant.my;
  const startUrl = `/v/${variant.code}`;
  return (
    <article className="v-card">
      <div className="tags">
        <Tag kind={variant.kind === 'training' ? '' : 'accent'}>{variant.kind === 'training' ? 'Тренировка' : 'Пробник'}</Tag>
        {variant.official ? <Tag kind="ok">ruEGE</Tag> : variant.author ? <Tag>{variant.author.name || 'Учитель'}</Tag> : null}
        <Tag>{pluralN(variant.tasksCount || 0, 'задание', 'задания', 'заданий')}</Tag>
        {variant.settings?.timeLimit ? <Tag>{Math.floor(variant.settings.timeLimit / 60)} ч {variant.settings.timeLimit % 60} мин</Tag> : null}
        {variant.visibility !== 'public' ? <Tag kind="warn">{variant.visibility === 'unlisted' ? 'По ссылке' : 'Закрытый'}</Tag> : null}
      </div>
      <h3><Link to={startUrl}>{variant.title}</Link></h3>
      {variant.description ? <p className="desc">{variant.description}</p> : null}
      <div className="foot">
        {my?.best ? <Link to={`/solve/${my.best._id}`} className="score-badge" title="Лучший результат">{scoreText(my.best)}<small>{my.best.fullExam ? 'баллов' : 'первичных'}</small></Link> : <span className="muted small">{variant.attemptsCount ? `решали ${variant.attemptsCount} раз` : 'ещё не решали'}</span>}
        <div className="row">
          {my?.best ? <Link className="btn btn-ghost btn-sm" to={`/results/variant/${variant._id}`}>Результаты</Link> : null}
          {my?.active ? <Link className="btn btn-primary btn-sm" to={`/solve/${my.active}`}>Продолжить</Link> : <Link className="btn btn-primary btn-sm" to={startUrl}>Выполнить</Link>}
        </div>
      </div>
    </article>
  );
}

export function VariantsCatalogPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, meta } = useAppState();
  const [kind, setKind] = useState(params.get('kind') === '' ? '' : params.get('kind') || 'exam');
  const [source, setSource] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [tab, setTab] = useState<'all' | 'mine'>(params.get('tab') === 'mine' ? 'mine' : 'all');
  const [generateOpen, setGenerateOpen] = useState(false);
  const [mode, setMode] = useState<'full' | 'pick'>('full');
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [perNumber, setPerNumber] = useState(1);
  const [difficulty, setDifficulty] = useState('');
  const subject = subjectBySlug(currentSubjectSlug(meta), meta);

  const catalogPath = useMemo(() => {
    const search = new URLSearchParams({ page: String(page), limit: '12' });
    if (kind) search.set('kind', kind);
    if (source) search.set('official', source);
    if (query) search.set('q', query);
    return `/variants?${search}`;
  }, [kind, source, query, page]);
  const catalog = useApi<VariantsResponse>(tab === 'all' ? catalogPath : null, [catalogPath, tab]);
  const mine = useApi<VariantsResponse>(tab === 'mine' ? '/variants/mine' : null, [tab]);
  const data = tab === 'mine' ? mine.data : catalog.data;
  const loading = tab === 'mine' ? mine.loading : catalog.loading;
  const error = tab === 'mine' ? mine.error : catalog.error;
  const reload = tab === 'mine' ? mine.reload : catalog.reload;

  useEffect(() => { setPage(0); }, [kind, source, query, tab]);

  async function shortExam(modeName: 'mini' | 'speed') {
    const attempt = await createAttempt({ shortExam: modeName });
    navigate(`/solve/${attempt._id}`);
  }

  async function generate() {
    if (mode === 'pick' && !picked.size) {
      toast('Выберите хотя бы один номер');
      return;
    }
    const result = await api<{ variant: Variant }>('/variants/generate', {
      method: 'POST',
      body: {
        numbers: mode === 'pick' ? [...picked].sort((a, b) => a - b) : null,
        perNumber,
        difficulty: difficulty || undefined,
        kind: mode === 'pick' ? 'training' : 'exam',
      },
    });
    navigate(`/v/${result.variant.code}`);
  }

  const isTeacher = user?.role === 'teacher' || user?.role === 'admin';
  return (
    <div className="study-flow">
      <PageHead
        title="Варианты"
        sub="Пробные варианты в формате ЕГЭ и тренировки от ruEGE и учителей."
        actions={<div className="row">
          {isTeacher ? <Link className="btn btn-ghost" to="/teacher/variants/new"><Icon name="plus" size={16} />Создать вариант</Link> : null}
          <button className="btn btn-primary" type="button" onClick={() => setGenerateOpen(true)}>Сгенерировать свой</button>
        </div>}
      />
      <div className="row mb">
        <button className="btn btn-ghost" type="button" onClick={() => shortExam('mini')}>Мини-вариант · 20 минут</button>
        <button className="btn btn-ghost" type="button" onClick={() => shortExam('speed')}>На скорость · 10 минут</button>
        <Link className="btn btn-ghost" to="/study-plan">Работа над слабыми темами</Link>
      </div>
      <div className="tabs">
        <button type="button" className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>Каталог</button>
        <button type="button" className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>Мои варианты</button>
      </div>
      {tab === 'all' ? (
        <aside className="filters">
          <input className="input" type="search" placeholder="Поиск по названию" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="filter-group"><h4>Тип</h4><div className="chips">
            {[['', 'Все'], ['exam', 'Пробные варианты'], ['training', 'Тренировки']].map(([value, label]) => <button key={value} type="button" className={`chip${kind === value ? ' on' : ''}`} onClick={() => setKind(value)}>{label}</button>)}
          </div></div>
          <div className="filter-group"><h4>Источник</h4><div className="chips">
            {[['', 'Все'], ['1', 'ruEGE'], ['0', 'От учителей']].map(([value, label]) => <button key={value} type="button" className={`chip${source === value ? ' on' : ''}`} onClick={() => setSource(value)}>{label}</button>)}
          </div></div>
        </aside>
      ) : null}
      <div>
        {loading ? <Loading /> : error ? <ErrorState error={error} onRetry={reload} /> : data?.items?.length ? (
          <div className="grid grid-auto">{data.items.map((variant) => <VariantCard key={variant._id} variant={variant} />)}</div>
        ) : <Empty title={tab === 'mine' ? 'Вы ещё не создавали варианты' : 'Ничего не нашлось'} text={tab === 'mine' ? 'Сгенерируйте вариант из банка или соберите свой в кабинете учителя.' : 'Попробуйте изменить фильтры.'} />}
        {data && data.total > data.limit ? (
          <div className="pager">
            {Array.from({ length: Math.ceil(data.total / data.limit) }).map((_, index) => (
              <button key={index} type="button" className={`chip chip-xs${index === page ? ' on' : ''}`} onClick={() => setPage(index)}>{index + 1}</button>
            ))}
          </div>
        ) : null}
      </div>
      {generateOpen ? (
        <Modal title="Сгенерировать вариант" onClose={() => setGenerateOpen(false)} actions={[{ label: 'Отмена' }, { label: 'Создать', primary: true, onClick: generate }]}>
          <div className="stack">
            <div className="seg">
              <button type="button" className={mode === 'full' ? 'on' : ''} onClick={() => setMode('full')}>Полный ЕГЭ</button>
              <button type="button" className={mode === 'pick' ? 'on' : ''} onClick={() => setMode('pick')}>Выбрать номера</button>
            </div>
            {mode === 'pick' ? (
              <div className="field">
                <span className="label">Номера</span>
                <div className="chips">
                  {subject?.tasks.map((task) => (
                    <button key={task.n} type="button" className={`chip chip-xs${picked.has(task.n) ? ' on' : ''}`} title={task.title} onClick={() => setPicked((current) => { const next = new Set(current); next.has(task.n) ? next.delete(task.n) : next.add(task.n); return next; })}>{task.n}</button>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="grid grid-2">
              <label className="field"><span className="label">Сколько на номер</span><select className="input" value={perNumber} onChange={(e) => setPerNumber(Number(e.target.value))}><option value={1}>по 1 заданию</option><option value={2}>по 2 задания</option><option value={3}>по 3 задания</option><option value={5}>по 5 заданий</option></select></label>
              <label className="field"><span className="label">Сложность</span><select className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}><option value="">любой уровень</option><option value="1">лёгкий</option><option value="2">средний</option><option value="3">сложный</option></select></label>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

export function VariantLandingPage() {
  const { code = '' } = useParams();
  const { user } = useAppState();
  const navigate = useNavigate();
  const variant = useApi<VariantResponse>(`/variants/${encodeURIComponent(code)}`);
  const v = variant.data?.variant;

  async function start(restart = false, variantPractice = false) {
    if (!v) return;
    const result = await api<{ attempt: { _id: string } }>('/attempts', { method: 'POST', body: { variant: v._id, restart, variantPractice } });
    navigate(`/solve/${result.attempt._id}`);
  }

  if (variant.loading) return <Loading />;
  if (variant.error || !v) return <ErrorState error={variant.error || new Error('Вариант не найден')} onRetry={variant.reload} />;
  const link = `${window.location.origin}/v/${v.code}`;
  const nums = [...new Set((v.tasks || []).map((task) => task.n))];

  return (
    <div style={{ maxWidth: 860 }}>
      <Link className="link-btn mb" to="/variants"><Icon name="chevronL" size={15} />Каталог</Link>
      <div className="card">
        <div className="tags">
          <Tag kind="accent">{v.kind === 'training' ? 'Тренировка' : 'Пробный вариант'}</Tag>
          {v.official ? <Tag kind="ok">ruEGE</Tag> : v.author ? <Tag>Автор: {v.author.name}</Tag> : null}
          <Tag>{v.visibility === 'unlisted' ? 'По ссылке' : v.visibility === 'private' ? 'Закрытый' : 'Открытый'}</Tag>
        </div>
        <h1 className="page-title mt">{v.title}</h1>
        {v.description ? <p className="muted mt">{v.description}</p> : null}
        <div className="row mt">
          <Tag>{pluralN(v.tasks?.length || 0, 'задание', 'задания', 'заданий')}</Tag>
          {v.settings?.timeLimit ? <Tag>время: {Math.floor(v.settings.timeLimit / 60)} ч {v.settings.timeLimit % 60} мин</Tag> : <Tag>без ограничения по времени</Tag>}
          {v.settings?.allowHints === false ? <Tag kind="warn">без подсказок</Tag> : null}
        </div>
        <div className="chips mt">{nums.map((n) => <span key={n} className="chip chip-xs">{n}</span>)}</div>
        <p className="small muted mt">{v.kind === 'exam' ? 'Ответы и разбор откроются после завершения варианта. Прогресс сохраняется автоматически.' : 'Каждое задание можно проверить сразу и посмотреть разбор.'}</p>
        <div className="row mt-lg">
          {v.my?.active ? <button className="btn btn-primary btn-lg" type="button" onClick={() => start()}>Продолжить</button> : <button className="btn btn-primary btn-lg" type="button" onClick={() => start(Boolean(v.my?.best))}><Icon name="play" size={16} />{v.my?.best ? 'Решить ещё раз' : 'Начать'}</button>}
          {v.kind === 'exam' && v.visibility === 'public' ? <button className="btn btn-ghost btn-lg" type="button" onClick={() => start(false, true)}>Пройти как тренировку</button> : null}
          {v.my?.best ? <Link className="btn btn-ghost btn-lg" to={`/solve/${v.my.best._id}`}>Мой результат: {scoreText(v.my.best)}</Link> : null}
          {v.settings?.showTable || v.canEdit ? <Link className="btn btn-ghost btn-lg" to={`/results/variant/${v._id}`}><Icon name="chart" size={16} />Таблица</Link> : null}
        </div>
        {!user ? <div className="notice mt"><Icon name="user" size={16} /><span>Без входа результат сохранится только в этом браузере. <Link to={`/login?next=${encodeURIComponent(window.location.pathname)}`}>Войдите</Link>, чтобы видеть статистику.</span></div> : null}
      </div>
      <div className="card mt">
        <div className="row-between">
          <div><b>Поделиться вариантом</b><div className="muted small">Код: {v.code}</div></div>
          <div className="row">
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => navigator.clipboard?.writeText(link).then(() => toast('Скопировано', 'ok'))}><Icon name="copy" size={14} />Скопировать ссылку</button>
            {v.canEdit ? <Link className="btn btn-ghost btn-sm" to={`/teacher/variants/${v._id}`}><Icon name="edit" size={14} />Редактировать</Link> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function cellClass(cell?: { score?: number | null; max?: number; pending?: boolean }) {
  if (cell?.pending) return 'cell cell-none';
  if (!cell || cell.score == null) return 'cell cell-none';
  if (cell.score >= (cell.max || 0)) return 'cell cell-ok';
  if (cell.score > 0) return 'cell cell-part';
  return 'cell cell-bad';
}

export function VariantResultsPage() {
  const { id = '' } = useParams();
  const results = useApi<ResultsResponse>(`/variants/${encodeURIComponent(id)}/results`);
  const data = results.data;
  const full = data && data.mode !== 'scores' && data.columns.length && data.rows.some((row) => row.cells);
  if (results.loading) return <Loading />;
  if (results.error || !data) return <ErrorState error={results.error || new Error('Результаты не найдены')} onRetry={results.reload} />;
  return (
    <div>
      <PageHead title={`Результаты: ${data.title}`} sub={`${pluralN(data.rows.length, 'участник', 'участника', 'участников')} · учитывается лучшая попытка${data.canManage ? '' : ' · имена других участников скрыты'}`} />
      {data.rows.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th className="sticky-col">#</th><th className="sticky-col" style={{ left: 36 }}>Ученик</th><th className="num">Баллы</th><th className="num">Статус</th>{data.canManage ? <th className="num">Время</th> : null}{full ? data.columns.map((column) => <th key={column.i} className="num">{column.n ?? column.i + 1}</th>) : null}</tr></thead>
            <tbody>
              {data.rows.map((row, index) => (
                <tr key={index} style={row.self ? { outline: '1px solid var(--accent)' } : undefined}>
                  <td className="sticky-col muted">{index + 1}</td>
                  <td className="sticky-col" style={{ left: 36 }}>{row.self && row.attempt ? <Link to={`/solve/${row.attempt}`}>{row.name} (вы)</Link> : row.name}</td>
                  <td className="num"><b>{row.fullExam ? row.secondary : `${row.primary}/${row.maxPrimary}`}</b>{row.fullExam ? <div className="muted small">{row.primary} перв.</div> : null}</td>
                  <td className="num">{row.status === 'finished' ? <Tag kind="ok">сдано</Tag> : row.status === 'active' ? <Tag kind="warn">решает</Tag> : <Tag>не начато</Tag>}</td>
                  {data.canManage ? <td className="num">{row.status === 'finished' ? fmtDateTime(undefined) : '—'}</td> : null}
                  {full ? data.columns.map((column, cellIndex) => {
                    const cell = row.cells?.[cellIndex];
                    return <td key={cellIndex} className="num">{cell ? <span className={cellClass(cell)} title={cell.pending ? '' : ''}>{cell.pending ? '?' : cell.score == null ? '·' : cell.score}</span> : ''}</td>;
                  }) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty title="Пока никто не решал" text="Поделитесь ссылкой на вариант." />}
    </div>
  );
}
