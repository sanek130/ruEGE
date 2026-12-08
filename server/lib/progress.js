import { User, Mistake, Task, TaskStat } from '../models/index.js';
import { isCatalogTask } from './catalog.js';
import { repetitionSchedule } from '../../shared/preparation.js';
import { dayKey } from './util.js';

// Стрик: сколько дней подряд ученик занимается
export async function touchStreak(userId) {
  if (!userId) return null;
  const u = await User.findById(userId).select('streak');
  if (!u) return null;
  const today = dayKey();
  const yesterday = dayKey(new Date(Date.now() - 86400000));
  const s = u.streak || { current: 0, best: 0, lastDay: '' };
  if (s.lastDay === today) return s;
  s.current = s.lastDay === yesterday ? (s.current || 0) + 1 : 1;
  s.best = Math.max(s.best || 0, s.current);
  s.lastDay = today;
  u.streak = s;
  u.lastSeen = new Date();
  await u.save();
  return s;
}

// Учёт ошибок и расписание повторений
export async function recordResult(userId, task, correct, answer) {
  const taskId = task._id || task;
  if (isCatalogTask(taskId)) {
    await TaskStat.updateOne({ task: taskId }, { $inc: { attempts: 1, correct: correct ? 1 : 0 } }, { upsert: true });
  } else {
    await Task.updateOne({ _id: taskId }, { $inc: { 'stats.attempts': 1, 'stats.correct': correct ? 1 : 0 } });
  }
  if (!userId) return;
  const m = await Mistake.findOne({ user: userId, task: taskId });
  const at = new Date();
  if (!correct) {
    const schedule = repetitionSchedule(0, false, at);
    if (m) {
      m.wrongCount += 1;
      Object.assign(m, { streak: 0, resolved: false, lastAnswer: answer, lastWrongAt: at,
        reviewStage: schedule.stage, nextReviewAt: schedule.nextReviewAt });
      await m.save();
    } else await Mistake.create({ user: userId, task: taskId, n: task.n, lastAnswer: answer,
      lastWrongAt: at, reviewStage: schedule.stage, nextReviewAt: schedule.nextReviewAt });
  } else if (m && !m.resolved && (!m.nextReviewAt || m.nextReviewAt <= at)) {
    const schedule = repetitionSchedule(m.reviewStage ?? m.streak, true, at);
    Object.assign(m, { streak: schedule.stage, resolved: schedule.resolved,
      reviewStage: schedule.stage, nextReviewAt: schedule.nextReviewAt });
    await m.save();
  }
}
