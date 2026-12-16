import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Empty, ErrorState, Loading, Markdown, PageHead, Tag } from '../components/ui';
import { api } from '../lib/api';
import { useAppState } from '../lib/app-store';
import { fmtDate, pluralN } from '../lib/format';
import { useApi } from '../lib/use-api';
import { toast } from '../lib/toast';
import { VISIBILITY_LABELS } from '../lib/format';

interface TheoryAuthor { _id?: string; name?: string }
interface TheoryItem {
  _id?: string;
  slug: string;
  title: string;
  summary?: string;
  body?: string;
  n?: number[];
  official?: boolean;
  visibility?: string;
  author?: TheoryAuthor;
  canEdit?: boolean;
  forkedFrom?: string;
  updatedAt?: string;
}
interface TheoryListResponse { items: TheoryItem[] }
interface TheoryArticleResponse { theory: TheoryItem; versions: TheoryItem[] }

export function TheoryIndexPage() {
  const { user } = useAppState();
  const [query, setQuery] = useState('');
  const theories = useApi<TheoryListResponse>('/theory');
  const items = theories.data?.items || [];
  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return items.filter((item) => !q || `${item.title} ${item.summary || ''} ${(item.n || []).join(' ')}`.toLowerCase().includes(q));
  }, [items, query]);
  const official = filtered.filter((item) => item.official);
  const mine = filtered.filter((item) => !item.official && user && item.author?._id === user._id);
  const others = filtered.filter((item) => !item.official && !(user && item.author?._id === user._id));

  if (theories.loading) return <Loading />;
  if (theories.error) return <ErrorState error={theories.error} onRetry={theories.reload} />;

  const card = (item: TheoryItem) => (
    <Link key={item.slug} className="theory-card" to={`/theory/${item.slug}`}>
      <div className="row-between">
        <span className="n">{item.n?.length ? `Задание ${item.n.join(', ')}` : 'Общее'}</span>
        {!item.official ? <Tag kind={item.visibility === 'private' ? 'warn' : ''}>{VISIBILITY_LABELS[item.visibility || 'private']}</Tag> : null}
      </div>
      <b>{item.title}</b>
      {item.summary ? <span className="muted small">{item.summary}</span> : null}
      {!item.official && item.author ? <span className="muted small">Автор: {item.author.name}</span> : null}
    </Link>
  );

  return (
    <div className="study-flow">
      <PageHead
        title="Теория"
        sub="Короткие конспекты и примеры по всем 27 заданиям."
        actions={<div className="row">
          <Link className="btn btn-primary" to="/quick-notes">Повторить за 5 минут</Link>
          <Link className="btn btn-ghost" to="/theory-test">Проверь теорию</Link>
          <Link className="btn btn-ghost" to="/grades">Калькулятор оценок</Link>
        </div>}
      />
      <input className="input mb" type="search" placeholder="Поиск: «спряжение», «Н и НН», «15»…" style={{ maxWidth: 420 }} value={query} onChange={(event) => setQuery(event.target.value)} />
      <h2 className="section-title">Теория ruEGE</h2>
      {official.length ? <div className="grid grid-auto">{official.map(card)}</div> : <p className="muted">Ничего не найдено.</p>}
      {mine.length ? <div className="section"><h2 className="section-title">Моя теория</h2><div className="grid grid-auto">{mine.map(card)}</div></div> : null}
      {others.length ? <div className="section"><h2 className="section-title">Теория от учителей</h2><div className="grid grid-auto">{others.map(card)}</div></div> : null}
    </div>
  );
}

function slugifyHeading(value: string, used: Set<string>) {
  const base = value.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40) || 'razdel';
  let slug = base;
  let index = 2;
  while (used.has(slug)) slug = `${base}-${index++}`;
  used.add(slug);
  return slug;
}

