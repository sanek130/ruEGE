import { h, navigate, pageHead, store, subject, taskMeta } from '../core.js';
import { readLocal as readBookmarkLocal, writeLocal as writeBookmarkLocal } from '../bookmarks.js';
import { event } from '../telemetry.js';
import { saveLearningPrefs } from '../learning-prefs-sync.js';
import { guideKey, guideStepKey, readLocal } from '../learning-prefs.js';

export const onboardingKey = () => 'ruege:onboarding:' + (store.user?._id || 'guest');

export function page() {
  const prior = readLocal(onboardingKey(), {});
  const progress = h('progress', { max: 4, value: 1, 'aria-label': 'Шаг подготовки' });
  const position = h('p.small.muted', { role: 'status' });
  const stage = h('div.stack');
  const box = h('form.card.stack');
  const field = (label, input) => h('label.field', h('span.label', label), input);
  const grade = h('select.input', null, [['', 'Пропустить'], ['10', '10 класс'], ['11', '11 класс'], ['graduate', 'Уже окончил школу']].map(([value, name]) =>
    h('option', { value, selected: value === (prior.grade || '') }, name)));
  const target = h('input.input', { type: 'number', min: 1, max: 100, value: prior.target || '', placeholder: 'Например, 80' });
  const date = h('input.input', { type: 'date', value: prior.date || '' });
  const weekly = h('input.input', { type: 'number', min: 15, max: 600, value: prior.weekly || '', placeholder: 'Например, 90' });
  const weak = h('select.input', null, h('option', { value: '' }, 'Пока не знаю'), subject().tasks.filter((topic) => topic.n !== 27)
    .map((topic) => h('option', { value: topic.n, selected: topic.n === prior.weak }, `№${topic.n}. ${topic.title}`)));
  const next = h('button.btn.btn-primary', { type: 'submit' }, 'Далее');
  const back = h('button.btn.btn-ghost', { type: 'button', onclick: () => { step--; draw(); } }, 'Назад');
  const skip = h('button.btn.btn-ghost', { type: 'button', onclick: () => { step++; draw(); } }, 'Пропустить');
  let step = 0;
  function draw() {
    progress.value = step + 1;
    position.textContent = `Шаг ${step + 1} из 4`;
    back.disabled = step === 0;
    skip.hidden = step === 3;
    next.textContent = step === 3 ? 'Сохранить и открыть план' : 'Далее';
    const screens = [
      () => [h('h2', 'С чего начать'), h('p', 'Ответьте на несколько вопросов или пропустите их.'), field('В каком вы классе?', grade)],
      () => [h('h2', 'Какой результат вы хотите?'), field('Цель в тестовых баллах', target), field('Дата экзамена, если известна', date)],
      () => [h('h2', 'Как вам удобнее заниматься?'), field('Минут в неделю', weekly), field('Тема, с которой хотите начать', weak)],
      () => [h('h2', 'Первый шаг'), h('p', weak.value ? 'Начните с темы «' + taskMeta(Number(weak.value)).title + '».' :
        'Пройдите короткую диагностику, чтобы выбрать первые темы.'),
        h('p', `План: ${weekly.value || 90} мин. в неделю · цель ${target.value || 80} баллов.`)],
    ];
    stage.replaceChildren(...screens[step]());
    if (step) {
      const heading = stage.querySelector('h2');
      heading.tabIndex = -1;
      heading.focus();
    }
  }
  box.addEventListener('submit', (e) => {
    e.preventDefault();
    if (step < 3) { step++; draw(); return; }
    const identity = store.user?._id || 'guest';
    const preferences = { grade: grade.value, target: Number(target.value) || 80, date: date.value,
      weekly: Number(weekly.value) || 90, weak: Number(weak.value) || null };
    writeBookmarkLocal(onboardingKey(), preferences);
    writeBookmarkLocal('ruege:study-plan:' + identity, { time: preferences.weekly, goal: preferences.target, term: 4 });
    if (store.user && date.value) {
      const key = 'ruege:preparation:' + identity;
      writeBookmarkLocal(key, { ...readBookmarkLocal(key, {}), exam: date.value });
    }
    const guide = readLocal(guideKey(identity), null);
    const guideStep = Number(readLocal(guideStepKey(identity), 0)) || 0;
    saveLearningPrefs({
      onboarding: preferences,
      plan: { time: preferences.weekly, goal: preferences.target, term: 4 },
      guide: guide ? { ...guide, step: guideStep } : null,
    });
    event('onboarding.finish');
    navigate('/study-plan');
  });
  box.append(progress, position, stage, h('div.row', back, skip, next));
  draw();
  return h('div.study-flow.stack', pageHead('Подготовка к ЕГЭ по шагам'), box);
}
