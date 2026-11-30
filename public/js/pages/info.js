import { h, icon, api, store, pageHead, empty, tag, mdEl, fmtDate, fmtDateTime, toast } from '../core.js';

export async function news() {
  const { items } = await api('/news');
  return h('div',
    pageHead('Новости', 'Обновления платформы, изменения в ЕГЭ и полезные материалы.'),
    items.length ? h('div.stack', items.map((n) => h('a.card.news-card', { href: '/news/' + n._id, style: { color: 'var(--text)' } },
      h('div.row', tag(n.tag || 'Новости', 'accent'), n.pinned ? tag('закреплено', 'warn') : null, h('span.muted.small', fmtDate(n.createdAt))),
      h('h3.mt', n.title),
      h('p.muted.small.mt', n.body.replace(/[#*_>`[\]()]/g, '').slice(0, 220) + (n.body.length > 220 ? '…' : ''))))) : empty('Новостей пока нет'));
}

export async function newsItem({ params }) {
  const { item } = await api('/news/' + params.id);
  return h('div', { style: { maxWidth: '760px' } },
    h('a.link-btn.mb', { href: '/news' }, icon('chevronL', 15), 'Все новости'),
    h('div.row.mb', tag(item.tag || 'Новости', 'accent'), h('span.muted.small', fmtDate(item.createdAt))),
    h('h1.page-title', item.title),
    h('div.card.mt', mdEl(item.body)));
}

function donateLinks() {
  const s = store.meta?.site || {};
  const list = (s.donate || []).filter((d) => d.url);
  return list.length ? h('div.grid.grid-2', list.map((d) => h('a.card.donate-card.tilt', { href: d.url, target: '_blank', rel: 'noopener', style: { color: 'var(--text)' } },
    h('div.row', icon('heart', 18), h('b', d.title)), d.note ? h('p.muted.small.mt', d.note) : null))) : h('p.muted', 'Ссылки для поддержки скоро появятся.');
}

const FAQ = [
  ['Нужно ли регистрироваться?', 'Нет — тренировки, варианты и теория доступны без регистрации, прогресс сохраняется в браузере. Чтобы вступить в класс учителя и видеть статистику на всех устройствах, нужен аккаунт. ФИО указывать не обязательно.'],
  ['Как учитель увидит мою работу?', 'Вступите в класс по коду или ссылке от учителя и решайте выданные работы. Учитель видит баллы, ошибки, открытые подсказки и правила.'],
  ['Как считаются баллы?', 'Первичные баллы начисляются по критериям ФИПИ: задания 8 и 22 — до 2 баллов, сочинение — до 25. Вторичные считаются по шкале перевода для полного варианта.'],
  ['Нашёл ошибку в задании', 'Нажмите «Сообщить об ошибке» под заданием — сообщение уйдёт автору задания и администраторам.'],
  ['Как стать учителем?', 'При регистрации выберите «Я учитель» или переключите режим в профиле. После этого откроется кабинет учителя.'],
];

export async function support() {
  const topic = h('select.input', ['Вопрос', 'Ошибка на сайте', 'Предложение', 'Сотрудничество', 'Другое'].map((t) => h('option', t)));
  const email = h('input.input', { type: 'email', placeholder: 'Почта для ответа', value: store.user?.email || '' });
  const msg = h('textarea.input', { rows: 5, placeholder: 'Опишите вопрос' });
  const mine = h('div');
  const loadMine = async () => {
    if (!store.user) return;
    const { items } = await api('/support/mine');
    mine.replaceChildren(...(items.length ? [h('h3.mb', 'Мои обращения'), h('div.stack', items.map((t) => h('div.card.card-sm',
      h('div.row-between', h('div.row', tag(t.topic || 'Вопрос'), tag({ open: 'ожидает', answered: 'есть ответ', closed: 'закрыто' }[t.status] || t.status, t.status === 'answered' ? 'ok' : 'warn')), h('span.muted.small', fmtDateTime(t.createdAt))),
      h('p.mt', t.message), t.reply ? h('div.callout.mt', h('b', 'Ответ: '), t.reply) : null)))] : []));
  };
  loadMine();
  const send = async (e) => {
    e.preventDefault();
    await api('/support', { method: 'POST', body: { topic: topic.value, email: email.value, message: msg.value } });
    msg.value = ''; toast('Обращение отправлено', 'ok'); loadMine();
  };
  const s = store.meta?.site || {};
  return h('div',
    pageHead('Поддержка', 'Ответим на вопросы о платформе, поможем учителям и примем предложения.'),
    h('div.grid.grid-2',
      h('form.card.stack', { onsubmit: send }, h('h3', 'Написать в поддержку'),
        h('label.field', h('span.label', 'Тема'), topic), store.user ? null : h('label.field', h('span.label', 'Почта'), email),
        h('label.field', h('span.label', 'Сообщение'), msg), h('button.btn.btn-primary', { type: 'submit' }, icon('send', 16), 'Отправить'),
        h('div.row.small.muted', s.telegram ? h('a', { href: s.telegram, target: '_blank', rel: 'noopener' }, 'Telegram') : null, s.email ? h('a', { href: 'mailto:' + s.email }, s.email) : null)),
      h('div.card', h('h3.mb', 'Частые вопросы'), ...FAQ.map(([q, a]) => h('details.collapse', h('summary', q, icon('chevronD', 18)), h('p.muted', a))))),
    h('div.mt', mine),
    h('div.card.mt', h('h3.mb', 'Поддержать проект'), h('p.muted.mb', 'ruEGE бесплатный. Пожертвования идут на хостинг, базу данных и новые задания.'), donateLinks()));
}

export async function donate() {
  const s = store.meta?.site || {};
  return h('div', { style: { maxWidth: '860px' } },
    pageHead('Поддержать проект', 'Платформа бесплатна для учеников и учителей. Если она помогает — поддержите развитие.'),
    s.about ? h('div.card.mb', mdEl(s.about)) : null,
    donateLinks(),
    h('div.card.mt', h('h3', 'На что идут деньги'), h('ul.prose.mt', h('li', 'Хостинг и база данных без ограничений бесплатного тарифа'), h('li', 'Новые задания, разборы и статьи теории'), h('li', 'Новые предметы: математика, обществознание и другие'))));
}

export async function projects() {
  const { items } = await api('/projects');
  return h('div',
    pageHead('Другие проекты', 'Полезные сервисы для подготовки к экзаменам.'),
    items.length ? h('div.grid.grid-3', items.map((p) => h('a.card', { href: p.url || '#', target: '_blank', rel: 'noopener', style: { color: 'var(--text)' } },
      p.tag ? tag(p.tag, 'accent') : null, h('h3.mt', p.title), h('p.muted.small.mt', p.description), h('span.small.mt', { style: { display: 'inline-flex', gap: '4px', alignItems: 'center', color: 'var(--accent)' } }, 'Открыть', icon('chevronR', 14))))) : empty('Скоро здесь появятся другие проекты'));
}
