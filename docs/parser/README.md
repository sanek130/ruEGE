# ruEGE — парсер вариантов КИМ

Парсер установлен в корень репозитория `~/Документы/ruEGE`
(клон github.com/sanek130/ruEGE). Исходные файлы и отчёты —
в `docs/parser/` (ТЗ, workspec, verify-report, review-report).

## Файлы

| Файл | Назначение |
|---|---|
| `parse-variants.py` | Ядро: `variants/<алиас>-NN/` → `staging/<subject>-NN/` (tasks по `mega/task-full.schema.json`, manifest v1, gaps.md) |
| `bank_adapter.py` | Адаптер: `parser-bank/*.jsonl` (ege-fipi / kpolyakov / reshai) → `variants/<алиас>-NN/variant.json` |
| `tests/test_parser_f1f3f4.py` | Регресс-тесты фиксов F1/F3/F4 (13 проверок) |
| `docs/parser/` | ТЗ, техзадание, отчёты верификации и ревью |

## Как запускать

Все команды — из корня репозитория:

```bash
cd ~/Документы/ruEGE

# 1. Адаптер: банк → variants/<alias>-NN/variant.json
python3 bank_adapter.py ege-fipi math-profil --nn 90   # matpro-90
python3 bank_adapter.py reshai russian     --nn 01    # rus-01
python3 bank_adapter.py kpolyakov math-profil --nn 90 # ВНИМАНИЕ: kpolyakov LOCKED

# 2. Парсер: variants/* → staging/<subject>-NN/
python3 parse-variants.py                # все варианты
python3 parse-variants.py matpro-90      # выборочно

# 3. Проверки
python3 tests/test_parser_f1f3f4.py      # регрессы (pytest НЕ нужен)
npm run verify:staging                   # схема + структура staging
```

Алиасы каталогов: `rus`→russian, `matpro`→math-profil, `matbak`→math-basic,
`inf`→informatics. NN = 01…99.

## Источники parser-bank (что реально работает)

| Источник | Предметы | Статус |
|---|---|---|
| `ege-fipi-enriched` | math-profil, informatics | ✅ math-profil: 19 номеров КИМ. informatics: у записей нет `kim_n` → адаптер даст 0 заданий |
| `reshai` | russian, informatics, bio/chem/geo/physics/english/chinese | ⚠️ дамп старый; по ~70 записей на каждый n → массовый карантин дублей (см. ниже) |
| `kpolyakov` | math-profil | 🔒 LOCKED — лицензия запрещает публикацию, не использовать для seed/variants сайта |

## Известные ограничения (проверено 2026-12-21)

- **reshai-дамп не ложится в контракт**: в `*.jsonl` много записей на один
  номер КИМ `n`, а `variant.json` ждёт одну запись на `(n, part)`.
  Парсер честно карантинит дубли → получается 27 скелетов + ~950
  importErrors. Для reshai нужен свой адаптер, режущий банк на варианты
  (например по полю url/год), либо ручная сборка variant.json.
- **ege-fipi informatics**: поле `kim_n` отсутствует (только topic) —
  `bank_adapter.py ege-fipi informatics` выдаёт 0 записей. Нужна привязка
  тема→номер КИМ или другой источник.
- **math-basic**: источника нет вообще (в parser-bank только
  math-profil/informatics/russian/…).
- Локальный фикс 2026-12-21: `bank_adapter.py` больше не падает на
  `n: NaN` в reshai-jsonl (такие записи пропускаются).

## Конвейер

```
parser-bank/*.jsonl ──bank_adapter.py──▶ variants/<алиас>-NN/variant.json
                                              │
                                       parse-variants.py
                                              ▼
                              staging/<subject>-NN/{tasks/,manifest.json,data/,media/}
                                              + docs/gaps.md
```

Проверенный прогон: `matpro-90` → 19 заданий, 0 critical, схема валидна
(`npm run verify:staging` → «Проверка staging пройдена»).
