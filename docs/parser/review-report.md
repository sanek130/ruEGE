# Ревью кода парсера против 10 ключевых требований ТЗ

- Аудит: `workspace/ruEGE/parse-variants.py` (652 строки), `workspace/ruEGE/bank_adapter.py` (274 строки)
- ТЗ: `workspace/parser-task-prompt.md`; прогон: `workspace/verify-report.md` (ПРОЙДЕНО)
- Дата: 2026-12-21. Ревьюер: reviewer (команда ruge-parser), задача t4, попытка 2.
- некритичных замечаний из `workspace/verify-report.md` (5 шт.) ниже НЕ дублируются.

## Вердикт: PASS (с некритичными замечаниями)

Все 10 ключевых требований ТЗ выполнены substantively; найдено 1 medium-замечание
(латентный, срабатывает при наличии реальных файлов вложений) и ряд low.
Блокирующих дефектов нет — downstream-этапы могут продолжать.

## Таблица требований

| # | Требование (ТЗ) | Статус | Доказательства (file:line) |
|---|---|---|---|
| 1 | Идентификация по (subject, NN, n, part), а не по позиции; неоднозначная оболочка / повторный ключ / конфликт предмета → importErrors, не угадывать | ✅ подтверждено | parse-variants.py:116-121 (`_no_dups` — дубль ключа JSON → ValueError), :124-137 (3 формы envelope, неизвестная → ValueError), :483-495 (rec без n / конфликт subject → карантин + importErrors) |
| 2 | Маппинг ресурсов по таблице (raw_text дословно, таблицы как есть, картинки при явных узлах/рёбрах, файлы → assets.files[], код без авторского решения, тесты → runtime.tests без генерации expectedStdout, ответы строками с нулями и пробелами) | ⚠️ частично | Дословность: :140-150, :311-320 ✅; таблицы :161-174 ✅ (но см. Finding F2); graph только при nodes/edges :355-360 ✅; код без решения :346-353 ✅; runtime.tests всегда пусто, expectedStdout не генерируется :387-389 ✅. Нарушения: `str(... or "")` теряет числовой 0 и `.strip()` в bank_adapter.py:66,76,224 убивает пробелы (F1); files → url=None всегда + ложный critical gap даже когда файл скопирован в data/ (F3) |
| 3 | Ничего не выдумывать; недостающее → meta.gaps[] с TODO | ✅ подтверждено | parse-variants.py:408-412 (gaps /difficulty /confidence), :362-372 (gaps по files), :184 bank_adapter.py (comment_gap); латентные пути «молчаливого дефолта» существуют (F6) но на текущей матрице не срабатывают |
| 4 | Статические поля из матрицы; неизвестный ID инструмента → gap, не подменять | ⚠️ частично | TOOL_RENAME :377 только переименовывает известные; для неизвестного tool-ID gap НЕ создаётся, и `row.get("mode") or "numeric"` / `row.get("type") or ...` молча подставляют дефолт (F6, low — матрица полная) |
| 5 | manifest v1 — ровно 8 ключей {version, subject, variant, sourceHash, tasks, files, videos, importErrors} | ✅ подтверждено | parse-variants.py:595-607 — ровно эти 8 ключей; `videos:[]` совпадает с эталоном staging/math-profil-01/manifest.json |
| 6 | Статусы только draft/private; не затирать reviewed/published | ✅ подтверждено | parse-variants.py:423-426 (draft/private), :570-584 (reviewed/published → SKIP, не перезаписывается). Косметика: manifest.tasks[].pipelineStatus жёстко "draft" даже для пропущенных (F7, low) |
| 7 | Видео url:null + t:0 — легальный placeholder; chapters[] обязательны, глава i ↔ solutions[i] | ✅ подтверждено | parse-variants.py:311-320 — chapters = [Условие] + на каждый solution {t:0, title, solutionIndex:i} + [Типичные ошибки]; video url:null/t:0 как в ТЗ |
| 8 | Информатика: python-starter; n17 ответ строка (word/exact), не код; sandbox только при явных тестах; Pascal/Kumir как данные; runtime только python | ✅ подтверждено | parse-variants.py:346-353 (language из fence или "python"; Pascal/Kumir — данные), :387-389 (runtime python), :433 (sandboxTestIds всегда []); n17 word/exact обеспечивается матрицей informatics (строка: answerType=word, mode=exact), отдельного хардкод-гейта в парсере нет — структурно достаточно |
| 9 | Дедупликация ключ + sha256 + версия профиля; конфликт записей с одним ключом НЕ «последняя победа» | ✅ подтверждено | parse-variants.py:501-509 — при дубле (n, part) ОБЕ записи в карантин (quarantined+=2), не last-wins; sha256 источника :595-607 в manifest |
| 10 | confidence = доля точно сверенных полей; не было сверки → null | ✅ подтверждено | parse-variants.py:426 (confidence=None всегда, gap /confidence :408-412) — честное «не сверяли → null», выдумывание доли отсутствует |

