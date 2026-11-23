import { User, Mistake, Task } from '../models/index.js';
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

// Учёт ошибок для «Работы над ошибками»: задача закрывается после 2 верных решений подряд
export async function recordResult(userId, task, correct, answer) {
  await Task.updateOne({ _id: task._id || task }, { $inc: { 'stats.attempts': 1, 'stats.correct': correct ? 1 : 0 } });
  if (!userId) return;
  const taskId = task._id || task;
  const m = await Mistake.findOne({ user: userId, task: taskId });
  if (!correct) {
    if (m) { m.wrongCount += 1; m.streak = 0; m.resolved = false; m.lastAnswer = answer; await m.save(); }
    else await Mistake.create({ user: userId, task: taskId, n: task.n, lastAnswer: answer });
  } else if (m && !m.resolved) {
    m.streak += 1;
    if (m.streak >= 2) m.resolved = true;
    await m.save();
  }
}
