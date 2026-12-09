export const GUIDE_STEPS = [
  { id: 'start', title: 'С чего начать', text: 'Сверху — выбор предмета. Начните с тренажёра, короткой тренировки на 5 минут или полного пробника.', target: 'a[href="/trainer"], a[href="/train"], .home-actions' },
  { id: 'endless', title: 'Бесконечное решение', text: 'Ряд карточек по типам заданий: решайте подряд, пока не надоест. Ряд листается перетаскиванием вбок.', target: '.endless-row, .endless-card' },
  { id: 'bank', title: 'Банк заданий ФИПИ', text: 'Все задания экзамена с фильтрами по теме, сложности, формату ответа и вашему прогрессу.', target: 'a[href="/bank"]' },
  { id: 'variants', title: 'Пробные варианты', text: 'Полный формат ЕГЭ: таймер, ответы после завершения и таблица результатов.', target: 'a[href="/variants"]' },
  { id: 'homework', title: 'Домашнее задание', text: 'Работы, которые выдал учитель, появляются на главной — выполните и отправьте на проверку.', target: null },
  { id: 'mistakes', title: 'Работа над ошибками', text: 'Каждая ошибка возвращается через 1, 3, 7, 14 и 30 дней — пока правило не закрепится.', target: 'a[href="/mistakes"]' },
  { id: 'theory', title: 'Теория и конспекты', text: 'Короткие конспекты правил и тренинг теории — чтобы понимать, а не зубрить.', target: 'a[href="/theory"], a[href="/drill"]' },
  { id: 'stats', title: 'Статистика и прогноз', text: 'В личном кабинете — точность по темам, календарь активности и прогноз баллов.', target: 'a[href="/me"]' },
  { id: 'access', title: 'Доступность', text: 'Ctrl+K — поиск, Ctrl+Shift+F — режим фокуса. Здесь же — размер текста и контраст.', target: 'button[aria-label*="бход"], .ege-side-footer, footer' },
  { id: 'done', title: 'Всё готово!', text: 'Можно начинать! Гайд всегда можно пройти заново в меню.', target: null },
];

export const guideKey = (uid) => 'ruege:guide:' + (uid || 'guest');
export const guideStepKey = (uid) => guideKey(uid) + ':step';

export function guideState(uid) {
  try {
    const raw = localStorage.getItem(guideKey(uid));
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
export function saveGuideState(uid, state) {
  try { localStorage.setItem(guideKey(uid), JSON.stringify(state)); } catch { /* приватный режим */ }
}
export function clearGuideState(uid) {
  try { localStorage.removeItem(guideKey(uid)); localStorage.removeItem(guideStepKey(uid)); } catch { /* */ }
}
