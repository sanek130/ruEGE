// Новости и другие проекты (сидятся в БД).
// Контент заданий/вариантов — в ruege-data.js, теория — в theory.js и fipi-theory.js (каталог в памяти).

export const news = [
  { seedKey: 'n-1', title: 'ruEGE открыт', tag: 'Новости', pinned: true, body: 'Запустили платформу подготовки к ЕГЭ по русскому языку. Здесь можно решать пробные варианты, тренироваться по каждому номеру, читать теорию и разбирать ошибки. Учителя могут создавать свои задания, варианты и теорию и смотреть статистику класса.' },
  { seedKey: 'n-2', title: 'Решайте прямо на странице', tag: 'Функции', body: 'Ставьте буквы в пропуски, отмечайте спряжение и часть речи над словом, подчёркивайте члены предложения, соединяйте линиями соответствия в заданиях 8 и 22. Все пометки сохраняются, их можно отменить и вернуть.' },
  { seedKey: 'n-3', title: 'Для учителей: классы и таблицы результатов', tag: 'Учителям', body: 'Создайте класс, отправьте ученикам код и выдайте вариант. В таблице результатов видно баллы по каждому заданию, время, открытые подсказки и правила.' },
];

export const projects = [
  { seedKey: 'pr-1', title: 'Bot Helper Project', description: 'Бот-помощник для повседневных задач.', url: 'https://github.com/sanek130/Bot-Helper-Project', tag: 'Бот', order: 1 },
  { seedKey: 'pr-2', title: 'Heuristica', description: 'Проект об эвристиках и решении задач.', url: 'https://github.com/sanek130/Heuristica', tag: 'Веб', order: 2 },
  { seedKey: 'pr-3', title: 'Learn English Words', description: 'Тренажёр для запоминания английских слов.', url: 'https://github.com/sanek130/learn_english_words', tag: 'Обучение', order: 3 },
  { seedKey: 'pr-4', title: 'Cursor Effects', description: 'Набор эффектов для курсора на сайте.', url: 'https://github.com/sanek130/cursor-effects', tag: 'Фронтенд', order: 4 },
];
