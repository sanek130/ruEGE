// Шаги интерактивного гайда. target — CSS-селектор элемента для spotlight;
// если элемент не найден (скрыт, нет прав), шаг пропускается.
export const GUIDE_STEPS = [
  { id: 'welcome', title: 'Добро пожаловать!', text: 'Привет! Я Руби — твой помощник. Сейчас коротко покажу, что здесь есть. В любой момент можно пропустить гайд.', target: null },
  { id: 'diagnostic', title: 'Диагностика', text: 'Начни с диагностики — она подберёт темы под твой уровень. Всего несколько минут.', target: 'a[href="/diagnostic"], a[href="/onboarding"]' },
  { id: 'trainer', title: 'Тренажёр и банк', text: 'В банке заданий — все 27 номеров ЕГЭ. Тренажёр даёт задания по одной теме.', target: 'a[href="/bank"], a[href="/trainer"]' },
  { id: 'variants', title: 'Варианты и пробники', text: 'Собирай пробные варианты целиком — как на настоящем экзамене.', target: 'a[href="/exam-prep"], a[href="/variants"]' },
  { id: 'theory', title: 'Конспекты и нарешка', text: 'Конспекты, тренинг теории и нарешка — чтобы понимать правила, а не зубрить.', target: 'a[href="/theory"], a[href="/drill"], a[href="/practice"]' },
  { id: 'mistakes', title: 'Работа над ошибками', text: 'Каждая ошибка попадает в отдельный список с повторением через 1, 3, 7, 14 и 30 дней.', target: 'a[href="/mistakes"]' },
  { id: 'stats', title: 'Статистика и прогноз', text: 'Здесь видно точность по темам, активность и прогноз баллов.', target: 'a[href="/me"], a[href="/stats"]' },
  { id: 'essay', title: 'Сочинение', text: 'Отдельный конструктор для задания 27 — сочинения.', target: 'a[href="/essay"]' },
  { id: 'account', title: 'Кабинет и классы', text: 'В профиле — настройки, история и экспорт данных. Учителям доступен кабинет класса.', target: 'a[href="/me"], a[href="/teacher"]' },
  { id: 'access', title: 'Доступность', text: 'Горячие клавиши: Ctrl+K — поиск, Ctrl+Shift+F — режим фокуса. Здесь же — размер текста и контраст.', target: 'button[aria-label*="бход"], .ege-side-footer, footer' },
  { id: 'done', title: 'Всё готово!', text: 'Можно начинать! Первый шаг — диагностика. Если что — гайд всегда можно пройти заново в меню.', target: null },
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
