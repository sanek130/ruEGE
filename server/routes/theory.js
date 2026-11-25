import { Router } from 'express';
import { Theory } from '../models/index.js';
import { requireTeacher, isAdmin } from '../lib/auth.js';
import { userBrief } from '../lib/present.js';
import { wrap, fail, clampStr, makeCode } from '../lib/util.js';
import { listTheory, findTheoryBySlug, getContent } from '../lib/content.js';

const r = Router();
const brief = (t) => ({ _id: t._id, slug: t.slug, title: t.title, n: t.n, summary: t.summary, official: t.official, visibility: t.visibility, author: userBrief(t.author), forkedFrom: t.forkedFrom, updatedAt: t.updatedAt });

// Общая теория — из контента на GitHub (content/theory.js), свои статьи учителей — из БД
r.get('/', wrap(async (req, res) => {
  const items = await listTheory(req.query, req.user);
  res.json({ items });
}));

r.get('/:slug', wrap(async (req, res) => {
  const data = await findTheoryBySlug(req.params.slug, req.user);
  if (!data) fail(404, 'Статья не найдена');
  res.json(data);
}));

function slugify(s) {
  const map = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ы: 'y', э: 'e', ю: 'yu', я: 'ya' };
  return String(s).toLowerCase().split('').map((c) => map[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'statya';
}

async function loadBase(slug) {
  // база для форка может быть общей (из контента GitHub) или из БД
  if (!slug) return null;
  const d = await findTheoryBySlug(slug, null);
  return d ? d.theory : null;
}

r.post('/', requireTeacher, wrap(async (req, res) => {
  const b = req.body;
  const base = await loadBase(b.forkFrom);
  const title = clampStr(b.title || (base ? base.title + ' (моя версия)' : ''), 200).trim();
  if (!title) fail(400, 'Введите заголовок');
  const t = await Theory.create({
    subject: b.subject || 'russian', slug: `${slugify(title)}-${makeCode(4).toLowerCase()}`, title,
    n: Array.isArray(b.n) ? b.n.map(Number).filter(Boolean) : (base?.n || []),
    summary: clampStr(b.summary ?? base?.summary, 500), body: clampStr(b.body ?? base?.body, 100000),
    author: req.user._id, visibility: ['public', 'unlisted', 'private'].includes(b.visibility) ? b.visibility : 'private',
    official: false, forkedFrom: base?.slug,
  });
  res.json({ theory: brief(t) });
}));

r.put('/:slug', requireTeacher, wrap(async (req, res) => {
  const c = await findTheoryBySlug(req.params.slug);
  if (c && c.theory.official) fail(403, 'Общую теорию правит только коммит в репозиторий — создайте свою версию');
  const t = await Theory.findOne({ slug: req.params.slug });
  if (!t) fail(404, 'Статья не найдена');
  if (!isAdmin(req.user) && String(t.author) !== String(req.user._id)) fail(403, 'Редактировать можно только свои статьи — создайте свою версию');
  const b = req.body;
  if (b.title) t.title = clampStr(b.title, 200);
  if (b.summary != null) t.summary = clampStr(b.summary, 500);
  if (b.body != null) t.body = clampStr(b.body, 100000);
  if (Array.isArray(b.n)) t.n = b.n.map(Number).filter(Boolean);
  if (['public', 'unlisted', 'private'].includes(b.visibility) && !t.official) t.visibility = b.visibility;
  await t.save();
  res.json({ theory: brief(t) });
}));

r.delete('/:slug', requireTeacher, wrap(async (req, res) => {
  const c = await findTheoryBySlug(req.params.slug);
  if (c && c.theory.official) fail(403, 'Общая теория живёт в репозитории GitHub — её нельзя удалить из сайта');
  const t = await Theory.findOne({ slug: req.params.slug });
  if (!t) fail(404, 'Статья не найдена');
  if (!isAdmin(req.user) && String(t.author) !== String(req.user._id)) fail(403, 'Нет доступа');
  await t.deleteOne();
  res.json({ ok: true });
}));

// Админ: мгновенно перечитать контент с GitHub (theory/materials), не дожидаясь TTL
r.post('/refresh', isAdmin, wrap(async (req, res) => {
  const c = await getContent(true);
  res.json({ ok: true, theory: c.theory.length, tasks: c.tasks.length, variants: c.variants.length });
}));

export default r;
