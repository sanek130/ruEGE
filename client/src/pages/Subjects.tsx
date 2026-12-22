import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { PageHead } from '../components/ui';
import { SUBJECT_STORAGE_KEY, useAppState } from '../lib/app-store';

export function SubjectsPage() {
  const { meta } = useAppState();
  if (!meta) return null;
  const selectSubject = (slug: string) => {
    try { localStorage.setItem(SUBJECT_STORAGE_KEY, slug); } catch { /* unavailable */ }
  };
  return (
    <div>
      <PageHead title="Предметы ЕГЭ" sub="Выберите предмет для подготовки" />
      <section className="subject-group">
        <h2>Доступные предметы</h2>
        <div className="subject-catalog">
          {meta.subjects.map((subject) => (
            <Link key={subject.slug} className="subject-entry subject-entry-active" to="/train" onClick={() => selectSubject(subject.slug)}>
              <span className="subject-initial">{subject.slug === 'russian' ? 'Аа' : subject.title.slice(0, 1)}</span>
              <span className="subject-entry-name"><strong>{subject.title}</strong><small>{subject.tasks.length} номеров в банке</small></span>
              <Icon name="chevronR" size={16} />
            </Link>
          ))}
        </div>
      </section>
      <section className="subject-group">
        <h2>В планах</h2>
        <div className="subject-catalog">
          {meta.upcoming.map((subject) => (
            <article key={subject.slug} className="subject-entry">
              <span className="subject-initial">{subject.icon}</span>
              <span className="subject-entry-name"><strong>{subject.title}</strong>{subject.detail ? <small>{subject.detail}</small> : null}</span>
              <span className="subject-later">Позже</span>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