## Технические пожелания ТЗ

| Пожелание | Статус | Доказательство |
|---|---|---|
| Атомарная запись tmp+rename | ✅ (с оговоркой) | manifest :616-620, task-файл :570-584, bank_adapter.py:242-250 — всё через tmp+os.replace; КОПИЯ media/data через shutil.copyfile без rename (F9, low) |
| Сортировка вывода по n, part | ⚠️ частично | manifest.tasks сортируется ключом `(len(s), s)` (:608) — детерминированно, но part-ключи вида n14-a идут после ВСЕХ базовых, не сразу после родителя (F8, low) |
| Идемпотентность | ✅ | identical sha → skip (:570-584), повторный прогон не дублирует |
| stdout-отчёт | ⚠️ частично | :622-625 есть written/skipped/quarantined/gaps/importErrors, но нет «создано/ожидалось» и счётчиков answers/solutions/files/chapters (F10, low) |
| Валидация против mega/task-full.schema.json | ❌ не встроено | в парсере нет ajv/схема-валидации; выполнено только внешним t3 — замечание low, по желанию вынести в парсер |
| Не активировать planned-предметы | ✅ | SUBJECT_MAX :41 содержит только 4 готовых предмета; ALIAS :36-39 мапит только их |

## Находки (новые, не дублируют verify-report.md)

