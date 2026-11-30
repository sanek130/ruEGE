import bcrypt from 'bcryptjs';
import { Task, Passage, Variant, Theory, News, Project, Setting, User, Klass, Assignment } from '../models/index.js';
import { news, projects } from './tasks.js';
import { catalogTheory, variantBySeedKey, seedOid, catalogVariants } from '../lib/catalog.js';

// Контент (задания, варианты, теория, тексты) больше не хранится в БД —
// он загружается в память из server/seed/*.js (см. server/lib/catalog.js).
// Здесь остаются только служебные данные: настройки, новости, проекты, демо-аккаунты.
// При старте удаляются старые seed-документы контента из БД.
export async function seedIfEmpty() {
  const pruned = await pruneSeedContent();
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
  console.log(`[seed] ok${pruned ? `, удалено старых записей контента: ${pruned}` : ''}`);
}

// Удаляет из БД документы контента, которые раньше создавались сидом.
// Пользовательские задания/варианты/статьи (без seedKey / official:false) не трогаем.
async function pruneSeedContent() {
  const slugs = catalogTheory.map((t) => t.slug);
  const [tasks, passages, variants, theory] = await Promise.all([
    Task.deleteMany({ seedKey: { $exists: true, $ne: null } }),
    Passage.deleteMany({ seedKey: { $exists: true, $ne: null } }),
    Variant.deleteMany({ seedKey: { $exists: true, $ne: null } }),
    Theory.deleteMany({ slug: { $in: slugs }, official: true }),
    Project.deleteMany({ seedKey: { $exists: true, $ne: null, $nin: projects.map((p) => p.seedKey) } }),
  ]);
  const total = tasks.deletedCount + passages.deletedCount + variants.deletedCount + theory.deletedCount;
  if (total) console.log(`[seed] контент теперь в репозитории, удалено из БД: заданий ${tasks.deletedCount}, текстов ${passages.deletedCount}, вариантов ${variants.deletedCount}, статей ${theory.deletedCount}`);
  return total;
}

async function seedDemo() {
  if (await User.exists({ email: 'teacher@demo.ru' })) return;
  const hash = await bcrypt.hash('demo1234', 10);
  const teacher = await User.create({ email: 'teacher@demo.ru', name: 'Анна Сергеевна Петрова', role: 'teacher', passwordHash: hash });
  const student = await User.create({ email: 'student@demo.ru', name: 'Иван Смирнов', role: 'student', passwordHash: hash });
  const s2 = await User.create({ email: 'student2@demo.ru', name: 'Мария Ковалёва', role: 'student', passwordHash: hash });
  await User.create({ email: 'admin@demo.ru', name: 'Администратор', role: 'admin', passwordHash: hash });
  const k = await Klass.create({ name: '11 «А» · русский язык', teacher: teacher._id, code: 'DEMO11', students: [student._id, s2._id] });
  // варианты из каталога — их _id детерминированы из seedKey
  const v = variantBySeedKey('v-ruege-n18-1') || catalogVariants[0];
  const v2 = variantBySeedKey('v-ruege-p-c1c6d14a68') || catalogVariants[1];
  if (v && v2) {
    await Assignment.create({ class: k._id, variant: v._id, teacher: teacher._id, title: `Демо: ${v.title}`, deadline: new Date(Date.now() + 5 * 86400000), settings: { showTable: 'full' } });
    await Assignment.create({ class: k._id, variant: v2._id, teacher: teacher._id, title: `Демо: ${v2.title}`, settings: { showTable: 'scores' } });
  }
  console.log('[seed] демо: teacher@demo.ru / student@demo.ru / admin@demo.ru, пароль demo1234');
}
