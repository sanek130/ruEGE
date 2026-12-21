# Рабочая спека парсера ruEGE (parser-workspec.md)

Автор: spec-analyst (team ruge-parser, t1). Репозиторий: github.com/sanek130/ruEGE, ветка main, клон `workspace/ruEGE` (11847 файлов, HEAD cd49f58). Полное ТЗ: `parser-task-prompt.md` (127 строк). Спека составлена по фактам из mega/parser-contract.md, mega/task-full.schema.json, mega/subject-matrix.template.md, mega/video-spec.md, mega/examples/*.json, variants/template/README-contract.md, shared/schema/task-schema.json, docs/gaps.md, фактических данных parser-bank/, staging/, scripts. Код репозитория не менялся.

## 1. Назначение

Пайплайн: сырые варианты КИМ `variants/<subject>-NN/` → черновики заданий TaskFull в `staging/<subject>-NN/` + инвентарь `manifest.json` + проекция пропусков в `docs/gaps.md`. Парсер пишет ТОЛЬКО `pipelineStatus="draft"`, `visibility="private"`. Ничего не выдумывать: отсутствующие данные → `meta.gaps[]` с TODO(слабая-модель).

## 2. Вход

### 2.1 Ожидаемая форма по ТЗ и README-contract

```
variants/<subject>-NN/
  variant.json   — UTF-8 JSON: массив объектов | {tasks:[…]} | один объект с n
  data/          — тексты, CSV, файлы КЕГЭ
  media/         — картинки, видео, постеры
```

- subject-алиасы: `rus→russian`, `matpro→math-profil`, `inf→informatics`, `math-basic→math-basic`. NN = 01…99 с ведущим нулём (`00` — резерв, примеры).
- Оболочка variant.json допускает 3 формы. Неоднозначная оболочка / повтор JSON-ключа / конфликт предмета или номера → карантин записи + `manifest.importErrors[] {sourceRef,what,howToFix}`, НЕ распределять по позиции массива. Неразобранные записи блокируют выпуск варианта.
- Идентичность задания: ключ `(subject, NN, n, part)`, не позиция.
- PDF/DOCX предварительно извлекать в ту же сырьевую форму; оригинал сохранять; спорные места → ручная сверка (gap).

### 2.2 Поля сырой записи (variants/template/README-contract.md)

| Поле | Тип | Смысл |
|---|---|---|
| `subject` | `"rus"\|"matpro"\|"inf"` | предмет в сырой форме (алиасить) |
| `n` | number | номер задания (1–27) |
| `raw_text` | string | полное условие дословно (copy-paste из КИМ) |
| `tables_raw` | string[] | Markdown-таблицы (включая фрагменты таблиц истинности с пустыми клетками) |
| `formula_raw` | string | LaTeX в `$…$` / `$$…$$` |
| `code_raw` | string | код в ```-ограждении |
| `image_desc` | object/string | структурное описание рисунка (график: nodes/edges; чертёж: слова; график функции: LaTeX+точки; таблица истинности: Markdown; лабиринт: узлы+переходы). Бинарные PNG/JPG в JSON НЕ присылать |
| `answer` | string | ответ одной строкой (сохранять нули, пробелы, регистр) |
| `answer_variants` | string[] | альтернативные варианты ЦЕЛИКОМ |
| `comment` | string | комментарии → meta.migrationNotes/gaps, НИКОГДА не в условие/ответ |
| предметно-зависимые | | см. ниже |

Предметные правила сырья:
- **russian**: пропуски `{{var1|var2|correct}}`; задание 8 (соответствия) — пары через `|` в ответе, напр. `"А4Б7В8Г3Д9"`; задание 27 (сочинение) — только проблема+позиция автора, текст пассажа в `data/text-passage.md`.
- **math-profil**: формулы всегда LaTeX (`$\sqrt{8}$`, `$\dfrac{\pi x}{4}$`, `\begin{cases}`); задания 13–19 могут иметь `solutions:[{method,body,answer}]`; двухчастные (14, 17, 19) — `multiPart:true` + `parts:[{label,type,body,answer}]`.
- **informatics**: файловые задания (9,10,17,18,22,24,25,26,27) — `files_needed:["task9.xlsx"]`, `file_note`; файлы лежат в `variants/inf-01/data/`; таблицы всегда Markdown; граф — `{type:"graph",nodes:[…],edges:[{from,to,weight}],directed:false}`; программы в ```-блоках.

### 2.3 ФАКТ: каталогов variants/<subject>-NN/ в репозитории НЕТ

Реально в `variants/` только `template/README-contract.md`. Сырьё КИМ лежит в `parser-bank/` в другой форме (JSONL):
- `parser-bank/ege-fipi-enriched/*.jsonl` — записи {id, url, topic, kim_n, kim_part, kim_n_confidence:"inferred-2026", condition_text, solution_text, answer, kes, answer_type, files, files_local, subject}: math-profil p1 (kim_n 1–12, 673 шт), p2 (13–19, 475 шт), informatics (2475 шт, topic-based, без номеров КИМ).
- `parser-bank/kpolyakov/` — 1–27, entry-<N>.json {task, entry, statement, files, solution_file, solution_code, solution_lang, answer, answers{19,20,21}, answer_source(run_py|computed_words), run, header}; _files/ 1409 файлов; files-manifest.json.
- `parser-bank/reshai/` — старые дампы russian.jsonl (973), informatics.jsonl (971, поле n).
- `parser-bank/manifest.json` — покрытие: informatics ege-fipi 2475 (2473 с ответами, 684 с файлами), reshai 971 (453 с ответами), kpolyakov 8808 (4107 с ответами, 3990 с решениями). math-basic отсутствует вовсе.
- Известные дыры банка (уже в parser-bank/manifest.json): kpolyakov task3 (199) и 18 (245) без решений; task22 только 13/200; 23graph, 7-v, 9-2 без решений; 19–21 — 58/118 ответов; task10 ответ computed_words (приблизительный); 9 файлов не найдены; ege-fipi informatics 2 записи без ответа.

**Вывод для парсера:** нужен слой-адаптер parser-bank→variants/raw (или явное решение капитана, откуда брать variant.json). docs/gaps.md ссылается на rus-01, rus-02, matpro-01, matpro-02, inf-01, inf-02 — этих каталогов нет (см. §7 расхождения).

## 3. Выход

```
staging/<subject>-NN/
  subjects/<subject>.json   — предметный объект (копия/проекция staging/subjects/<subject>.json)
  tasks/<seedKey>.json      — один файл на задание (TaskFull)
  manifest.json             — инвентарь и контрольные суммы
  data/*, media/*           — скопированные ресурсы
```
Плюс проекция пропусков в `docs/gaps.md`.

- `seedKey = <subject>-<variant>-n<n>[-part]`, пример: `informatics-01-n17`, `math-profil-02-n14-a`. Часть — только явный код `[a-z0-9]+` из карты источника; по умолчанию одна multiPart-запись с items в body; не удваивать баллы; И19–21 не объединять.
- Пути POSIX внутри корня, без `..`, без symlink наружу, без дубликатов. Сортировка детерминированная: по n, part, path. Атомарная запись (tmp+rename) после валидации. Идемпотентность: неизменённое пропускать, изменённое — новая ревизия draft; reviewed/published не затирать; коллизии ключей НЕ «last wins».
- Дедуп: ключ + source sha256 + dependency sha256 + версия профиля.

### 3.1 manifest.json v1 (форма из parser-contract.md, совпадает с фактическим staging/math-profil-01/manifest.json)

```json
{"version":1,"subject":"<subject>","variant":"<NN>",
 "sourceHash":"<sha256 bytes variant.json>",
 "tasks":[{"seedKey":"…","path":"tasks/….json","sha256":"…","pipelineStatus":"draft"}],
 "files":[{"path":"…","bytes":0,"mime":"…","sha256":"…","seedKeys":["…"]}],
 "videos":[{"seedKey":"…","mediaId":"…","version":1,"status":"placeholder","url":null,"poster":null,"verticalUrl":null}],
 "importErrors":[{"sourceRef":"…","what":"…","howToFix":"…"}]}
```
- `files[]` покрывает КАЖДЫЙ файл media/ и data/ (включая poster, vtt и несвязанные; пустой список при непустом sources → major). sha256 — 64 lowercase hex по исходным байтам (не по строке URL). После копирования проверять существование/размер/хеш.
- videos[].status: placeholder (url null) / processing / ready (по video-spec) / broken (недоступен или хеш не сходится). Для внешних URL локальный хеш не выдумывать. Публиковать только ready либо placeholder.
- Фактический manifest math-profil-01 содержит ровно эти 8 ключей; tasks[] отсортированы по n. Новый парсер должен писать ту же форму.

## 4. Маппинг ресурсов (строго по таблице mega/parser-contract.md)

| Ресурс КИМ | Поля назначения | Правило и потеря |
|---|---|---|
| subject, n, raw_text | subject, n, instruction, body | Дословная команда → instruction, остальное → body, сохранить нумерацию и переносы. Граница не ясна → весь текст один раз в body, instruction=null, **major**. Нет текста задания → **critical** |
| Общий фрагмент, текст data/ | passage, assets.textBlock | Один текст на группу; passage — ID после импорта, не путь; до разрешения — textBlock. Не подменять текст 1–3 текстом 23–27. Нет нужного стимула → **critical** |
| Соответствия | matching.leftTitle/rightTitle/left/right | Порядок колонок и индексов исходный, не сортировать |
| tables_raw, CSV | assets.tables[] | id=t1…; format=markdown для Markdown; columns/rows — строки включая пустые клетки. НЕ достраивать пропуски таблицы истинности |
| formula_raw | assets.formula.latex | Снять только внешние разделители; несколько формул оставить в body по месту, не склеивать |
| image_desc, рисунок | assets.graph[].id/nodes/edges ИЛИ ссылка Markdown в body | Только явные узлы/рёбра; изображение без структуры НЕ превращать в фиктивный граф. Локальный оригинал в manifest, alt из описания. Нет нужного рисунка → **critical** |
| code_raw | assets.code[].id/language/starter | Снять ограждение, сохранить отступы. Авторский ответ не подмешивать. Неисполняемый фрагмент оставить в body |
| data/ КЕГЭ | assets.files[].name/type/url | Тип zip/xls/xlsx/txt/csv по факту. Привязка по ссылке, не по позиции. Нет обязательного файла → **critical** |
| Пакет тестов | runtime.tests, limits; grading.sandboxTestIds | Идентификаторы уникальны, ссылки разрешены. expectedStdout НЕ генерировать |
| answer, answer_variants | answer, answerVariants | Строки: сохранять нули, пробелы между компонентами, регистр. Варианты — альтернативы целиком. Нет ключа авт. проверки → **major** + запрет релиза |
| Решения/критерии/подсказки | solutions, rubric, hints, rules, explanation | Копировать из подписанного пакета; для manual с answer="" каждому solution нужны criteria + verifiedBy/verifiedAt, иначе не выпустить; критерии не выводить из макс. балла |
| Видео/монтажный лист/аудио | assets.media.video, assets.textBlock.audioUrl, assets.voice | Аудио-стимул ≠ текстовая озвучка |
| Интерактивный паспорт | assets.simulation | stateSchema — локальный Draft-07, без внешних refs; min ≤ initial ≤ max, step>0, уникальные id. Нет паспорта → не включать |
| comment, сомнения | meta.migrationNotes, meta.gaps | Комментарий никогда не становится условием или ответом |
| Проверка извлечения | confidence, pipelineStatus | confidence = доля проверенных обязательных полей / ожидаемое число; null если нечего проверять |

## 5. Статические поля из матрицы (mega/subject-matrix.template.md)

- Матрица «Импорт v1 • 94 номера»: 4 секции russian(27), math-profil(19), math-basic(21), informatics(27). Колонки строки: `n | type-slug | answerType | grading.mode | tools[] | render.blocks | subjectPack | assets.* | video.chapters | engagement E | skillTags[] | instruction | body | answer | solutions`.
- Парсер берёт из матрицы КАК ЕСТЬ: type (полный slug), answerType, grading.mode, tools, render.blocks, subjectPack (pack-флаги; `!` = false; `—` = пусто), skillTags, engagement (estimatedMinutes/cognitiveLoad/prerequisiteSlugs/followUpSlugs — стартовые UX-значения). НЕ менять; неизвестный ID инструмента → gap, не придумывать замену.
- Ячейки instruction/body/answer/solutions в матрице — TODO(слабая-модель) placeholders: парсер заполняет их сырьём; до этого gaps critical.
- Russian использует стабильные общие slug по номеру (не случайные подтипы). И19–21: цифровой суффикс slug → one/two/three (ограничение regex), оригиналы → meta.legacyType.
- В base-предметах (math-basic) нет записей реестра — plannedCore.mathBasic.tools; калькулятор в universalToolIds; slug/base-формат/skill — предварительные до подтверждения редактором → gap.
- Базовая схема shared/schema/task-schema.json: required [n, subject]; subject enum = russian|math-profil|math-basic|informatics; additionalProperties true. task-full.schema.json: нет top-level required, все поля nullable, additionalProperties true; draft-поля опциональны — это спецификация, обратная совместимость сохранена.
- Матрица: V=media.video, W=voice (только если есть скрипт), S=simulation; chapters «У/Р0/О» = Условие → Решение 1 (solutionIndex 0) → Типичные ошибки, t=0.

## 6. Схемы, grading, видео, инфо-специфика

### 6.1 task-full.schema.json (ключевые enum'ы)
- answerType: digits, sequence, word, essay, integer, decimal, formula, code, stdout, text, truthTable, dpTable, gameTree, file.
- pipelineStatus: draft, reviewed, published, deprecated. visibility: public, unlisted, private.
- grading.mode: exact, set, sequence, numeric, manual, sandbox; normalize: {caseInsensitive(默认 true), yoToE, commaToPoint, stripSpaces}; partialScore (default false); lookupTable; sandboxTestIds.
- runtime.language: python, pascal, kumir, sympy; limits: timeoutMs (default 5000), memoryKB, maxRuns.
- render: {blocks[], enabledTools ⊆ tools, layout: default|split|code-wide|graph-wide}.
- assets: tables, code, graph, formula, textBlock, files, media, simulation, voice. meta: legacyType, legacyAnswerMode, migratedAt, migrationNotes, gaps[], sourceRef, sourceHash.
- render.blocks задаёт порядок; files и simulation — новые блоки: до поддержки показывать ссылку на файл в body / отключать интерактив, оставляя статику; matching — в body; multiPart — как items источника; ресурс НЕ дублировать в двух блоках. Missing optional material → убрать блок + флаг; если задание теряет смысл → critical. Legacy-имена truthTable→truth-table-builder, codeEditor→code-runner — только в tools; имена блоков не менять.
- Скоринг-семантика: exact = вся строка против каждого допустимого ключа; set = неупорядоченные уникальные цифры (дубликаты — reject); sequence сохраняет позиции/повторы; numeric = точное число, без произвольного epsilon; commaToPoint=true для десятичной запятой; составные ответы stripSpaces=false с разделителями КИМ; регистр/ё — только по правилам предмета; manual → очередь, не ноль; partialScore только с rubric/lookupTable того же года; несоответствие формата матрицы ключу → major, скоринг остановить до проверки.

### 6.2 Видео (mega/video-spec.md)
- Один videoHint-блок на задание. Черновик автора: url:null, poster:null, все t=0 — легальный placeholder. delivery при url:null → poster + текст «Скоро» + TOC без seeking/проигрывателя; даже «Скоро» требует НЕпустые chapters и РЕАЛЬНЫЙ poster. Broken-видео не перемаркировать ready — fallback-карточка + запись `broken` в manifest.
- chapters: `[0]={t:0,title:"Условие",solutionIndex:null}`, затем по одному на solution `{t,title:solutions[i].title,solutionIndex:i}` (fallback «Решение i+1»), закрывающая `{t,title:"Типичные ошибки",solutionIndex:null}`. Индекс главы ≠ индекс solution; t в секундах (дробные допустимы); для ready: first=0, строго возрастает, `0 ≤ t < durationSec`; placeholder все-нули не срабатывает.
- videoHint = {url, poster, provider(github|youtube), chapters} + taskId; mediaId = seedKey; локальный layout `media/<mediaId>/v<version>/{main.mp4,vertical.mp4,poster.webp,vertical-poster.webp,ru.vtt}`. Качество: MP4 H.264/AAC faststart; мобильный мастер 1080×1920 9:16; poster WebP/JPEG без ответа; субтитры UTF-8 lang=ru, srt→WebVTT.

### 6.3 Информатика — специальные правила
- assets.code — python-starter; задание 17 answer — СТРОКА (два числа/слово), НЕ код.
- И17 в реестре: answerType=word, grading.mode=exact, НЕ sandbox. answerType=code + mode=sandbox + sandboxTestIds=["sample","control"] — только для отдельной практики с явной сдачей программы, при наличии тестов и серверной проверки.
- grading.mode=sandbox включать только при явной сдаче программы + тестах; public-выборка и закрытый контроль — слоты, не готовые тесты; run отключён, пока не заполнены.
- Pascal/Kumir — только как данные; runtime объявлять только для python (в снимке виджет/RunPayload — python).
- runtime.tests ТОЛЬКО из исходного пакета тестов; expectedStdout не генерировать. POST /api/run {taskId,lang,code,stdin,examMode,tests} → {stdout,stderr,exitCode,timeMs,passedTests:[{id,passed}]}.
- Виджет: CodeEditorWidget(taskId, language=runtime.language, starter=assets.code[0].starter, tests=publicTests, examMode, maxRuns=effectiveLimit, onAnswerChange); taskId привязан к версии файла; ошибки запуска не стирают ответ.

## 7. Gaps, статусы, confidence

### 7.1 meta.gaps[]
- Форма: `{taskN, field(JSON Pointer), what, howToFix, priority: critical|major|minor}`; unique по seedKey+field+what; howToFix префикс `TODO(слабая-модель): `.
- Пример из контракта: `{"taskN":17,"field":"/assets/files/0/url","what":"Не привязан обязательный входной файл","howToFix":"TODO(слабая-модель): взять ссылку из manifest.files для №17 и сверить SHA-256 с data/","priority":"critical"}`.
- Отсутствующий номер → создать скелет с critical /body. draft(private) допускает null/TODO; модель пишет только сюда.

### 7.2 docs/gaps.md (фактический формат — сохранить)
- Секции: `🔴 КРИТИЧЕСКИЕ / 🟡 НЕКРИТИЧЕСКИЕ / 🟢 ДАННЫЕ ЕСТЬ`; таблица-колонки: `Предмет | Вариант | Задание | Пропуск | Как устранить` (field включается в Пропуск). Строка-формат: `[ПРЕДМЕТ][ВАРИАНТ][ЗАДАНИЕ] — описание — приоритет`. Обновлять ТОЛЬКО секцию текущего варианта; чистить запись только после повторной верификации.

### 7.3 Статусы и готовность
- Парсер: draft + private. reviewed/published — только редактор; запрос на ревью = editorProfile.reviewRequested (не статус).
- «Ready for review» = все critical TODO закрыты, условие рендерится, chapters не пустые, одна глава на solution.
- published = ноль critical, нет TODO в подаваемом контенте, есть identifiers/difficulty/instruction/answer-or-rubric/verified solutions/tags/chapters/poster; все материалы резолвятся; manual требует реальные verifiedBy + ISO verifiedAt на каждый solution; провалившиеся тесты/ключ блокируют даже при пустых gaps. Проверка формата: сначала TaskFull, затем базовая схема на совместимой проекции.
- confidence = проверенные обязательные поля / ожидаемое число; null если нет проверки. editorProfile.confidence не разрешает публикацию — только редактор.
- Новый предмет требует расширения base enum + реестра; planned-предметы НЕ активировать автоматически (math-basic status=planned в subjects json).

## 8. Расхождения ТЗ ↔ фактический репозиторий (ВАЖНО для t2)

1. **НЕТ `variants/<subject>-NN/`.** ТЗ и README-contract описывают вход variant.json в variants/, но в репозитории есть только `variants/template/README-contract.md`. Реальное сырьё — `parser-bank/` (ege-fipi-enriched, kpolyakov, reshai) в форме JSONL с ДРУГИМИ полями (condition_text/statement, kim_n вместо n, files/files_local вместо data/). Нужен адаптер parser-bank→raw-форма ИЛИ решение капитана о источнике variant.json.
2. **Первый прогон ТЗ `variants/rus-01` невозможен** — каталога нет. Фактический референс «как должно выглядеть» — `staging/math-profil-01/` (19 draft-заданий, manifest v1) и `mega/examples/*.json`.
3. **docs/gaps.md ссылается на rus-01, rus-02, matpro-01, matpro-02, inf-01, inf-02** — эти варианты/папки в репозитории отсутствуют (существует только staging/math-profil-01).
4. **Существующие скрипты уже делают часть пайплайна:** `make-drafts.py` (аргументы subject NN; читает матрицу + examples, пишет staging/<sub>-<nn>/tasks/*.json с gaps, assert !NN==00, assert subject slug) и `import-math-profil.py` (импорт math-profil из parser-bank в staging/math-profil-01). Новый парсер — НОВЫЙ путь по спецификации (parser-contract: «новые пути — спецификация, не существующая команда импорта»), но форму manifest и структуру задач нужно совмещать с фактическим staging/math-profil-01.
5. **task-full.schema.json не содержит required** — все поля nullable; валидировать через ajv против схемы, но обязательность полей держать в собственном чек-листе парсера (subject, n, seedKey, body/instruction, answer или manual).
6. **subject-matrix.template.md — шаблон с TODO**, не финальная матрица; статические поля всё равно брать из него, незаполненные ячейки → gaps.
7. **math-basic**: нет сырых данных вообще; enum base-схемы его включает; subjects/math-basic.json status=planned — не активировать.
8. **README-contract обещает поля, отсутствующие в parser-bank** (tables_raw/formula_raw/image_desc/answer_variants/comment/files_needed) — адаптер должен маппить bank-поля (condition_text, solution_text, answer, files, answer_type, kes) в raw-форму и добивать gaps на отсутствующие.

## 9. Рекомендованная архитектура парсера (для t2)

1. **Adapter layer**: parser-bank JSONL → сырая запись README-формы (или прямой маппинг bank→TaskFull с gaps). Источник variant.json определить с капитаном.
2. **Core**: read variant.json (3 оболочки) → index по (subject,NN,n,part) → quarantine ambiguities → mapping по таблице §4 → static fields из матрицы §5 → gaps §7 → render.blocks порядок → video placeholder chapters §6.2 → confidence.
3. **Writer**: валидация (ajv task-full.schema.json + base schema на проекции) → атомарная запись tasks/<seedKey>.json → копирование data/media с sha256 → manifest.json → docs/gaps.md проекция → stdout-отчёт (subject, variant, created/expected, answers/solutions/files/chapters transferred, gaps по приоритетам, importErrors).
4. **Idempotency**: sourceHash = sha256(bytes variant.json); unchanged → skip; changed → новая ревизия draft; reviewed/published не трогать; дедуп ключ+hash'и.
5. Детерминированная сортировка, POSIX-пути, без `..`/symlink.

## 10. Критерии приёмки спеки (t1)

- [x] Репозиторий клонирован (workspace/ruEGE, main).
- [x] Все 8 обязательных документов прочитаны.
- [x] Фактические входы изучены (variants/template + parser-bank + staging).
- [x] Спека записана: формы входа/выхода, таблица маппинга, gaps/manifest/статусы, список расхождений.
- Код репозитория не изменён.
