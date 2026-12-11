import { test } from 'node:test';
import assert from 'node:assert/strict';

import { stressDrillPool, ruleDrillPool, practicePool } from '../server/lib/drillbank.js';
import { explainTask } from '../server/lib/task-explain.js';
import { catalogTasks } from '../server/lib/catalog.js';

const norm = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').trim();

function checkQuestion(q, label) {
  assert.ok(q.context !== undefined, `${label}: нет context`);
  assert.ok(q.q && q.q.trim(), `${label}: пустой вопрос`);
  assert.ok(q.correct, `${label}: нет правильного ответа`);
  assert.ok(Array.isArray(q.options) && q.options.length >= 2, `${label}: мало вариантов`);
  assert.ok(q.options.includes(q.correct), `${label}: правильный ответ не среди вариантов`);
  // Варианты ударений различаются только регистром — сравниваем строки точно.
  assert.equal(new Set(q.options).size, q.options.length, `${label}: дубли в вариантах`);
  assert.ok(q.explain && q.explain.trim(), `${label}: нет объяснения`);
  if (q.notes) assert.equal(q.notes.length, q.options.length, `${label}: notes != options`);
}

test('drill n=4: пул ударений из словаря большой и корректный', () => {
  const pool = stressDrillPool();
  assert.ok(pool.length > 300, `ожидался большой пул, получено ${pool.length}`);
  const seen = new Set();
  for (const q of pool) {
    checkQuestion(q, 'stress');
    assert.equal(q.q, 'Выберите правильное ударение.');
    const k = q.context + '|' + q.correct;
    assert.ok(!seen.has(k), `дубль ударения: ${k}`);
    seen.add(k);
    // Все варианты — то же слово с одной заглавной гласной
    for (const o of q.options) {
      assert.match(o, /[А-ЯЁ]/, `вариант без ударной гласной: ${o}`);
      assert.equal(o.replace(/[^А-Яа-яЁё]/g, '').toLowerCase().replace(/ё/g, 'е'), q.context);
    }
  }
});

test('drill: вопросы по правилам для нескольких номеров', () => {
  for (const n of [1, 4, 8, 13, 15, 21, 25]) {
    const pool = ruleDrillPool(n);
    assert.ok(pool.length > 0, `n=${n}: пустой пул правил`);
    const qs = new Set();
    for (const q of pool) {
      checkQuestion(q, `rule n=${n}`);
      assert.ok(!qs.has(q.q), `n=${n}: повтор формулировки «${q.q.slice(0, 60)}»`);
      qs.add(q.q);
    }
  }
});

test('practice: нарешка из каталога — варианты, заметки, разбор', () => {
  // Построчный разбор (details) возможен там, где ответ — набор номеров строк/пропусков
  // или соответствие по позициям. Для словесных ответов разбора по строкам нет.
  const withRowDetails = new Set([4, 8, 12, 15, 16, 19, 22]);
  for (const n of [4, 5, 8, 12, 15, 16, 19, 22, 25]) {
    const pool = practicePool(n);
    assert.ok(pool.length > 0, `n=${n}: пустая нарешка`);
    let withDetails = 0;
    for (const q of pool) {
      checkQuestion(q, `practice n=${n}`);
      assert.ok(q.context.trim().length > 10, `n=${n}: пустой/короткий контекст`);
      if (q.details) {
        withDetails++;
        assert.ok(q.details.length >= 2, `n=${n}: details слишком короткие`);
        for (const d of q.details) {
          assert.ok(d.label && d.text !== undefined && typeof d.ok === 'boolean');
        }
        // Для числовых ответов-флагов: ok-флаги соответствуют цифрам ответа
        if (/^\d+$/.test(q.correct) && !q.details.every((d) => d.ok)) {
          const digits = new Set(q.correct.split(''));
          const flagged = new Set(q.details.filter((d) => d.ok).map((d) => d.label.replace(/\D/g, '')));
          for (const d of digits) assert.ok(flagged.has(d), `n=${n}: разбор не совпадает с ответом ${q.correct}`);
        }
      }
    }
    if (withRowDetails.has(n)) assert.ok(withDetails > 0, `n=${n}: ни одного вопроса с построчным разбором`);
  }
});

test('practice n=5: дистракторы-слова не встречаются в контексте задания', () => {
  const pool = practicePool(5);
  const q = pool.find((x) => x.details == null) || pool[0];
  const wrong = q.options.filter((o) => o !== q.correct);
  for (const w of wrong) {
    const re = new RegExp(`(?<![а-яё])${w.toLowerCase().replace(/ё/g, 'е')}(?![а-яё])`, 'i');
    assert.ok(!re.test(q.context.toLowerCase().replace(/ё/g, 'е')), `дистрактор «${w}» есть в контексте`);
  }
});

test('explainTask: авторское explanation приоритетно, иначе генерируется', () => {
  const withExp = catalogTasks.find((t) => t.explanation && t.explanation.trim());
  assert.equal(explainTask(withExp), withExp.explanation);
  const noExp = catalogTasks.find((t) => t.answerStatus === 'ok' && !t.explanation && t.answerType !== 'essay');
  assert.ok(noExp, 'нет задания без explanation для проверки');
  const gen = explainTask(noExp);
  assert.ok(gen.includes('Ответ'), 'сгенерированный разбор без ответа');
  const essay = catalogTasks.find((t) => t.answerType === 'essay');
  assert.ok(explainTask(essay).length > 0);
});

test('пулы стабильны между вызовами (кэш)', () => {
  assert.equal(stressDrillPool(), stressDrillPool());
  assert.equal(practicePool(15), practicePool(15));
  assert.equal(ruleDrillPool(8), ruleDrillPool(8));
});
