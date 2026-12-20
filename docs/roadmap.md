# roadmap.md — План внедрения многопредметной архитектуры

## Принципы
- **Ничего не ломаем**: каждый этап — только additive изменения (новые поля, новые файлы)
- **Русский всегда работает**: регрессионные тесты после каждого этапа
- **Слабая модель доделывает**: помечено TODO, она читает этот файл

---

## Этап 1 — Базовая схема + миграция русского банка
**Сложность: низкая** | **Затрагиваемые файлы:**
- `shared/subjects/index.js` — зарегистрировать `math-profil`, `informatics` из новых файлов
- `shared/schema/task-schema.json` → этот файл (готов)
- `server/models/index.js` — добавить поля `subjectPack`, `assets`, `runtime`, `render` в TaskSchema (все nullable, обратно совместимы)
- `server/seed/tasks.js` — добавить `seedKey` обогащение + `meta.legacyType`
- `tools/verify-content.mjs` — прогнать на новой схеме

**TODO для слабой модели:**
1. В `server/models/index.js` добавить в TaskSchema:
   ```js
   subjectPack: { type: Schema.Types.Mixed, default: {} },
   assets: { type: Schema.Types.Mixed, default: {} },
   runtime: { type: Schema.Types.Mixed, default: null },
   render: { type: Schema.Types.Mixed, default: null },
   meta: { type: Schema.Types.Mixed, default: {} },
   ```
2. В `shared/subjects/index.js` добавить импорт и экспорт `mathProfil`, `informatics`
3. Прогнать `npm run verify-content` — должно быть 0 ошибок

---

## Этап 2 — Математика: рендер формул и графиков
**Сложность: средняя** | **Затрагиваемые файлы:**
- `client/src/components/engine/` — новый `FormulaBlock.tsx` (KaTeX или MathJax)
- `client/src/components/engine/` — новый `GraphPlot.tsx` (Desmos embed или Recharts)
- `client/src/pages/Solve.tsx` — читать `render.blocks`, рендерить по порядку
- `client/src/lib/types.ts` — добавить типы для `assets`
- `public/css/design-v2.css` — стили для `.formula-block`, `.graph-plot`

**TODO для слабой модели:**
1. `FormulaBlock.tsx`: `import katex from 'katex'; katex.render(latex, container, {throwOnError: false})`
2. `GraphPlot.tsx`: заглушка — `<iframe src="https://www.desmos.com/calculator/...">` или статичная картинка
3. В `Solve.tsx` найти место рендера body и добавить:
   ```tsx
   {task.assets?.formula && <FormulaBlock latex={task.assets.formula.latex} />}
   ```

---

## Этап 3 — Информатика: таблицы, граф, МТ
**Сложность: средняя** | **Затрагиваемые файлы:**
- `client/src/components/engine/` — новый `TableAsset.tsx`
- `client/src/components/engine/` — новый `GraphCanvas.tsx` (vis.js или cytoscape.js)
- `client/src/lib/study-actions.ts` — добавить экшен `CODE_RUN`
- `server/routes/` — новый `sandbox.js` (прокси к runner.js)

**TODO для слабой модели:**
1. `TableAsset.tsx`: рендерить `assets.tables[]` как HTML-таблицы с подсветкой `highlightCells`
2. `GraphCanvas.tsx`: рендерить `assets.graph[]` через cytoscape.js (npm i cytoscape)
3. `server/routes/sandbox.js`: прокси-роут `POST /api/run` → `http://localhost:4001/api/run`
4. В `server/sandbox/runner.js` реализовать `dockerRun()` (см. TODO в файле)

---

## Этап 4 — Редактор-профили всех трёх предметов
**Сложность: высокая** | **Затрагиваемые файлы:**
- `client/src/pages/` — существующий редактор заданий (найти через `gh search code "task editor"`)
- `client/src/components/engine/` — новые виджеты: `GapConstructor.tsx`, `FormulaEditor.tsx`, `GraphEditor.tsx`, `TestEditor.tsx`
- `shared/engine/editor-profiles.js` — новый файл (описание профилей per-subject per-type)

