import { Router } from 'express';
import { lessons } from '../seed/lessons.js';
import { Theory } from '../models/index.js';
import { requireTeacher, isAdmin } from '../lib/auth.js';
import { userBrief } from '../lib/present.js';
import { wrap, fail, clampStr, makeCode } from '../lib/util.js';
import { catalogTheory, findTheoryAny, catalogTheoryBySlug } from '../lib/catalog.js';

const r = Router();
const brief = (t) => ({ _id: t._id, slug: t.slug, title: t.title, n: t.n, summary: t.summary, official: t.official, visibility: t.visibility, author: userBrief(t.author), forkedFrom: t.forkedFrom, updatedAt: t.updatedAt });

const firstN = (t) => (Array.isArray(t.n) && t.n.length ? Math.min(...t.n) : 999);
const cmpTheory = (a, b) => (b.official - a.official) || (firstN(a) - firstN(b)) || String(a.title).localeCompare(String(b.title), 'ru');

function filterCatalog(req) {
  const subject = req.query.subject || 'russian';
  let list = catalogTheory.filter((t) => t.subject === subject && t.visibility === 'public');
  if (req.query.n) list = list.filter((t) => (t.n || []).includes(Number(req.query.n)));
  return list;
}

r.get('/', wrap(async (req, res) => {
  const or = [{ official: true }, { visibility: 'public' }];
  if (req.user) or.push({ author: req.user._id });
  const q = { subject: req.query.subject || 'russian', $or: or,
    $nor: [{ official: true, slug: { $in: catalogTheory.map((article) => article.slug) } }] };
  if (req.query.n) q.n = Number(req.query.n);
  const dbItems = await Theory.find(q).sort({ official: -1, n: 1, title: 1 }).populate('author', 'name role').select('-body').lean();
  const merged = [...filterCatalog(req), ...dbItems].sort(cmpTheory);
  res.json({ items: merged.map(brief) });
}));

r.get('/quick/lessons', (req, res) => res.json({ lessons }));

r.get('/:slug', wrap(async (req, res) => {
  const t = await findTheoryAny(req.params.slug);
  if (!t) fail(404, 'Статья не найдена');
  const authorId = t.author?._id || t.author;
  const mine = req.user && (isAdmin(req.user) || String(authorId) === String(req.user._id));
  if (t.visibility === 'private' && !t.official && !mine) fail(403, 'Это приватная статья');
  const versions = await Theory.find({ forkedFrom: t.slug, $or: [{ visibility: 'public' }, ...(req.user ? [{ author: req.user._id }] : [])] }).populate('author', 'name').select('slug title author visibility').lean();
  res.json({ theory: { ...brief(t), body: t.body, canEdit: !!mine && !t.seedKey && !catalogTheoryBySlug(t.slug) }, versions: versions.map(brief) });
}));

function slugify(s) {
  const map = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ы: 'y', э: 'e', ю: 'yu', я: 'ya' };
  return String(s).toLowerCase().split('').map((c) => map[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'statya';
}

r.post('/', requireTeacher, wrap(async (req, res) => {
  const b = req.body;
  let base = null;
  if (b.forkFrom) base = await findTheoryAny(b.forkFrom);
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
  if (catalogTheoryBySlug(req.params.slug)) fail(403, 'Эта статья из репозитория — её можно изменить только через репозиторий. Создайте свою версию.');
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
  if (catalogTheoryBySlug(req.params.slug)) fail(403, 'Эта статья из репозитория — удалить её можно только через репозиторий');
  const t = await Theory.findOne({ slug: req.params.slug });
  if (!t) fail(404, 'Статья не найдена');
  if (t.official && !isAdmin(req.user)) fail(403, 'Общую теорию может удалить только администратор');
  if (!isAdmin(req.user) && String(t.author) !== String(req.user._id)) fail(403, 'Нет доступа');
  await t.deleteOne();
  res.json({ ok: true });
}));

export default r;
