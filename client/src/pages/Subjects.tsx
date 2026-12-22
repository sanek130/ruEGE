import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { SUBJECT_STORAGE_KEY, useAppState } from '../lib/app-store';
import './subjects.css';

const featured = [
  { slug: 'russian', mark: 'Аа' },
  { slug: 'math-profil', mark: 'π' },
  { slug: 'informatics', mark: '</>' },
];

export function SubjectsPage() {
  const { meta } = useAppState();
  const navigate = useNavigate();
  const openSubject = (slug: string) => {
    try { localStorage.setItem(SUBJECT_STORAGE_KEY, slug); } catch { /* unavailable */ }
    navigate('/train');
  };
  if (!meta) return null;
  const subjects = featured.map(({ slug, mark }) => {
    const active = meta.subjects.find((subject) => subject.slug === slug);
    const upcoming = meta.upcoming.find((subject) => subject.slug === slug);
    return { slug, mark, active, upcoming };
  });
  const otherActive = meta.subjects.filter(({ slug }) => !featured.some((subject) => subject.slug === slug));
  const otherUpcoming = meta.upcoming.filter(({ slug }) => !subjects.some((subject) => subject.slug === slug) && !otherActive.some((subject) => subject.slug === slug));

  return (
    <div className="subjects-page">
      <header className="subjects-heading">
        <h1>Предметы ЕГЭ</h1>
        <p>Выберите предмет для подготовки</p>
      </header>
      <ul className="subjects-panel" aria-label="Основные предметы">
        {subjects.map(({ slug, mark, active, upcoming }) => {
          const title = active?.title ?? upcoming?.title;
          if (!title) return null;
          return (
            <li key={slug} className="subjects-tile">
              <span className="subjects-mark" aria-hidden="true">{mark}</span>
              <h2>{title}</h2>
              <p>{active ? `${active.tasks.length} номеров в банке` : upcoming?.detail}</p>
              {active ? (
                <button type="button" className="subjects-open" aria-label={`Открыть предмет: ${title}`} onClick={() => openSubject(slug)}>
                  Открыть <Icon name="chevronR" size={15} />
                </button>
              ) : <span className="subjects-status">В разработке</span>}
            </li>
          );
        })}
      </ul>
      {otherActive.length > 0 && (
        <section className="subjects-extra" aria-label="Другие доступные предметы">
          <h2>Другие доступные предметы</h2>
          <ul>{otherActive.map((subject) => <li key={subject.slug}><button type="button" className="subjects-open" onClick={() => openSubject(subject.slug)}>{subject.title} <Icon name="chevronR" size={15} /></button></li>)}</ul>
        </section>
      )}
      {otherUpcoming.length > 0 && (
        <details className="subjects-extra">
          <summary>Другие предметы в планах</summary>
          <ul>{otherUpcoming.map((subject) => <li key={subject.slug}>{subject.title}{subject.detail ? ` · ${subject.detail}` : ''}</li>)}</ul>
        </details>
      )}
    </div>
  );
}
