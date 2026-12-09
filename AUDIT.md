# Аудит ruEGE

Дата: 2026-12-09. Стек: Node.js ESM, Express 4, MongoDB/Mongoose 8, JWT-cookie auth, vanilla JS SPA. Проверено чтением всего кода `server/`, `shared/`, `public/`, `tools/`, запуском `npm install`, `npm test`, `npm run check`, `npm run verify:all`, `npm audit`.

## Сводка

| id | файл:строка | серьёзность | проблема |
|----|-------------|-------------|----------|
| A1 | server/routes/attempts.js:~95 | high | Непроверенное эссе (задание 27) засчитывается как 0 баллов и искажает статистику |
| A2 | shared/subjects/russian-rules.js:13,71 | medium | Дублирующийся ключ правила `paronimy` — первое описание недостижимо |
| A3 | server/lib/catalog.js:264 | medium | `sampleTasksCombined` возвращает из БД только `{_id, n}` — `/variants/suggest` отдаёт пустые condition/body для авторских заданий |
| A4 | package-lock.json | high | `npm audit`: 2 critical в `mongodb` (GHSA-qmhq-mh7j-xr7c, GHSA-77w5-j825-v4qm), fix только через mongoose 9 |
| A5 | public/js/pages/variants.js | low | Мёртвая ветка в `cellClass` (обе ветки возвращают одинаковый класс) |
| A6 | server/lib/util.js:20 | low | Устаревший комментарий с датой «2026-11-23» у `dayKey` |
| A7 | server/lib/auth.js:10 | low | Fallback JWT-секрета `dev-secret-change-me` в dev-режиме (в prod есть проверка ≥32 байт) |
| A8 | server/routes/auth.js:19 | low | Минимальная длина пароля 6 символов |
| A9 | server/routes/variants.js:158 | low | `POST /variants/generate` доступен гостям — создаются «ничейные» unlisted-варианты без возможности управления |
| A10 | server/routes/tasks.js:76 | low | `/tasks/counts` не исключает `archived` задания из БД |
| A11 | server/lib/catalog.js:64 | low | `answerStatus: t.answerStatus || (t.answer ? 'ok' : 'ok')` — мёртвое выражение, всегда `'ok'` |

## Детали

### A1 — high — Эссе без проверки портит оценку попытки и статистику

`server/routes/attempts.js`, функция `scoreItem` (essay-ветка, ~строка 95) и места вызова (`POST /:id/items/:i/check` ~339, `POST /:id/finish` ~419).

Воспроизведение:
1. Создать попытку, содержащую задание с `answerType: 'essay'` (напр. №27).
2. Нажать «Сохранить и оценить» (`POST /attempts/:id/items/0/check`) без выставления критериев.
3. `scoreItem` выставляет `it.score = 0`, `it.checked = true`, `it.pending = false`.
4. `recompute` включает пункт в `primary`/`maxPrimary` → попытка «теряет» до 22 баллов из максимально возможных.
5. `stats.js` (`it.checked && !it.pending`) считает пункт решённым и неверным → падает процент в статистике и `byN`, хотя эссе вообще не проверялось. `recordResult` для эссе не вызывается, но счётчики `solved`/`right` уже испорчены.

Исправление: в essay-ветке `scoreItem` выставлять `it.pending = !item.essay` (нет проверенных критериев → pending → исключается из numerator/denominator и статистики). После `PUT /:id/items/:i/essay` (`it.essay` заполнен) `pending=false` и баллы учитываются.

### A2 — medium — Дублирующийся ключ `paronimy`

`shared/subjects/russian-rules.js:13` и `:71` — два `R('paronimy', ...)`. `ruleMap` строится через `Object.fromEntries`/последний-wins → первое описание правила недостижимо. Исправление: удалить одну из записей (оставить более полную — вторую, она же сейчас фактически действует).

### A3 — medium — `sampleTasksCombined` теряет поля заданий из БД

`server/lib/catalog.js:264-271`: агрегация `$project: {_id:1, n:1}` обрезает документы `Task`. Потребители:
- `attempts.js` — нужны только `_id`,`n` — ок;
- `variants.js:generatedTasks` → `/suggest` возвращает `{instruction, body, author...}` = `undefined` для авторских заданий, а также `task.n` используется для группировки — работает, но превью пустое; `subject/type/difficulty` теряются.

Исправление: убрать `$project` (или расширить список полей) — выборка `$sample` ограничена `count ≤ 5`, стоимость пренебрежима.

### A4 — high — Уязвимости mongodb-драйвера