**TODO для слабой модели:**
1. Создать `shared/engine/editor-profiles.js` с картой `{ [subject]: { [n]: { widgets[], validations[] } } }`
2. `GapConstructor.tsx` — выделение слова → диалог «задать варианты → выбрать правильный»
3. `FormulaEditor.tsx` — textarea для LaTeX + live preview через KaTeX
4. `TestEditor.tsx` — добавление stdin/stdout пар для информатики
5. Валидация перед сохранением: для инфы прогнать solution через `/api/run` и проверить тесты

---

## Этап 5 — Sandbox (изолированный запуск кода)
**Сложность: высокая** | **Затрагиваемые файлы:**
- `server/sandbox/runner.js` — готов (нужно заполнить `dockerRun()`)
- `server/sandbox/Dockerfile` — готов
- `package.json` — добавить скрипт `start:runner`
- `server/routes/sandbox.js` — прокси (этап 3)

**TODO для слабой модели:**
1. В `runner.js` реализовать `dockerRun()`:
   ```js
   import { exec } from 'child_process';
   // Или через dockerode
   const cmd = `echo ${JSON.stringify(code)} | docker run --rm --network none --memory=64m --cpus=0.5 --tmpfs /tmp:rw,noexec,nosuid,size=16m -i python:3.11-slim python3 -c -`;
   ```
2. Добавить в `docker-compose.yml` сервис `runner` на порту 4001
3. Rate-limit перенести на Redis (npm i ioredis)

---

## Этап 6 — Видео-заглушки
**Сложность: низкая** | **Затрагиваемые файлы:**
- `client/src/components/engine/VideoHint.tsx` — готов (нужна CSS)
- `public/css/design-v2.css` — добавить стили `.video-hint*`
- `server/seed/ruege-data.js` — добавить `taskTypeVideos` registry
- Создать репозиторий `ruege-media` на GitHub

**TODO для слабой модели:**
1. Добавить CSS для `.video-hint--placeholder` в `design-v2.css`:
   - Тёмный прямоугольник 16:9 с серым градиентом
   - Иконка ▶ по центру, opacity 0.5
   - Badge «скоро» — голубой pill в правом верхнем углу
2. `taskTypeVideos` registry: `{ 'math-profil.1.planimetriya': null, ... }` (все null = заглушки)
3. Когда появятся реальные видео — заменить null на URL в registry

---

## Этап 7 — Плюшки (полный набор)
**Сложность: высокая** | **Затрагиваемые файлы:**
- `shared/engine/tools.js` — уже есть реестр, дополнить новыми
- `client/src/components/engine/ToolDock.tsx` — уже есть, расширить
- `client/src/lib/study-actions.ts` — добавить экшены для новых плюшек
- `client/src/lib/attempts.ts` — persist состояния плюшек в `AttemptItem.state`

**TODO для слабой модели:**
1. Добавить в TOOL_REGISTRY новые инструменты:
   - `hintSpotlight` — 3-уровневые подсказки (намёк/схема/решение)
   - `formulaRef` — всплывающая шпаргалка по формулам планиметрии
   - `paramSlider` — ползунок параметра a на графике
   - `stepSolver` — пошаговый решатель
   - `baseConverter` — конвертер систем счисления
   - `ipCalc` — калькулятор IP-маски
2. Для каждого инструмента — React-компонент в `client/src/components/engine/tools/`
3. Логировать использование в ActivityLog (учитель видит статистику)

---

## Оценка трудозатрат

| Этап | Оценка | Критический путь |
|------|--------|-----------------|
| 1. Базовая схема | 2–3 часа | models/index.js + subjects/index.js |
| 2. Формулы/графики | 4–6 часов | KaTeX + FormulaBlock |
| 3. Таблицы/граф | 6–8 часов | cytoscape.js + sandbox прокси |
| 4. Редактор-профили | 8–12 часов | GapConstructor + FormulaEditor |
| 5. Sandbox | 4–6 часов | dockerRun() + docker-compose |
| 6. Видео-заглушки | 1–2 часа | CSS + registry |
| 7. Плюшки | 10–16 часов | по 2–4 часа на каждый инструмент |
