import { event, homeVariation } from '../telemetry.js';
import { h, icon, api, store, subject, subjectKey, navigate } from '../core.js';

const steps = [
  ['Оцените уровень', 'Короткая диагностика подскажет, какие темы повторить первыми.'],
  ['Соберите план', 'Выберите цель и время на подготовку — план учтёт ошибки и результаты занятий.'],
  ['Решайте и разбирайте', 'После каждого ответа — объяснение и правило; ошибки уходят в повторение через 1, 3, 7, 14 и 30 дней.'],
];
const marquee = ['Тренажёр', 'Банк заданий', 'Пробные варианты', 'Конспекты', 'Тренинг теории', 'Работа над ошибками', 'Сочинение', 'Статистика', 'Классы'];

function sample() {
  const result = h('div.sample-result', { role: 'status' }, 'Один вариант ответа');
  const buttons = ['звонИт', 'звОнит'].map((word, i) => h('button.sample-option', {
    type: 'button', 'aria-pressed': 'false',
    onclick: () => {
      buttons.forEach((b, j) => { b.classList.toggle('sample-right', j === 0); b.classList.toggle('sample-wrong', i === 1 && j === i); b.setAttribute('aria-pressed', String(i === j)); });
      result.textContent = i === 0 ? 'Верно. ЗвонИт, звонИшь, звонЯт.' : 'Ударение падает на И — звонИт.';
    },
  }, h('kbd', String(i + 1)), word));
  return h('div.notebook',
    h('div.notebook-meta', icon('edit', 17), 'Быстрое упражнение', h('span', '№ 04')),
    h('div.notebook-question', 'Куда падает ударение?'),
    h('div.notebook-word', 'звон', h('span', 'и'), 'т'),
    h('div.sample-options', buttons), result);
}

