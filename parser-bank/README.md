# parser_ege_v2 — выходные данные для ruEGE

Собрано: русский, профильная математика, информатика. Манифест покрытия — `manifest.json`.

## Структура

```
out/
  manifest.json                  — сводка по источникам/предметам
  ege-fipi-enriched/             — ege-fipi.ru, jsonl, 100% ответы+решения
    math-profil-math-p1.jsonl    — 673 задания, kim_n 1-12, kim_part=1
    math-profil-math-p2.jsonl    — 475 заданий, kim_n 13-19, kim_part=2
    informatics-informatics.jsonl— 2475 заданий (topic, без номера КИМ)
  attachments/<src>/<task_id>/   — скачанные файлы заданий ege-fipi (1215 шт,
                                   0 ошибок); paths также в поле files_local
  kpolyakov/                     — банк Полякова (нумерация КИМ 1-27)
    kpolyakov-index.jsonl        — плоский индекс всех записей
    <task>/entry-<N>.json        — задание: statement, files[], solution_code,
                                   answer(s), run-лог
    _files/                      — 1409 файлов данных из *data.zip архивов
    files-manifest.json          — entry -> локальные файлы
  reshai/                        — старый дамп reshai.online (сайт мёртв)
    russian.jsonl                — 973
    informatics.jsonl            — 971 (есть поле n = номер КИМ)
    + biology/chemistry/english/geography/physics/chinese
```

## Источники и поля

- **ege-fipi jsonl**: `id, url, topic, kim_n, kim_part, kim_n_confidence
  (="inferred-2026" — привязка тема→номер выведена из структуры КИМ,
  не официальная), condition_text, solution_text, answer, kes,
  answer_type, files (url), files_local (локальные пути), subject`.
- **kpolyakov entry**: `task, entry, statement (полный текст с вопросами),
  files (имена -> _files/), solution_file, solution_code, solution_lang,
  answer, answers{19,20,21} для группы 19-21, answer_source
  (run_py | computed_words), run{ok,answer,stderr_tail}, header`.
- **reshai jsonl**: `n, topic, task_text, answer, explanation, options,
  common_text, fipi_id, url`.
- **ruEGE seed** (`~/Документы/ruEGE/server/seed/src/new-bank.json`):
  русский — 2073 заданий n1-27, 151 текст (passages), 66 вариантов,
  answerStatus ok=1981/pending=92; answers также в answers.json,
  solved.json, solved-answers.json.

## Известные пробелы (честные, не ошибки парсинга)

- kpolyakov task 3 (199 записей, .xls-базы данных) и task 18 (245, .xls
  робот) — решений-кода в архиве нет, ответы не вычислены. Файлы есть.
- kpolyakov task 22 — только 13/200 ответов (15 .py на 200 записей).
- kpolyakov 23graph (98), 7-v (80), 9-2 (89) — без решений в архиве.
- kpolyakov 19-21 — 58/118 прогонов дали ответы (game-DP тяжёлые,
  timeout 20c); у 65 записей вообще нет .py-решения.
- kpolyakov task 10 — 289/321 ответов вычислены подсчётом слов
  (answer_source=computed_words, приблизительно: сноски не исключались).
- 9 файлов данных не нашлись в zip (27-168/169/170.txt вложены в
  27-dp-data.zip иначе, k7-m5/6/7.txt отсутствуют, http.txt/list.* —
  шум regex).
- ege-fipi informatics: 2 задания без ответа (EGEINF1F25B2, EGEINF7F1EAA).
- reshai — старый дамп (нумерация может отличаться от КИМ-2026).
- Профильная математика: ТОЛЬКО ege-fipi (1148); базовой математики нет.
- Лицензия Полякова: некоммерческое использование с указанием авторства,
  без перепубликации.

## ВАЖНО: замок на данных Полякова

`kpolyakov/` — ЛОКНУТО (см. `kpolyakov/LOCKED.json`, `enabled:false`
в manifest.json). Лицензия К.Ю. Полякова запрещает публикацию
материалов. Данные лежат в репо как внутренний склад, но НЕ должны
попадать в seed/variants сайта. Снимать замок — только после
письменного согласия автора.
