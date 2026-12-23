import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { SUBJECT_STORAGE_KEY, useAppState } from '../lib/app-store';
import './subjects.css';

const marks: Record<string, string> = {
  russian: 'Аа',
  'math-profil': 'π',
  'math-basic': '∑',
  informatics: '</>',
};

const markFor = (slug: string, icon?: string) => marks[slug] || icon || slug.slice(0, 2);

export function SubjectsPage() {
  const { meta } = useAppState();
  const navigate = useNavigate();
  const openSubject = (slug: string) => {
    try { localStorage.setItem(SUBJECT_STORAGE_KEY, slug); } catch { /* unavailable */ }
    navigate('/train');
  };
  if (!meta) return null;

  interface SubjectTile {
    slug: string;
    title: string;
    detail: string;
    mark: string;
    status: 'active' | 'planned';
  }
  const active: SubjectTile[] = meta.subjects.map((subject) => ({
    slug: subject.slug,
    title: subject.title,
    detail: `${subject.tasks.length} номеров в банке`,
    mark: markFor(subject.slug),
    status: 'active',
  }));
  const planned: SubjectTile[] = meta.upcoming
    .filter((subject) => !meta.subjects.some((item) => item.slug === subject.slug))
    .map((subject) => ({
      slug: subject.slug,
      title: subject.title,
      detail: subject.detail || 'Банк заданий в разработке',
      mark: markFor(subject.slug, subject.icon),
      status: 'planned',
    }));

  const tile = (item: SubjectTile) => (
    <li key={item.slug} className={`subjects-tile subj-${item.slug} subjects-tile-${item.status}`}>
      <span className="subjects-mark" aria-hidden="true">{item.mark}</span>
      <h2>{item.title}</h2>
      <p>{item.detail}</p>
      {item.status === 'active' ? (
        <button type="button" className="subjects-open" aria-label={`Открыть предмет: ${item.title}`} onClick={() => openSubject(item.slug)}>
          Открыть <Icon name="chevronR" size={15} />
        </button>
      ) : (
        <span className="subjects-status"><Icon name="clock" size={14} />Скоро</span>
      )}
    </li>
  );

  return (
    <div className="subjects-page">
      <header className="subjects-heading">
        <h1>Предметы ЕГЭ</h1>
        <p>Выберите предмет для подготовки — банк, тренировки и разборы работают одинаково для каждого</p>
      </header>
      <ul className="subjects-panel subjects-panel-active" aria-label="Доступные предметы">
        {active.map(tile)}
      </ul>
      {planned.length > 0 && (
        <section className="subjects-extra" aria-label="Предметы в планах">
          <h2 className="subjects-extra-title">В планах</h2>
          <ul className="subjects-panel subjects-panel-planned">
            {planned.map(tile)}
          </ul>
        </section>
      )}
      <p className="subjects-foot"><Link to="/bank">Открыть банк заданий</Link> — там можно листать карточки стрелками или свайпом.</p>
    </div>
  );
}