export function TheoryArticlePage() {
  const { slug = '' } = useParams();
  const { user } = useAppState();
  const navigate = useNavigate();
  const article = useApi<TheoryArticleResponse>(`/theory/${encodeURIComponent(slug)}`);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [toc, setToc] = useState<Array<{ id: string; text: string; level: number }>>([]);
  const theory = article.data?.theory;
  const versions = article.data?.versions || [];

  useEffect(() => {
    if (!theory?.body || !bodyRef.current) return;
    const used = new Set<string>();
    const headings = [...bodyRef.current.querySelectorAll('h2, h3')];
    headings.forEach((element) => {
      if (!element.id) element.id = slugifyHeading(element.textContent || 'razdel', used);
      (element as HTMLElement).style.scrollMarginTop = '90px';
    });
    setToc(headings.map((element) => ({ id: element.id, text: element.textContent || '', level: element.tagName === 'H3' ? 3 : 2 })));
    if (window.location.hash) {
      const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      target?.scrollIntoView({ block: 'start' });
    }
  }, [theory?.body, slug]);

  const nums = theory?.n || [];
  const isTeacher = user?.role === 'teacher' || user?.role === 'admin';

  async function fork() {
    if (!theory) return;
    const result = await api<{ theory: TheoryItem }>('/theory', { method: 'POST', body: { forkFrom: theory.slug } });
    toast('Создана ваша версия — она приватная, пока вы не откроете её', 'ok');
    navigate(`/theory/${result.theory.slug}/edit`);
  }

  if (article.loading) return <Loading />;
  if (article.error || !theory) return <ErrorState error={article.error || new Error('Статья не найдена')} onRetry={article.reload} />;

  return (
    <div>
      <Link className="link-btn mb" to="/theory"><Icon name="chevronL" size={15} />Вся теория</Link>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 320px', alignItems: 'start' }}>
        <article className="article">
          <div className="tags">
            {theory.official ? <Tag kind="ok">ruEGE</Tag> : <Tag>Автор: {theory.author?.name || 'учитель'}</Tag>}
            {theory.official && /^zadanie-\d+$/.test(theory.slug) ? <a className="tag" href="https://rustutors.ru" target="_blank" rel="noopener" title="Развёрнутая теория и разбор заданий">Развёрнутая теория — РУСТЬЮТОРС</a> : null}
            {!theory.official ? <Tag>{VISIBILITY_LABELS[theory.visibility || 'private']}</Tag> : null}
            {theory.forkedFrom ? <Link className="tag" to={`/theory/${theory.forkedFrom}`}>на основе общей теории</Link> : null}
          </div>
          <h1 className="page-title mt">{theory.title}</h1>
          {theory.summary ? <p className="page-sub">{theory.summary}</p> : null}
          <div ref={bodyRef}><Markdown text={theory.body || ''} /></div>
          <p className="muted small mt-lg">Обновлено {fmtDate(theory.updatedAt)}</p>
        </article>
        <aside className="ege-aside">
          {toc.length ? (
            <nav className="toc" aria-label="Содержание">
              {toc.map((item) => (
                <a key={item.id} href={`#${item.id}`} style={item.level === 3 ? { paddingLeft: 22 } : undefined} onClick={(event) => {
                  event.preventDefault();
                  document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth' });
                  window.history.replaceState({}, '', `#${item.id}`);
                }}>{item.text}</a>
              ))}
            </nav>
          ) : null}
          {nums.length ? (
            <div>
              <p className="pop-sub">Практика</p>
              {nums.map((n) => (
                <div key={n} className="mb">
                  <div className="muted small mb">Задание {n}</div>
                  <div className="row">
                    <Link className="btn btn-primary btn-sm" to={`/drill/${n}`}>Правила</Link>
                    <Link className="btn btn-ghost btn-sm" to={`/practice/${n}`}>Практика</Link>
                    <Link className="btn btn-ghost btn-sm" to={`/train/${n}`}>Банк</Link>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          {versions.length ? (
            <div>
              <p className="pop-sub">Версии учителей</p>
              <div className="list">
                {versions.map((version) => <Link key={version.slug} className="list-item" to={`/theory/${version.slug}`}>{version.title}<span className="muted small">{version.author?.name || ''}</span></Link>)}
              </div>
            </div>
          ) : null}
          <div className="row mt">
            {theory.canEdit ? <Link className="btn btn-ghost btn-sm" to={`/theory/${theory.slug}/edit`}><Icon name="edit" size={14} />Редактировать</Link> : null}
            {isTeacher ? <button className="btn btn-ghost btn-sm" type="button" onClick={fork}><Icon name="copy" size={14} />Своя версия</button> : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
