# Отчёт верификации парсера ruEGE (t3)

- Дата: 2026-12-21, репозиторий: workspace/ruEGE (main, HEAD cd49f58)
- Проверяющий: verifier (AgentTeams ruge-parser), attempt b6100a0a-7bf3-458f-8bc7-a6cccd5fa324
- Парсер НЕ правился: parse-variants.py (md5 8e9c57396bc1a219825076d882250f8b) и bank_adapter.py (md5 210558e99947299313e557fa17f26ae2) не изменялись в ходе верификации.

## Вердикт: ПРОЙДЕНО — блокирующих проблем нет

46/46 staging-задач валидны против mega/task-full.schema.json (0 ошибок), идемпотентность подтверждена, дословность переноса 4/4, gaps-проекция и статусы корректны. 24 critical-gaps в russian-01 — ожидаемое состояние фикстуры-скелета (draft не блокируется верификатором).

## Ход проверок (команды → результат)

### 1. Fresh-прогон адаптера (реальные данные parser-bank)
- `python3 bank_adapter.py ege-fipi math-profil --nn 90 --out variants/matpro-90` (существующий вариант отложен в /tmp, сгенерирован заново)
- `[ok] variants/matpro-90/variant.json: 19 raw-записей (ege-fipi-enriched kim_n=обязателен; 1148 записей → 19 номеров)`, exit 0
- diff с артефактом инженера: **пуст** — адаптер детерминирован.
- Примечание: адаптер отклоняет --out вне формы variants/<alias>-NN (`[FAIL] --out должен быть variants/<alias>-NN`) — проверка места работает.

### 2. Fresh-прогон парсера (capture stdout)
- Удалены staging/math-profil-90 и staging/russian-01, прогон заново:
  - `python3 parse-variants.py matpro-90` → `[ok] matpro-90 → staging/math-profil-90: written=19 skipped=0 quarantined=0 critical=0 noncritical=95 importErrors=0`, exit 0
  - `python3 parse-variants.py rus-01` → `[ok] rus-01 → staging/russian-01: written=27 skipped=0 quarantined=0 critical=24 noncritical=162 importErrors=0`, exit 0
- Восстановленные выходы побайтово совпадают с бэкапом артефактов инженера (diff -r пуст для обоих каталогов и docs/gaps.md).
- Воспроизведено Exactly как в отчёте t2: 19 задач math-profil (critical=0), 27 задач russian-01 (critical=24).

### 3. Идемпотентность
- Повторный запуск обоих вариантов: `written=0 skipped=19` / `written=0 skipped=27`, exit 0.
- После повторного прогона diff -r с бэкапом и diff docs/gaps.md — **всё пусто**: повторный запуск не меняет ни один файл.

### 4. Валидация против mega/task-full.schema.json
- Кастомный скрипт (ajv allErrors+strict:false, ajv-formats из node_modules репозитория, /tmp/ruge-verify/validate.mjs): все 46 задач (19 math-profil-90 + 27 russian-01) — **0 ошибок схемы**.
- Дополнительно проверены manifest v1: version===1, sourceHash === sha256(variants/<alias>-NN/variant.json) (совпал для обоих), sha256 каждой task-записи и каждого файла === фактические хэши, пути POSIX (без \, ./, ..), все файлы на диске перечислены в manifest и наоборот, manifest.files[0] для russian-01 (data/text-passage.md) — хэш/байты совпали.
- Штатный `node tools/verify-staging.mjs` → **exit 0**, «✔ Проверка staging пройдена (структура и схема)»; сводка: 3 варианта, 65 заданий, critical 24 / major 278 / minor 74 (critical — только russian-01, все /body скелетов + 1 /assets/files/0/url).

### 5. Сверка с эталоном staging/math-profil-01 и mega/examples/*.json
- Ключи manifest: math-profil-90 — точное совпадение с эталоном (files, importErrors, sourceHash, subject, tasks, variant, version, videos). russian-01 — то же + ключ `fixture: true` (намеренная пометка фикстура; в эталоне отсутствует — не блокирует, см. замечания).
- Записи manifest.tasks: {path, pipelineStatus, seedKey, sha256} — идентично эталону.
- Ключи task-файлов: новый выход — строгое подмножество ключей эталона и mega/examples (нет лишних); отсутствуют 9 опциональных полей (crossSubject, editorProfile, faq, hints, mistakePatterns, rules, source, studyPlanHints, universalToolIds) — schema-valid, парсер заполняет только поддерживаемое источником.

### 6. Дословность переноса условий (4 задания против источника)
Выборки n=1, 5, 10, 19 против parser-bank/ege-fipi-enriched/math-profil-math-p{1,2}.jsonl (1148 записей с kim_n):
- n=1: exact match источника 1/58 кандидатов, body дословен, answer совпал, instruction = первое предложение, solutions дословны (после штатной очистки) — OK
- n=5: 1/53, всё дословно, answerType=integer — OK
- n=10: 1/62, всё дословно, answerType=decimal — OK
- n=19: 1/60, всё дословно, answerType=essay — OK
- Итог: **4/4 VERBATIM_ALL_OK**. Представитель выбирается по max score — exact-совпадение condition_text подтверждено.

### 7. Gaps-проекция и статусы
- docs/gaps.md: rus-01 — 186 строк (24 в секции 🔴 + 162 в 🟡), matpro-90 — 95 строк (0 🔴 + 95 🟡). Точно совпадает с отчётами парсера (critical/noncritical).
- Critical-строки несут `TODO(слабая-модель):`, noncritical — без него; таблицы отсортированы; строки варианта заменяются при повторном прогоне (diff пуст — дедупликация работает).
- Все 46 задач: pipelineStatus="draft", visibility="private" (проверено кастомным скриптом и verify-staging).
- Разбор 24 critical russian-01: 23 × /body (скелеты n2–n27 кроме n13 — у n13 в фикстуре полное тело) + 1 × /assets/files/0/url (n25, файл tablica-25.pdf без url). Ожидаемо для синтетической фикстуры; публикация таких заданий блокируется, что корректно.

## Некритичные замечания (не блокируют)
1. `fixture: true` в manifest russian-01 — отклонение от формы эталона v1, но намеренное и документированное (t2). Решить на этапе импорта в боевой staging: пометку снимать или добавить fixture в контракт manifest.
2. 9 опциональных полей task-файлов отсутствуют (см. п.5) — при конверсии в боевые задания можно дополнять из эталона; схема это допускает.
3. Адаптер reshai пишет поле `options`, но build_task его не переносит (путь reshai в этих прогонах не задействован) — кандидат на доработку адаптера/парсера отдельной задачей.
4. Очистка решений адаптером снимает только хвостовой «Ответ: …» (без re.M); вступительное «Ответ: 72» в solutions[0].body для n=1 остаётся — это дословный фрагмент источника, расхождением не является, но при рендере Solutions-блока может дублировать /answer.
5. Строки gaps.md используют id варианта-источника (matpro-90/rus-01), а не канонический subject-NN — Consistent с существующим docs/gaps.md, но при поиске по каноническому имени (math-profil-90) строк не находится.

## Артефакты верификации
- Логи: /tmp/ruge-verify/{adapter-run,run1-matpro,run1-rus,run2-matpro,run2-rus,custom-validate,verify-staging,structure-compare,verbatim}.log
- Бэкапы до прогона: /tmp/ruge-verify/backup/{matpro-90,rus-01,math-profil-90,russian-01,gaps.md,math-profil-01-ref}
- Скрипт валидации: /tmp/ruge-verify/validate.mjs