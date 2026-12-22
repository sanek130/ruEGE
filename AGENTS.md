# ruEGE — заметки для агентов

## Парсер вариантов КИМ

Конвейер `parser-bank → variants/ → staging/` описан в `docs/parser/README.md`.

```bash
python3 bank_adapter.py ege-fipi math-profil --nn 90   # банк → variants/matpro-90
python3 parse-variants.py matpro-90                    # variants → staging
python3 tests/test_parser_f1f3f4.py                    # регресс-тесты (без pytest)
npm run verify:staging                                 # схема task-full + структура
```

- `parse-variants.py` и `bank_adapter.py` лежат в корне — не перемещать
  (пути к `mega/`, `variants/`, `staging/`, `docs/gaps.md` считаются от расположения скрипта).
- `parser-bank/kpolyakov/` — LOCKED (лицензия): не импортировать в seed/variants сайта.
- `reshai`-дамп — пул по темам (~70–120 записей на n): `bank_adapter.py reshai
  <subject> --nn K` режет его на вариант (K-й представитель по полноте на номер;
  номера с пулом < K уходят в adapter_note → gaps).
- **Быстрый путь в продукт**: `node tools/bank-to-catalog.mjs` конвертирует
  parser-bank → `server/seed/src/parser-bank.json` (каталог читает его
  напрямую, без Mongo). Дедуп по sourceId/телу против new-bank.json.
  Каталог: russian 2073 (reshai-дубли уже в new-bank), informatics ~3348,
  math-profil ~1072. Задания драфтовые (examEligible=false).
- `ege-fipi informatics` (нет `kim_n`) идёт в каталог через карту topic→n в
  `bank-to-catalog.mjs`; вложения `parser-bank/attachments/informatics/<id>/`
  копируются в `public/bank/informatics/<id>/` — картинки инлайнятся в `body`
  markdown-изображениями, мелкие файлы (<200 КБ) ссылками, тяжёлые архивы
  пропускаются.
