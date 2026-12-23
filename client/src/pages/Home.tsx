import { useMemo, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { api } from '../lib/api';
import { createAttempt } from '../lib/attempts';
import { currentSubjectSlug, SUBJECT_STORAGE_KEY, useAppState } from '../lib/app-store';
import { fmtDate, pluralN } from '../lib/format';
import { startStudy } from '../lib/study-actions';
import { useApi } from '../lib/use-api';
import { toast } from '../lib/toast';
import type { Attempt, StatsMe, TaskCountsResponse } from '../lib/types';

interface MineResponse { items: Attempt[] }
interface Assignment { _id: string; title: string; tasks?: number; deadline?: string; my?: { status?: string } }
interface AssignmentsResponse { assigned?: Assignment[] }
interface CountRow { n?: number; count: number }

export function HomePage() {
  const { user, meta } = useAppState();
  const navigate = useNavigate();
  const subjectSlug = useMemo(() => currentSubjectSlug(meta), [meta]);
  const subject = meta?.subjects.find((item) => item.slug === subjectSlug) || meta?.subjects[0];
  const [selectedN, setSelectedN] = useState<number | null>(null);

  const counts = useApi<TaskCountsResponse>(subject ? `/tasks/counts?subject=${subject.slug}` : null);
  const mine = useApi<MineResponse>('/attempts/mine?limit=8', [], true);
  const stats = useApi<StatsMe>(user ? '/stats/me' : null, [user?._id], true);
  const assignments = useApi<AssignmentsResponse>(user ? '/classes/assignments/mine' : null, [user?._id], true);

  if (!subject || counts.loading) return <div className="page-loading" />;

  const rows = (counts.data?.rows || []) as CountRow[];
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const recent = mine.data?.items?.find((attempt) => attempt.status === 'active');
  const pendingWorks = (assignments.data?.assigned || []).filter((item) => item.my?.status !== 'finished');
  const countByN = rows.reduce<Record<number, number>>((acc, row) => {
    if (row.n) acc[row.n] = (acc[row.n] || 0) + row.count;
    return acc;
  }, {});

  async function openAssignment(assignment: Assignment) {
    const attempt = await createAttempt({ assignment: assignment._id });
    navigate(`/solve/${attempt._id}`);
  }

  const selectedTask = subject.tasks.find((task) => task.n === selectedN);

  const todayCount = stats.data?.days?.[new Date().toISOString().slice(0, 10)] ?? 0;
  const dailyGoal = Math.min(Math.max(Number(stats.data?.user?.targetScore ?? 0) || 5, 1), 60);
  const goalPct = Math.min(Math.round((todayCount / dailyGoal) * 100), 100);
  const rawStreak = stats.data?.user?.streak;
  const streakDays = typeof rawStreak === 'number' ? rawStreak : Number(rawStreak?.current ?? 0) || 0;

  return (
    <div className={`home-v2 subj-${subject.slug}`} data-subject={subject.slug}>
      <section className="home-hero anim-in">
        <div className="home-hero-main">
          <h1 className="home-hero-title">Подготовка к <span className="grad">ЕГЭ</span></h1>
          <p className="home-hero-sub">Тренажёр, банк заданий ФИПИ и разборы — всё в одном месте</p>
          <div className="home-hero-actions">
            <button className="btn btn-glow btn-lg" type="button" onClick={() => startStudy({ quick: 5, subject: subject.slug }, navigate).catch(() => {})}>
              <Icon name="play" size={17} />Начать тренировку
            </button>
            <button className="btn btn-hero-ghost btn-lg" type="button" onClick={() => { setSelectedN(subject.tasks[0]?.n ?? null); document.getElementById('home-endless')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
              <Icon name="repeat" size={17} />Решать без конца
            </button>
          </div>
        </div>
        <div className="home-hero-side">
          {meta && meta.subjects.length > 1 ? (
            <label className="home-hero-subject-field">
              <span className="home-hero-label">Предмет</span>
              <select
                className="input hero-subject"
                aria-label="Предмет ЕГЭ"
                value={subject.slug}
                onChange={(event) => {
                  try { localStorage.setItem(SUBJECT_STORAGE_KEY, event.target.value); } catch { /* unavailable */ }
                  navigate('/', { replace: true });
                }}
              >
                {meta.subjects.map((item) => <option key={item.slug} value={item.slug}>{item.title}</option>)}
              </select>
            </label>
          ) : null}
          <div className="goal-widget">
            <div className="goal-head">
              <Icon name="target" size={16} />
              <b>Цель на сегодня</b>
              <span className="goal-count">{todayCount} / {dailyGoal}</span>
            </div>
            <div className="goal-bar" role="progressbar" aria-valuenow={goalPct} aria-valuemin={0} aria-valuemax={100} aria-label="Прогресс дневной цели">
              <div className="goal-bar-fill" style={{ width: `${goalPct}%` }} />
            </div>
            <div className="goal-note">
              {todayCount >= dailyGoal
                ? 'Цель выполнена — отличный темп! 🔥'
                : `Решено заданий сегодня: ${todayCount}. Осталось ${Math.max(dailyGoal - todayCount, 0)}.`}
            </div>
          </div>
          <div className="home-hero-meta">
            <span><b>{total.toLocaleString('ru-RU')}</b> заданий ФИПИ</span>
            <span><b>{stats.data?.totals?.percent ?? 0}%</b> точность</span>
            <span><b>{streakDays}</b> дн. подряд</span>
          </div>
        </div>
      </section>

      {pendingWorks.length ? (
        <section className="home-block">
          <h2 className="home-h"><Icon name="edit" size={18} />Домашнее задание от учителя</h2>
          <div className="list">
            {pendingWorks.slice(0, 5).map((assignment) => {
              const late = assignment.deadline && new Date(assignment.deadline) < new Date();
              return (
                <div className="list-item" key={assignment._id}>
                  <div>
                    <b>{assignment.title}</b>
                    <div className="muted small">{[
                      pluralN(assignment.tasks || 0, 'задание', 'задания', 'заданий'),
                      assignment.deadline ? `до ${fmtDate(assignment.deadline)}` : 'без срока',
                      late ? 'срок прошёл' : '',
                    ].filter(Boolean).join(' · ')}</div>
                  </div>
                  <button className="btn btn-primary btn-sm" type="button" onClick={() => openAssignment(assignment).catch((error) => toast(error instanceof Error ? error.message : 'Ошибка', 'error'))}>
                    {assignment.my?.status === 'active' ? 'Продолжить' : 'Выполнить'}
                  </button>
                </div>
              );
            })}
          </div>
          {pendingWorks.length > 5 ? <Link className="link-btn" to="/classes">Все работы <Icon name="chevronR" size={14} /></Link> : null}
        </section>
      ) : null}

      <section className="home-block">
        <h2 className="home-h"><Icon name="play" size={18} />Тренировка</h2>
        <div className="home-actions">
          {recent ? <Link className="btn btn-primary btn-lg" to={`/solve/${recent._id}`}><Icon name="play" size={18} />Продолжить решение</Link> : null}
          <button className="btn btn-ghost btn-lg" type="button" onClick={() => startStudy({ quick: 5, subject: subject.slug }, navigate).catch(() => {})}><Icon name="clock" size={16} />5 минут</button>
          <button className="btn btn-ghost btn-lg" type="button" onClick={() => startStudy({ quick: 15, subject: subject.slug }, navigate).catch(() => {})}><Icon name="clock" size={16} />15 минут</button>
          <Link className="btn btn-ghost btn-lg" to="/train"><Icon name="target" size={16} />По номерам</Link>
        </div>
        <p className="muted small">Короткие подборки с проверкой и разбором каждого ответа.</p>
      </section>

      <section className="home-block">
        <h2 className="home-h"><Icon name="book" size={18} />ФИПИ · банк заданий</h2>
        <div className="home-actions">
          <Link className="btn btn-ghost btn-lg" to="/bank"><Icon name="target" size={16} />Открыть банк</Link>
          <Link className="btn btn-ghost btn-lg" to="/variants"><Icon name="chart" size={16} />Пробные варианты</Link>
          <Link className="btn btn-ghost btn-lg" to="/mistakes"><Icon name="repeat" size={16} />Ошибки</Link>
        </div>
      </section>

      <section className="home-block" id="home-endless">
        <h2 className="home-h"><Icon name="layers" size={18} />Бесконечное решение <span className="home-hint">нажмите номер — откроется запуск</span></h2>
        <div className="endless-chips">
          {subject.tasks.map((task, index) => (
            <button
              key={task.n}
              type="button"
              className={`endless-chip anim-in${selectedN === task.n ? ' on' : ''}`}
              style={{ '--i': Math.min(index, 14) } as CSSProperties}
              title={task.title}
              onClick={() => setSelectedN(task.n)}
            >
              {String(task.n).padStart(2, '0')}
            </button>
          ))}
        </div>
        {selectedTask ? (
          <div className="endless-detail open">
            <div className="endless-detail-in">
              <div className="endless-panel">
                <span className="endless-panel-num">{String(selectedTask.n).padStart(2, '0')}</span>
                <div className="endless-panel-info">
                  <b>{selectedTask.title}</b>
                  <div className="muted small">{[
                    selectedTask.max ? `${selectedTask.max} ${selectedTask.max === 1 ? 'балл' : selectedTask.max < 5 ? 'балла' : 'баллов'} на экзамене` : null,
                    countByN[selectedTask.n] ? `${pluralN(countByN[selectedTask.n], 'задание', 'задания', 'заданий')} в банке` : null,
                  ].filter(Boolean).join(' · ')}</div>
                </div>
                <div className="row">
                  <button className="btn btn-primary" type="button" onClick={() => startStudy({ endless: selectedTask.n, subject: subject.slug }, navigate).catch(() => {})}>
                    <Icon name="repeat" size={16} />Решать без конца
                  </button>
                  <Link className="btn btn-ghost" to={`/train/${selectedTask.n}`}>Подобрать тренировку</Link>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
