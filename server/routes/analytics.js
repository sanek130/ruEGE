import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { cohort, events, experimentName, twoProportions } from '../../shared/experiments.js';
import { Attempt, Mistake, Setting, StudyEvent } from '../models/index.js';
import { requireAdmin } from '../lib/auth.js';
import { dayKey, fail, wrap } from '../lib/util.js';

const r = Router();
const flag = () => Setting.findOne({ key: experimentName }).lean();
const limiter = rateLimit({ windowMs: 60000, limit: 90, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Слишком много событий' } });

r.get('/config', wrap(async (req, res) => {
  res.json({ homeExperiment: (await flag())?.value === true });
}));

r.post('/events', limiter, wrap(async (req, res) => {
  const { event, visitor, experiment } = req.body || {};
  if (!events.includes(event) || typeof visitor !== 'string' || !/^[0-9a-f]{32}$/.test(visitor)) fail(400, 'Неизвестный тип события');
  const group = experiment === experimentName && event.startsWith('home.') && (await flag())?.value === true ? cohort(visitor) : '';
  const row = { event, visitor, day: dayKey(), cohort: group };
  await StudyEvent.updateOne(row, { $setOnInsert: row }, { upsert: true });
  res.status(204).end();
}));

r.get('/dashboard', requireAdmin, wrap(async (req, res) => {
  const days = [7, 14, 30].includes(Number(req.query.days)) ? Number(req.query.days) : 7;
  const since = new Date(Date.now() - days * 86400e3);
  const match = { startedAt: { $gte: since } };
  const n = Number(req.query.n);
  if (Number.isInteger(n) && n >= 1 && n <= 27) match['items.n'] = n;
  if (req.query.segment === 'registered') match.user = { $ne: null };
  if (req.query.segment === 'guest') match.user = null;
  const [attempts, usage, traffic, experiment, repeated] = await Promise.all([
    Attempt.aggregate([{ $match: match }, { $group: { _id: { kind: '$kind', mode: '$mode' },
      started: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status', 'finished'] }, 1, 0] } },
      count: { $sum: { $size: '$items' } } } }]),
    Attempt.aggregate([{ $match: match }, { $unwind: '$items' },
      { $match: { 'items.checked': true, 'items.pending': { $ne: true }, 'items.answer': { $nin: ['', null] }, ...(match['items.n'] ? { 'items.n': n } : {}) } },
      { $group: { _id: '$items.n', checked: { $sum: 1 }, correct: { $sum: { $cond: ['$items.correct', 1, 0] } } } },
      { $sort: { _id: 1 } }]),
    StudyEvent.aggregate([{ $match: { day: { $gte: dayKey(since) } } },
      { $group: { _id: { day: '$day', event: '$event' }, count: { $sum: 1 } } },
      { $sort: { '_id.day': -1 } }]),
    StudyEvent.aggregate([{ $match: { day: { $gte: dayKey(since) }, cohort: { $in: ['a', 'b'] } } },
      { $group: { _id: { visitor: '$visitor', cohort: '$cohort' },
        seen: { $max: { $cond: [{ $eq: ['$event', 'home.view'] }, 1, 0] } },
        converted: { $max: { $cond: [{ $eq: ['$event', 'home.cta'] }, 1, 0] } } } },
      { $match: { seen: 1 } },
      { $group: { _id: '$_id.cohort', seen: { $sum: '$seen' }, converted: { $sum: '$converted' } } }]),
    Mistake.aggregate([{ $match: { lastWrongAt: { $gte: since }, ...(match['items.n'] ? { n } : {}) } },
      { $group: { _id: null, tasks: { $sum: { $cond: [{ $gt: ['$wrongCount', 1] }, 1, 0] } } } }]),
  ]);
  const group = (name) => experiment.find((row) => row._id === name) || { seen: 0, converted: 0 };
  res.json({ days, attempts, usage, traffic, repeatCards: repeated[0]?.tasks || 0,
    experiment: { active: (await flag())?.value === true, a: group('a'), b: group('b'), result: twoProportions(group('a'), group('b')) } });
}));

r.put('/experiment', requireAdmin, wrap(async (req, res) => {
  if (typeof req.body?.active !== 'boolean') fail(400, 'Укажите состояние эксперимента');
  await Setting.updateOne({ key: experimentName }, { $set: { value: req.body.active } }, { upsert: true });
  res.json({ active: req.body.active });
}));

export default r;
