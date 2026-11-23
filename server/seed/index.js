import bcrypt from 'bcryptjs';
import { Task, Passage, Variant, Theory, News, Project, Setting, User, Klass, Assignment } from '../models/index.js';
import { theory } from './theory.js';
import { passages, tasks, variants, news, projects } from './tasks.js';
import { makeCode } from '../lib/util.js';

// Добавляет недостающие стартовые материалы. Уже существующие (по seedKey/slug) не перезаписываются,
// чтобы правки администратора не терялись. FORCE_SEED=1 — перезаписать общую теорию.
export async function seedIfEmpty() {
  const force = process.env.FORCE_SEED === '1';
  const pIds = {};
  for (const p of passages) {
    let doc = await Passage.findOne({ seedKey: p.seedKey });
    if (!doc) doc = await Passage.create(p);
    pIds[p.seedKey] = doc._id;
  }
  const tIds = {};
  let added = 0;
  for (const t of tasks) {
    let doc = await Task.findOne({ seedKey: t.seedKey });
    if (!doc || force) {
      const data = { ...t, passage: t.passage ? pIds[t.passage] : undefined };
      if (doc) { Object.assign(doc, data); await doc.save(); } else { doc = await Task.create(data); added++; }
    }
    tIds[t.seedKey] = doc._id;
  }
  for (const v of variants) {
    if (await Variant.exists({ seedKey: v.seedKey })) continue;
    await Variant.create({ ...v, tasks: v.tasks.map((k) => tIds[k]).filter(Boolean), visibility: 'public', code: makeCode() });
  }
  for (const th of theory) {
    const doc = await Theory.findOne({ slug: th.slug });
    if (!doc) await Theory.create({ ...th, official: true, visibility: 'public' });
    else if (force && doc.official) { Object.assign(doc, th); await doc.save(); }
  }
  for (const n of news) if (!(await News.exists({ seedKey: n.seedKey }))) await News.create(n);
  for (const p of projects) if (!(await Project.exists({ seedKey: p.seedKey }))) await Project.create(p);
  if (!(await Setting.exists({ key: 'site' }))) {
    await Setting.create({ key: 'site', value: {
      donate: [
        { title: 'Boosty', url: 'https://boosty.to/', note: 'Ежемесячная поддержка проекта' },
        { title: 'DonationAlerts', url: 'https://www.donationalerts.com/', note: 'Разовый донат' },
      ],
      telegram: 'https://t.me/', email: 'support@ruege.ru',
      about: 'ruEGE — бесплатная платформа подготовки к ЕГЭ. Проект развивается на донаты.',
    } });
  }
  if (process.env.SEED_DEMO === '1' || (process.env.MEMORY_DB && process.env.SEED_DEMO !== '0')) await seedDemo();
  console.log(`[seed] ok, новых заданий: ${added}`);
}

async function seedDemo() {
  if (await User.exists({ email: 'teacher@demo.ru' })) return;
  const hash = await bcrypt.hash('demo1234', 10);
  const teacher = await User.create({ email: 'teacher@demo.ru', name: 'Анна Сергеевна Петрова', role: 'teacher', passwordHash: hash });
  const student = await User.create({ email: 'student@demo.ru', name: 'Иван Смирнов', role: 'student', passwordHash: hash });
  const s2 = await User.create({ email: 'student2@demo.ru', name: 'Мария Ковалёва', role: 'student', passwordHash: hash });
  await User.create({ email: 'admin@demo.ru', name: 'Администратор', role: 'admin', passwordHash: hash });
  const k = await Klass.create({ name: '11 «А» · русский язык', teacher: teacher._id, code: 'DEMO11', students: [student._id, s2._id] });
  const v = await Variant.findOne({ seedKey: 'v-demo-2' });
  const v2 = await Variant.findOne({ seedKey: 'v-tr-15' });
  await Assignment.create({ class: k._id, variant: v._id, teacher: teacher._id, title: 'Пробник к пятнице', deadline: new Date(Date.now() + 5 * 86400000), settings: { showTable: 'full' } });
  await Assignment.create({ class: k._id, variant: v2._id, teacher: teacher._id, title: 'Тренировка: Н и НН', settings: { showTable: 'scores' } });
  console.log('[seed] демо: teacher@demo.ru / student@demo.ru / admin@demo.ru, пароль demo1234');
}