`npm audit --omit=dev`: 2 critical — GHSA-qmhq-mh7j-xr7c (SRV validation redirect), GHSA-77w5-j825-v4qm (timeout leaks replies). Затронут `mongodb` через `mongoose@8.24.11`; npm предлагает только `mongoose@9.13.3` (breaking). В dev-зависимостях `mongodb-memory-server` добавляет ещё 2 critical. Варианты: обновить mongoose до 9 (major, требует проверки совместимости) или ждать/пиновать пропатченный драйвер; как минимум исключение не применялось — зафиксировано в отчёте, обновление требует решения по major-версии.

### A5 — low — Мёртвая ветка `cellClass`

`public/js/pages/variants.js`: `if (!c || c.score == null) return c?.answered ? 'cell cell-none' : 'cell cell-none';` — тернарник возвращает одно и то же. Исправление: вернуть один класс `'cell cell-none'`.

### A6 — low — Устаревший комментарий

`server/lib/util.js:20` — «Текущая дата по Москве: 2026-11-23» — дата устарела (сейчас 2026-12), хак с `+3h` сам по себе корректен для MSK (без DST). Исправление: убрать конкретную дату.

### A7 — low — Dev JWT fallback

`server/lib/auth.js:10` — `'dev-secret-change-me'`; в production есть принудительная проверка длины ≥32 байт, в dev — приемлемо, но секрет зашит в репозиторий. Рекомендация: оставить, задокументировать в `.env.example`.

### A8 — low — Пароль ≥6 символов

`server/routes/auth.js:19` — минимальная длина 6. Для ЕГЭ-приложения приемлемо, но 8+ предпочтительнее. Оставлено как рекомендация.

### A9 — low — Гостевые варианты без владельца

`server/routes/variants.js:158` — `POST /variants/generate` без `requireAuth`: гость создаёт unlisted-вариант с `author: undefined`, которым никто не может управлять (PATCH/DELETE требуют ownerOrAdmin). Варианты копятся в БД. Решение требует продуктового решения (разрешить гостям или требовать вход).

### A10 — low — `/tasks/counts` учитывает archived

`server/routes/tasks.js:76-81`: `$match` по `visibility:'public'` без `archived: {$ne:true}` — архивные задания БД попадут в счётчики тренировок. Каталожная часть фильтрует `visibility` но не `archived` (в каталоге флаг есть, `publicTask` его отдаёт). Исправление: добавить `archived: { $ne: true }`.

### A11 — low — Мёртвое выражение answerStatus

`server/lib/catalog.js:64`: `t.answerStatus || (t.answer ? 'ok' : 'ok')` — правая часть тернарника всегда `'ok'`. Должно быть, вероятно, `(t.answer ? 'ok' : 'draft')`, но так как пустой ответ и так даёт `pending` в `scoreItem`, поведение не ломается. Исправление: упростить до `t.answerStatus || 'ok'`.

## Дополнение (сообщено пользователем после аудита)

| id | файл:строка | серьёзность | проблема |
|----|-------------|-------------|----------|
| B1 | public/js/app.js:105 | medium | Режим фокуса нельзя было выключить: сайдбар (где лежит «Удобство и доступность») скрыт, оставался только скрытый шорткат Ctrl+Shift+F. Исправлено: плавающая кнопка «Выйти из режима фокуса» (`.focus-exit`). |
| B2 | server/index.js:71,76,79 | medium | После деплоя изменения не применялись без очистки кеша: статика в production отдавалась с `max-age=1h`, HTML — без `Cache-Control`. Исправлено: статика `max-age=0` + ETag (304 при отсутствии изменений), HTML `no-cache`. |

## Проверено и НЕ подтвердилось (во избежание ложных находок)

- Отчёты об ошибках: клиент и сервер используют `reportStatuses` из `shared/reports.js` согласованно (`open/working/resolved/rejected`) — бага нет.
- `sameOriginWrite` + `Sec-Fetch-Site` — CSRF-защита на всех write-методах API присутствует.
- JWT: `sessionVersion` инвалидирует токены при смене пароля; `ownerOrAdmin`/`requireTeacher`/`requireAdmin` применены на всех проверенных роутах.
- `scoring.js`: нормализация ё/е, регистр, пунктуация, частичный балл за последовательности — проверено ручным прогоном, корректно.
- Авторизация в `/tasks/:id` (`private` → 403 не-владельцу), `/variants/:id` (`private` → 403), `/attempts` (ownerOrTeacher) — ок.
- XSS: весь рендер через `h()`/`esc()`/DOMPurify (marked+purify для теории), `javascript:`-URL в новостях/проектах не фильтруется, но `h()` экранирует атрибуты — низкий риск.
- `npm run check`, `npm test` (node --test), `npm run verify:all`, `npm run smoke` — проходят (см. шаг 2).
