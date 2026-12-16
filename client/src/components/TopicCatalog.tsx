import { Link } from 'react-router-dom';
import { pluralN } from '../lib/format';
import type { SubjectMeta, StatByNumber, TaskCountRow } from '../lib/types';
import { Icon } from './Icon';

export function TopicCatalog({ rows, stats = [], subject }: { rows: TaskCountRow[]; stats?: StatByNumber[]; subject: SubjectMeta }) {
  const counts = rows.reduce<Record<number, number>>((acc, row) => {
    if (row.n) acc[row.n] = (acc[row.n] || 0) + row.count;
    return acc;
  }, {});
  const byN = new Map(stats.map((item) => [item.n, item]));
  return (
    <div className="workspace-topic-grid">
      {subject.tasks.map((task) => (
        <Link key={task.n} className="workspace-topic" to={`/train/${task.n}`}>
          <div className="workspace-topic-top"><span>{String(task.n).padStart(2, '0')}</span><Icon name="chevronR" size={14} /></div>
          <strong>{task.title}</strong>
          <small>
            {pluralN(counts[task.n] || 0, 'задание', 'задания', 'заданий')}
            {byN.get(task.n) ? ` · ${byN.get(task.n)!.percent}%` : ''}
          </small>
        </Link>
      ))}
    </div>
  );
}
