import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Empty, ErrorState, Loading, Markdown, PageHead, Tag } from '../components/ui';
import { api } from '../lib/api';
import { useAppState } from '../lib/app-store';
import { fmtDate, fmtDateTime, pluralN } from '../lib/format';
import { useApi } from '../lib/use-api';
import { toast } from '../lib/toast';

interface NewsItem {
  _id: string;
  title: string;
  body: string;
  tag?: string;
  pinned?: boolean;
  createdAt: string;
}
interface NewsResponse { items: NewsItem[] }
interface NewsOneResponse { item: NewsItem }
interface ProjectItem { _id: string; title: string; description?: string; url?: string; tag?: string }
interface ProjectsResponse { items: ProjectItem[] }
interface Ticket { _id: string; topic?: string; message: string; status: string; reply?: string; createdAt: string }
interface TicketsResponse { items: Ticket[] }

export function NewsPage() {
  const news = useApi<NewsResponse>('/news');
  if (news.loading) return <Loading />;
  if (news.error) return <ErrorState error={news.error} onRetry={news.reload} />;
  const items = news.data?.items || [];
  return (
    <div>
      <PageHead title="Новости" sub="Обновления платформы, изменения в ЕГЭ и полезные материалы." />
      {items.length ? (
        <div className="stack">
          {items.map((item) => (
            <Link key={item._id} className="card news-card" to={`/news/${item._id}`} style={{ color: 'var(--text)' }}>
              <div className="row">
                <Tag kind="accent">{item.tag || 'Новости'}</Tag>
                {item.pinned ? <Tag kind="warn">закреплено</Tag> : null}
                <span className="muted small">{fmtDate(item.createdAt)}</span>
              </div>
              <h3 className="mt">{item.title}</h3>
              <p className="muted small mt">{item.body.replace(/[#*_>`[\]()]/g, '').slice(0, 220)}{item.body.length > 220 ? '…' : ''}</p>
            </Link>
          ))}
        </div>
      ) : <Empty title="Новостей пока нет" />}
    </div>
  );
}

export function NewsItemPage() {
  const { id = '' } = useParams();
  const news = useApi<NewsOneResponse>(`/news/${encodeURIComponent(id)}`);
  if (news.loading) return <Loading />;
  if (news.error || !news.data?.item) return <ErrorState error={news.error || new Error('Новость не найдена')} onRetry={news.reload} />;
  const item = news.data.item;
  return (
    <div style={{ maxWidth: 760 }}>
      <Link className="link-btn mb" to="/news"><Icon name="chevronL" size={15} />Все новости</Link>
      <div className="row mb"><Tag kind="accent">{item.tag || 'Новости'}</Tag><span className="muted small">{fmtDate(item.createdAt)}</span></div>
      <h1 className="page-title">{item.title}</h1>
      <div className="card mt"><Markdown text={item.body} /></div>
    </div>
  );
}

const FAQ = [
  ['Нужно ли регистрироваться?', 'Нет — тренировки, варианты и теория доступны без регистрации, прогресс сохраняется в браузере. Чтобы вступить в класс учителя и видеть статистику на всех устройствах, нужен аккаунт. ФИО указывать не обязательно.'],
  ['Как учитель увидит мою работу?', 'Вступите в класс по коду или ссылке от учителя и решайте выданные работы. Учитель видит баллы, ошибки, открытые подсказки и правила.'],
  ['Как считаются баллы?', 'Первичные баллы начисляются по критериям ФИПИ: задания 8 и 22 — до 2 баллов, сочинение — до 22. Вторичные считаются по шкале перевода для полного варианта.'],
  ['Нашёл ошибку в задании', 'Нажмите «Сообщить об ошибке» под заданием — сообщение уйдёт автору задания и администраторам.'],
  ['Как стать учителем?', 'При регистрации выберите «Я учитель» или переключите режим в профиле. После этого откроется кабинет учителя.'],
];

function DonateLinks() {
  const { meta } = useAppState();
  const links = (meta?.site.donate || []).filter((item) => item.url);
  if (!links.length) return <p className="muted">Ссылки для поддержки скоро появятся.</p>;
  return (
    <div className="grid grid-2">
      {links.map((item) => (
        <a key={item.url} className="card donate-card tilt" href={item.url} target="_blank" rel="noopener" style={{ color: 'var(--text)' }}>
          <div className="row"><Icon name="heart" size={18} /><b>{item.title}</b></div>
          {item.note ? <p className="muted small mt">{item.note}</p> : null}
        </a>
      ))}
    </div>
  );
}

export function SupportPage() {
  const { user, meta } = useAppState();
  const [topic, setTopic] = useState('Вопрос');
  const [email, setEmail] = useState(user?.email || '');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const mine = useApi<TicketsResponse>(user ? '/support/mine' : null, [user?._id]);

  useEffect(() => { if (user?.email) setEmail(user.email); }, [user?.email]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api('/support', { method: 'POST', body: { topic, email, message } });
      setMessage('');
      toast('Обращение отправлено', 'ok');
      mine.reload();
    } finally {
      setBusy(false);
    }
  }

  const site = meta?.site || {};
  const statusLabel: Record<string, string> = { open: 'ожидает', answered: 'есть ответ', closed: 'закрыто' };
  const statusKind: Record<string, string> = { open: 'warn', answered: 'ok', closed: '' };

  return (
    <div>
      <PageHead title="Поддержка" sub="Ответим на вопросы о платформе, поможем учителям и примем предложения." />
      <div className="grid grid-2">
        <form className="card stack" onSubmit={submit}>
          <h3>Написать в поддержку</h3>
          <label className="field"><span className="label">Тема</span><select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>{['Вопрос', 'Ошибка на сайте', 'Предложение', 'Сотрудничество', 'Другое'].map((item) => <option key={item}>{item}</option>)}</select></label>
          {user ? null : <label className="field"><span className="label">Почта</span><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Почта для ответа" /></label>}
          <label className="field"><span className="label">Сообщение</span><textarea className="input" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Опишите вопрос" required /></label>
          <button className="btn btn-primary" type="submit" disabled={busy}><Icon name="send" size={16} />{busy ? 'Отправляем…' : 'Отправить'}</button>
          <div className="row small muted">
            {site.telegram ? <a href={site.telegram} target="_blank" rel="noopener">Telegram</a> : null}
            {site.email ? <a href={`mailto:${site.email}`}>{site.email}</a> : null}
          </div>
        </form>
        <div className="card">
          <h3 className="mb">Частые вопросы</h3>
          {FAQ.map(([question, answer]) => <details className="collapse" key={question}><summary>{question}<Icon name="chevronD" size={18} /></summary><p className="muted">{answer}</p></details>)}
        </div>
      </div>
      {mine.data?.items?.length ? (
        <div className="mt">
          <h3 className="mb">Мои обращения</h3>
          <div className="stack">
            {mine.data.items.map((ticket) => (
              <div className="card card-sm" key={ticket._id}>
                <div className="row-between">
                  <div className="row"><Tag>{ticket.topic || 'Вопрос'}</Tag><Tag kind={statusKind[ticket.status] || ''}>{statusLabel[ticket.status] || ticket.status}</Tag></div>
                  <span className="muted small">{fmtDateTime(ticket.createdAt)}</span>
                </div>
                <p className="mt">{ticket.message}</p>
                {ticket.reply ? <div className="callout mt"><b>Ответ: </b>{ticket.reply}</div> : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <div className="card mt">
        <h3 className="mb">Поддержать проект</h3>
        <p className="muted mb">ruEGE бесплатный. Пожертвования идут на хостинг, базу данных и новые задания.</p>
        <DonateLinks />
      </div>
    </div>
  );
}

export function DonatePage() {
  const { meta } = useAppState();
  const site = meta?.site || {};
  return (
    <div style={{ maxWidth: 860 }}>
      <PageHead title="Поддержать проект" sub="Платформа бесплатна для учеников и учителей. Если она помогает — поддержите развитие." />
      {site.about ? <div className="card mb"><Markdown text={site.about} /></div> : null}
      <DonateLinks />
      <div className="card mt">
        <h3>На что идут деньги</h3>
        <ul className="prose mt">
          <li>Хостинг и база данных без ограничений бесплатного тарифа</li>
          <li>Новые задания, разборы и статьи теории</li>
          <li>Новые предметы: математика, обществознание и другие</li>
        </ul>
      </div>
    </div>
  );
}

export function ProjectsPage() {
  const projects = useApi<ProjectsResponse>('/projects');
  if (projects.loading) return <Loading />;
  if (projects.error) return <ErrorState error={projects.error} onRetry={projects.reload} />;
  const items = projects.data?.items || [];
  return (
    <div>
      <PageHead title="Другие проекты" sub="Полезные сервисы для подготовки к экзаменам." />
      {items.length ? (
        <div className="grid grid-3">
          {items.map((project) => (
            <a key={project._id} className="card" href={project.url || '#'} target="_blank" rel="noopener" style={{ color: 'var(--text)' }}>
              {project.tag ? <Tag kind="accent">{project.tag}</Tag> : null}
              <h3 className="mt">{project.title}</h3>
              <p className="muted small mt">{project.description}</p>
              <span className="small mt" style={{ display: 'inline-flex', gap: 4, alignItems: 'center', color: 'var(--accent)' }}>Открыть<Icon name="chevronR" size={14} /></span>
            </a>
          ))}
        </div>
      ) : <Empty title="Скоро здесь появятся другие проекты" />}
    </div>
  );
}
