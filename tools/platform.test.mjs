import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cohort, twoProportions } from '../shared/experiments.js';
import { robots, seoPage, sitemap } from '../server/lib/seo.js';

test('индексируемые страницы содержат свои метаданные и полезные ссылки', () => {
  const page = seoPage('/train/15');
  assert.equal(page.status, 200);
  assert.match(page.html, /<title>Задание 15 ЕГЭ по русскому/);
  assert.match(page.html, /rel="canonical" href="[^"]+\/train\/15"/);
  assert.match(page.html, /href="\/theory\/zadanie-15"/);
  assert.match(seoPage('/solve/123').html, /noindex/);
  assert.equal(seoPage('/unknown').status, 404);
  assert.match(sitemap(), /\/theory\/zadanie-15<\/loc>/);
  assert.match(robots(), /Disallow: \/api\//);
});

test('распределение стабильно, результат малой выборки скрыт', () => {
  const key = 'f'.repeat(32);
  assert.equal(cohort(key), cohort(key));
  assert.equal(twoProportions({ seen: 10, converted: 3 }, { seen: 12, converted: 7 }), null);
  assert.equal(twoProportions({ seen: 100, converted: 20 }, { seen: 100, converted: 40 }).significant95, true);
});
