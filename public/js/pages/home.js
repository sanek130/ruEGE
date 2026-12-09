import { event, homeVariation } from '../telemetry.js';
import { h, icon, api, store, subject, subjectKey, navigate } from '../core.js';
import { topicCatalog } from '../topic-catalog.js';

const links = [
  ['/theory', 'book', 'Конспекты', 'Правила и примеры по каждому номеру'],
  ['/drill', 'bulb', 'Тренинг теории', 'Выберите верное правило'],
  ['/practice', 'edit', 'Нарешка теории', 'Короткие упражнения на применение'],
  ['/me', 'chart', 'Личный кабинет', 'План, точность по темам и история'],
  ['/essay', 'edit', 'Конструктор сочинения', 'План, черновик и самопроверка'],
  ['/diagnostic', 'target', 'Диагностика', 'Узнайте, с каких тем начать'],
  ['/exam-prep', 'file', 'Перед экзаменом', 'Памятки и чек-листы'],
];

const steps = [
  ['/diagnostic', 'Оцените свой уровень', 'Короткая диагностика подскажет, какие темы повторить первыми.'],
  ['/study-plan', 'Соберите план', 'Выберите цель и время на подготовку. План учтёт ошибки и результаты занятий.'],
  ['/trainer', 'Решайте и разбирайте', 'Получайте объяснения после ответа и возвращайтесь к темам, где ошибались.'],
];

const faq = [
  ['Нужен ли аккаунт?', 'Тренажёр, конспекты и диагностика доступны сразу. В аккаунте можно видеть статистику и переносить гостевые попытки.'],
  ['Сколько стоит подготовка?', 'Тренировки, конспекты и пробные варианты доступны бесплатно.'],
  ['Как проверяется сочинение?', 'Конструктор помогает составить план, проверить объём и пройти чек-лист. В варианте можно выставить оценку по критериям.'],
  ['Можно ли продолжить позже?', 'Ответы сохраняются автоматически. Незавершённую работу можно открыть с главной или из истории тренировок.'],
];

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
    h('div.notebook-word', 'звон', h('span', 'и'), 'т'), h('div.sample-options', buttons), result);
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
  // Выбор предмета ЕГЭ — сейчас доступен русский, остальные появятся позже
  const subjects = store.meta?.subjects || [];
  const subjectPick = h('label.field.subject-pick', h('span.label', 'Предмет ЕГЭ'),
    h('select.input', { onchange: (e) => {
      try { localStorage.setItem(subjectKey, e.target.value); } catch { /* */ }
      navigate('/', { replace: true });
    } }, subjects.map((item) => h('option', { value: item.slug, selected: item.slug === s.slug }, item.title))));
  return h('div.workspace-home',
    h('section.workspace-hero',
      h('div.workspace-intro', subjectPick, h('span.workspace-label', icon('book', 15), 'Подготовка к ЕГЭ'),
        h('h1', 'Готовься к ЕГЭ по ' + (s?.title || 'предмету').toLowerCase() + ' без хаоса'),
        h('p', 'Персональный план, тренировки, разборы и прогресс.'),
        h('div.row', h('a.btn.btn-primary', { href: recent ? '/solve/' + recent._id : '/trainer', onclick: () => event('home.cta', experiment) }, icon('play', 16), recent ? 'Продолжить решение' : variation === 'b' ? 'Выбрать задания' : variation === 'a' ? 'Начать тренировку' : 'Начать бесплатно'),
          h('a.btn.btn-ghost', { href: '/diagnostic' }, 'Пройти диагностику')),
        h('dl.workspace-counts', [['Тем', s.tasks.length], ['Заданий', total.toLocaleString('ru-RU')], ['Время', '3 ч 30 мин']].map(([label, value]) => h('div', h('dt', label), h('dd', value))))),
      sample()),
    h('section.home-guide.stack',
      h('h2', 'Как устроена подготовка'),
      h('ol.home-step-list', steps.map(([href, label, description]) => h('li.card.stack',
        h('h3', h('a', { href }, label)), h('p.muted', description))))),
    h('div.row-between.home-subject-bar',
      h('strong', 'Предметы ЕГЭ'), h('a.link-btn', { href: '/subjects' }, 'Все предметы', icon('chevronR', 15))),
    h('div.workspace-columns',
      h('section', h('div.workspace-section-head', h('h2', 'Тренировка по номерам'), h('p', 'Выберите тему, с которой хотите начать.')), topicCatalog(rows)),
      h('aside.workspace-aside', h('h2', 'Режимы подготовки'),
        h('nav.workspace-modes', { 'aria-label': 'Режимы подготовки' }, links.map(([href, sym, label, desc]) => h('a', { href },
          h('span.workspace-mode-icon', icon(sym, 19)), h('span', h('strong', label), h('small', desc)), icon('chevronR', 15)))),
        h('div.workspace-teacher', h('strong', 'Учителям'), h('p', 'Соберите вариант из банка и выдайте его классу.'),
          h('a.link-btn', { href: '/teacher' }, 'Кабинет учителя', icon('chevronR', 15))))),
    h('section.home-guide.stack',
      h('h2', 'Почему полезно разбирать ошибки'),
      h('p', 'Разбор связывает ответ с правилом, а повторение через несколько дней помогает проверить, что правило закрепилось. Пробные варианты показывают, как распределять время между заданиями.'),
      h('div.row', h('a.link-btn', { href: '/mistakes' }, 'Работа над ошибками'), h('a.link-btn', { href: '/variants' }, 'Пробные варианты'))),
    h('section.home-guide.stack', h('h2', 'Частые вопросы'), faq.map(([question, answer]) => h('details.card',
      h('summary', question), h('p.mt', answer)))),
    h('section.card.home-next.stack',
      h('h2', 'Начните с одной темы'),
      h('div.row', h('a.btn.btn-primary', { href: '/trainer' }, 'Открыть тренажёр'),
        h('a.btn.btn-ghost', { href: '/onboarding' }, 'Настроить подготовку'))));
}
