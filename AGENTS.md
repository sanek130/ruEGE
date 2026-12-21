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
- `reshai`-дамп даёт дубли по n → карантин; для русскому/информатике нужен
  отдельный адаптер или ручная сборка variant.json.
- `ege-fipi informatics` не работает: нет `kim_n` в jsonl.