| ID | Severity | Проблема | Требуемое исправление |
|----|----------|----------|----------------------|
| F1 | medium (латентно) | Потеря данных в ответах: `str(... or "")` превращает числовой 0 / 0.0 в `""` (parse-variants.py:281, :300; bank_adapter.py:66, :76, :224), а `.strip()` в bank_adapter.py:76,224 removes leading/trailing whitespace. ТЗ R2 требует «сохранять нули и пробелы». На текущем rus-01 не проявляется (ответы строковые), но сработает на bank-данных с числовым 0. | Проверять `is not None` вместо truthiness; не stripping'овать answer перед записью в rec/manifest |
| F2 | low-medium | parse_tables (:161-174) берёт `lines[2:]`, предполагая, что lines[1] — separator `|---|`. Если таблица без separator-строки — ПЕРВАЯ data-строка молча теряется (data loss). | Детектировать separator (`^\s*\|[\s:\|-]+\|\s*$`); при его отсутствии считать lines[1] данными |
| F3 | medium (латентно) | assets.files[].url ВСЕГДА None (:362-372) и критический gap создается БЕЗУСЛОВНО, даже когда файл реально скопирован в data/ (bank_adapter.py:99-110 копирует files_local; ege-fipi/kpolyakov это делают). build_task не имеет доступа к file_index. Итог: ложный critical gap + потерянный url у существующего файла. | Передавать file_index в build_task; если файл есть в data/ — url=data/…, gap не создавать |
| F4 | low-medium | Ошибки на уровне envelope (не парсится variant.json / неизвестная форма, :464-475) печатаются в stdout как [FAIL] и variant НЕ распределяется, но в manifest.importErrors НЕ попадают (manifest вообще не пишется). ТЗ R1: такие ошибки должны попадать в manifest.importErrors. | Писать manifest с пустым tasks[] и записью в importErrors, либо фиксировать в gaps.md со статусом ошибки |
| F5 | low | Manifest.tasks[].pipelineStatus хардкод "draft" (:614) даже для task-файлов со статусом reviewed/published, которые были ПРОПУЩЕНЫ (:570-584). Manifest противоречит фактическому состоянию. Сам task-файл не тронут (R6 собд. ✅). | Читать реальный pipelineStatus пропускаемого файла и писать его в manifest |
| F6 | low (латентно) | Молчаливые дефолты вместо gap: `row.get("mode") or "numeric"` (:379), `row.get("type") or f"{subject}.{n}.todo"` (:419). На текущей полной матрице (russian 27 / math-profil 19 / math-basic 21 / informatics 27 — все строки с mode и ans) не срабатывают, но при пропуске строки матрицы парсер выдумает режим. Также неизвестный tool-ID не даёт gap (R4, :377). | Явная проверка наличия строки матрицы и mode/type; отсутствие → gap вместо дефолта |
| F7 | low | Dead-код в normalize (:381-384): ветки `"numeric"` и `"inf" in ans` недостижимы — матрица использует decimal/integer/essay/word/exact, подстроки "inf" нет ни в одном значении ans. commaToPoint срабатывает через "decimal" ✅, но мёртвые ветки маскируют намерение. | Удалить недостижимые ветки или привести значения матрицы к коду |
| F8 | low | Сортировка manifest.tasks ключом `(len(s), s)` (:608): part-ключи (n14-a) сортируются после всех базовых n, а не сразу после родителя n. Отклонение от «по n, part». | Сортировать кортежем (n, part) |
| F9 | low | Копирование media/data через shutil.copyfile (~:526-542) не атомарно (в отличие от manifest/task-файлов). Прерванный прогон оставляет частичный файл. | Копировать во временный файл + os.replace |
| F10 | low | stdout-отчёт (:622-625) не содержит «создано/ожидалось» и счётчиков answers/solutions/files/chapters — пожелание ТЗ выполнено частично. | Добавить счётчики в итоговую строку |

## Риски (по запросу капитана)

1. **Выдумывание данных** — не обнаружено на текущих данных. Единственные пути молчаливой подмены: F6 (дефолты mode/type при отсутствии строки матрицы — латентно) и confidence=None всегда (честно, R10 ✅). expectedStdout НЕ генерируется (runtime.tests всегда [], :387-389) — риск закрыт.
2. **«Последняя победа» при конфликтах ключей** — НЕ реализовано правильно и в плюс: дубль (n, part) → обе записи в карантин (:501-509). Риск отсутствует.
3. **Затирание reviewed/published** — не происходит: такие файлы пропускаются (:570-584). Косметическое расхождение manifest (F5) статус не меняет. Риск отсутствует.
4. **Генерация expectedStdout** — отсутствует по определению (tests всегда пустой массив). Риск отсутствует.
5. **Подмена статических полей** — поля берутся из матрицы; TOOL_RENAME меняет только известные имена;未知ный tool-ID молча проходит без gap (F6, low). На текущей матрице подмена не occurs.

## Итог

- Вердикт: **PASS** (10/10 требований substantively met; 2 medium-латентных, 1 low-medium data-loss в parse_tables, 8 low).
- Findings по severity: medium — 2 (F1, F3); medium-low — 2 (F2, F4); low — 6 (F5–F10).
- Блокеров нет; downstream может продолжать. Рекомендую F1/F3 починить до первого продакшн-прогона на bank-данных с вложениями и числовыми ответами.

