import { h, icon, api, store, subject, fmtDate, isTeacher, splitLetters } from '../core.js';
import { createTaskView } from '../engine/task.js';

const demoTask = {
  _id: 'demo', n: 12, subject: 'russian', answerType: 'digits', instruction: '', revealed: false, rules: ['glag-spryazh', 'glag-iskl'],
  body: '1) се{е|и}шь, (он) верт{е|и}т\n2) (вы) пряч{е|и}те, (он) колебл{е|и}т',
};

export async function page() {
  const [news, att] = await Promise.all([
    api('/news?limit=3', { silent: true }).catch(() => ({ items: [] })),
    api('/attempts/mine?limit=4', { silent: true }).catch(() => ({ items: [] })),
  ]);
  const s = subject();
  const site = store.meta.site || {};
  const demo = createTaskView({ task: { ...demoTask }, state: null });
  const continueList = att.items.filter((a) => a.status === 'active').slice(0, 3);

  const features = [
    ['edit', 'Решайте прямо в задании', 'Вставляйте буквы в пропуски, подписывайте спряжение и лицо над словом, ставьте запятые — без черновика.'],
    ['brush', 'Разметка как в тетради', 'Подлежащее, сказуемое, обороты, вводные слова, границы частей сложного предложения.'],
    ['bulb', 'Объяснение к каждому пропуску', 'После проверки разбор собирается сам: правильная буква, правило и ссылка на теорию.'],
    ['users', 'Классы и таблицы', 'Учитель выдаёт варианты, видит баллы, ошибки, подсказки и стрики каждого ученика.'],
    ['repeat', 'Работа над ошибками', 'Ошибки собираются автоматически и уходят из списка после двух верных решений подряд.'],
    ['chart', 'Первичные и тестовые баллы', `Перевод по шкале ЕГЭ ${s.year}: максимум ${s.maxPrimary} первичных баллов.`],
  ];

  const mqHalf = 'Подготовка к ЕГЭ · 27 заданий · Теория · Пробные варианты · Тренажёр · Работа над ошибками · Классы и статистика · ';
  const root = h('div',
    h('section.hero',
      h('div',
        h('span.tag.tag-accent', `ЕГЭ ${s.year} · русский язык`),
        h('h1.mt', 'Готовьтесь к ЕГЭ, ', h('em', 'размечая задания'), ' прямо на странице'),
        h('svg.hero-line', { viewBox: '0 0 300 12', 'aria-hidden': 'true', html: '<path d="M2 8 C 60 2, 120 10, 180 6 S 280 3, 298 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" pathLength="100"/>' }),
        h('p', 'Пробные варианты, тренировки по каждому из 27 номеров, теория и разбор ошибок. Учителя собирают свои варианты и следят за прогрессом класса.'),
        h('div.row.mt-lg',
          h('a.btn.btn-primary.btn-lg.magnetic', { href: '/train' }, icon('target', 18), 'Начать тренировку'),
          h('a.btn.btn-ghost.btn-lg.magnetic', { href: '/variants' }, 'Пробные варианты')),
        !store.user ? h('p.small.muted.mt', 'Решать можно без регистрации. Аккаунт нужен, чтобы сохранять статистику и выполнять работы учителя.') : null,
      ),
      h('div.hero-demo',
        h('div.row-between', h('b', 'Попробуйте: задание 12'), h('span.muted.small', 'нажмите на «..» или на слово')),
        h('p.small.muted', 'Укажите варианты, в которых в обоих словах пропущена одна и та же буква.'),
        demo.el),
    ),

    h('div.mq', { 'aria-hidden': 'true' }, h('div.mq-track', h('span', mqHalf.repeat(4)), h('span', mqHalf.repeat(4)))),

    continueList.length ? h('section.section',
      h('h2.section-title', 'Продолжить'),
      h('div.grid.grid-3', continueList.map((a) => h('a.card.card-sm', { href: '/solve/' + a._id, style: { color: 'var(--text)' } },
        h('div.card-title', a.title), h('div.muted.small', `Ответов: ${a.items.filter((x) => x.checked).length} из ${a.items.length}`))))) : null,

    h('section.section',
      h('h2.section-title', 'Предметы'),
      h('div.grid.grid-3',
        h('a.subject-card.tilt', { href: '/train' }, h('div.subject-ico', 'Аа'), h('div', h('b', s.title), h('div.muted.small', `${s.exam} ${s.year} · 27 заданий · ${s.duration / 60} ч ${s.duration % 60} мин`))),
        store.meta.upcoming.map((u) => h('div.subject-card.soon.tilt', h('div.subject-ico', u.title[0]), h('div', h('b', u.title), h('div.muted.small', 'скоро')))),
      )),

    h('section.section',
      h('h2.section-title', 'Что умеет ruEGE'),
      h('div.grid.grid-3', features.map(([ic, t, d]) => h('div.feature', icon(ic, 22), h('h3', t), h('p', d))))),

    h('section.section.grid.grid-2',
      h('div.card',
        h('h2', 'Учителям'),
        h('p.muted', 'Создавайте задания в простой разметке, собирайте варианты и тренировки, пишите свою теорию. Ученики подключаются по коду класса.'),
        h('ul.muted.small', { style: { paddingLeft: '18px' } },
          h('li', 'таблица результатов по каждому заданию'), h('li', 'видно, кто открывал подсказки и правила'), h('li', 'открытые, по ссылке и закрытые варианты')),
        h('a.btn.btn-primary.mt', { href: isTeacher() ? '/teacher' : '/register?role=teacher' }, isTeacher() ? 'Кабинет учителя' : 'Зарегистрироваться как учитель')),
      h('div.card',
        h('div.row-between', h('h2', 'Новости'), h('a.small', { href: '/news' }, 'Все новости')),
        news.items.length ? h('div.stack', news.items.map((n) => h('a.news-card', { href: '/news/' + n._id }, h('div.row', h('span.tag', n.tag), h('span.muted.small', fmtDate(n.createdAt))), h('h3', n.title)))) : h('p.muted', 'Новостей пока нет.')),
    ),

    h('section.section.donate-band',
      h('div', h('h2', 'ruEGE бесплатный'), h('p.muted', { style: { margin: 0 } }, site.about || 'Проект развивается на донаты. Если платформа помогает — поддержите её.')),
      h('div.row', h('a.btn.btn-primary.magnetic', { href: '/donate' }, icon('heart', 16), 'Поддержать'), h('a.btn.btn-ghost.magnetic', { href: '/support' }, 'Написать нам'))),

    h('footer.footer',
      h('span', `ruEGE · ${new Date().getFullYear()} · подготовка к ЕГЭ`),
      h('span.row', h('a', { href: '/projects' }, 'Другие проекты'), h('a', { href: '/support' }, 'Поддержка'), h('a', { href: '/theory/kak-reshat' }, 'Как пользоваться'))),
  );
  root.querySelectorAll('h1, .section-title').forEach(splitLetters);
  requestAnimationFrame(() => requestAnimationFrame(() => root.querySelectorAll('.ts').forEach((el) => el.classList.add('in'))));
  return root;
}