export async function page() {
  const s = subject();
  const [{ rows }, { items }, variation] = await Promise.all([
    api('/tasks/counts'),
    api('/attempts/mine?limit=8', { silent: true }).catch(() => ({ items: [] })),
    homeVariation(),
  ]);
  const total = rows.reduce((acc, r) => acc + r.count, 0);
  const recent = items.find((a) => a.status === 'active');
  const experiment = Boolean(variation && !recent);
  event('home.view', experiment);

  const subjects = store.meta?.subjects || [];
  const subjectPick = subjects.length > 1 ? h('select.input.hero-subject', {
    'aria-label': 'Предмет ЕГЭ',
    onchange: (e) => {
      try { localStorage.setItem(subjectKey, e.target.value); } catch { /* local storage unavailable */ }
      navigate('/', { replace: true });
    },
  }, subjects.map((item) => h('option', { value: item.slug, selected: item.slug === s.slug }, item.title))) : null;

  const card = (cls, kicker, title, text, foot, extra) => h('article.bento-card.cx-card.' + cls,
    h('i.cx-ring', h('b')),
    h('span.bento-kicker.cx-eb', kicker),
    h('h3.bento-title', title),
    h('p.bento-text', text),
    extra || null,
    h('div.bento-foot', foot));

  const root = h('div',
    h('section.hero-full',
      subjectPick,
      h('span.hero-kicker', 'ЕГЭ · 2026 · ' + (s?.title || 'предмет')),
      h('h1.hero-title.metal-text', 'Подготовка без хаоса.'),
      h('p.hero-subtitle', 'Персональный план, тренажёр, разборы и прогресс — в одном месте. Начните без регистрации: прогресс сохранится в браузере.'),
      h('div.hero-actions',
        h('a.btn.btn-primary.btn-lg', { href: recent ? '/solve/' + recent._id : '/trainer', onclick: () => event('home.cta', experiment) },
          icon('play', 18), recent ? 'Продолжить решение' : variation === 'b' ? 'Выбрать задания' : 'Начать тренировку'),
        h('a.btn.btn-ghost.btn-lg', { href: '/diagnostic' }, 'Пройти диагностику')),
      h('p.hero-meta', 'Бесплатно · Один аккаунт на все устройства · ' + total.toLocaleString('ru-RU') + ' заданий в банке')),

    h('section.window-wrap', h('div.window.cx-card',
      h('i.cx-ring', h('b')),
      h('div.window-bar',
        h('div.window-dots', h('i'), h('i'), h('i')),
        h('span.window-title', 'ruEGE — быстрое упражнение · № 04'),
        h('span.window-chip', 'demo')),
      h('div.window-body', sample()))),

    h('section.bento',
      card('c4', '01 · Тренажёр', 'Подборки от 5 до 30 заданий',
        'Выберите номер, сложность и формат. Проверка сразу, с разбором каждого пропуска и ссылкой на правило.',
        [h('a.btn.btn-primary', { href: '/trainer' }, icon('target', 16), 'Открыть тренажёр'),
         h('a.btn.btn-ghost', { href: '/train' }, 'Тренировка по номерам')]),
      card('c2', '02 · Банк', total.toLocaleString('ru-RU') + ' заданий в банке',
        'Фильтры по теме, сложности, формату ответа и вашему прогрессу. Пресеты подборок сохраняются.',
        [h('a.btn.btn-ghost', { href: '/bank' }, 'Открыть банк')],
        h('div.bento-nums', (s?.tasks || []).map((t) => h('a.bento-num', { href: '/train/' + t.n, title: t.title }, String(t.n).padStart(2, '0'))))),
      card('c2', '03 · Варианты', 'Пробники как на экзамене',
        'Полный формат ЕГЭ: таймер 3 ч 30 мин, ответы после завершения, таблица результатов.',
        [h('a.btn.btn-ghost', { href: '/variants' }, 'Выбрать вариант')]),
      card('c2', '04 · Ошибки', 'Повторение по дням',
        'Каждая ошибка возвращается через 1, 3, 7, 14 и 30 дней — пока правило не закрепится.',
        [h('a.btn.btn-ghost', { href: '/mistakes' }, 'Мои ошибки')]),
      card('c2', '05 · Сочинение', 'Конструктор задания 27',
        'План по критериям, черновик со счётчиком слов, версии текста и чек-лист самопроверки.',
        [h('a.btn.btn-ghost', { href: '/essay' }, 'Открыть конструктор')]),
      card('c2', '06 · Статистика', 'Прогноз баллов',
        'Точность по темам, календарь активности и пороги «аттестат / вуз» на одной шкале.',
        [h('a.btn.btn-ghost', { href: '/me' }, 'Личный кабинет')]),
      card('c2', '07 · Теория', 'Правила без зубрёжки',
        'Короткие конспекты, тесты по правилам и практика применения на каждом номере.',
        [h('a.btn.btn-ghost', { href: '/theory' }, 'Конспекты'),
         h('a.btn.btn-ghost', { href: '/drill' }, 'Тренинг правил')]),
      card('c6', '', 'Учителям: классы, работы и таблицы результатов',
        'Соберите вариант из банка, выдайте классу по коду и смотрите, кто открыл подсказку.',
        [h('a.btn.btn-ghost', { href: '/teacher' }, 'Кабинет учителя'),
         h('a.btn.btn-ghost', { href: '/classes' }, 'Классы')])),

    h('div.mq', h('div.mq-track', [...marquee, ...marquee].map((label) => h('span', label)))),

    h('section.split',
      h('div',
        h('span.hero-kicker', 'Как это работает'),
        h('h2.split-title', 'Из ошибки — в уверенное правило.')),
      h('div',
        h('p.split-text', 'Разбор связывает ответ с правилом, а интервальное повторение проверяет, что правило закрепилось. Пробные варианты показывают, как распределять время между заданиями.'),
        h('ol.split-steps', steps.map(([label, text]) => h('li', h('div', h('b', label), h('p.muted', text))))))),

    h('section.cta-band',
      h('h2.hero-title.metal-text', 'Начните с одной темы.'),
      h('div.hero-actions',
        h('a.btn.btn-primary.btn-lg', { href: '/trainer' }, icon('play', 18), 'Открыть тренажёр'),
        h('a.btn.btn-ghost.btn-lg', { href: '/onboarding' }, 'Настроить подготовку')),
      h('p.hero-meta', 'Бесплатно · Без регистрации · ЕГЭ 2026')));

  // drag-to-scale на bento-панелях: тянем за уголок, масштаб 0.85–1.25, dblclick — сброс
  const scaleKey = 'ruege:home-scales';
  let scales = {};
  try { scales = JSON.parse(localStorage.getItem(scaleKey) || '{}') || {}; } catch { /* storage */ }
  root.querySelectorAll('.bento-card').forEach((panel, index) => {
    const key = 'b' + index;
    const saved = Number(scales[key]);
    if (saved >= 0.85 && saved <= 1.25) { panel.style.transform = 'scale(' + saved + ')'; panel.classList.add('is-scaled'); }
    const grip = h('button.bento-grip', { type: 'button', 'aria-label': 'Масштабировать панель',
      title: 'Потяните вверх/вниз для масштаба · двойной клик — сброс' }, icon('grip', 13));
    panel.append(grip);
    let drag = null;
    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      drag = { y: e.clientY, s: Number(scales[key]) || 1 };
      grip.setPointerCapture(e.pointerId);
    });
    grip.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const s = Math.min(1.25, Math.max(0.85, drag.s + (drag.y - e.clientY) * 0.005));
      scales[key] = +s.toFixed(3);
      panel.style.transform = 'scale(' + s + ')';
      panel.classList.add('is-scaled');
    });
    const end = () => {
      if (!drag) return;
      drag = null;
      try { localStorage.setItem(scaleKey, JSON.stringify(scales)); } catch { /* storage */ }
    };
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
    grip.addEventListener('dblclick', () => {
      delete scales[key];
      panel.style.transform = '';
      panel.classList.remove('is-scaled');
      try { localStorage.setItem(scaleKey, JSON.stringify(scales)); } catch { /* storage */ }
    });
  });
  return root;
}
