#!/usr/bin/env python3
"""Добавление ответов к заданиям.

Использование:
  python3 tools/add_answers.py answers.json
где answers.json = {"BANK_ID": "ответ", ...} или [{"id": "...", "answer": "..."}]
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CLS = json.loads((ROOT / 'fipi-bank-classified.json').read_text(encoding='utf-8'))
IDS = {t['bank_id'] for t in CLS}
OUT = ROOT / 'fipi-bank-answers.jsonl'

data = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
if isinstance(data, dict):
    items = [{'id': k, 'answer': v} for k, v in data.items()]
else:
    items = data

existing = {}
if OUT.exists():
    for ln in OUT.read_text(encoding='utf-8').splitlines():
        if ln.strip():
            r = json.loads(ln)
            existing[r['id']] = r

added = updated = skipped = 0
for it in items:
    i = it.get('id') or it.get('bank_id')
    if i not in IDS:
        print(f'!! неизвестный id {i}')
        skipped += 1
        continue
    rec = {'id': i, 'answer': str(it['answer'])}
    if it.get('answer2'):
        rec['answer2'] = str(it['answer2'])
    if i in existing:
        existing[i] = rec
        updated += 1
    else:
        existing[i] = rec
        added += 1

with OUT.open('w', encoding='utf-8') as f:
    for i in sorted(existing):
        f.write(json.dumps(existing[i], ensure_ascii=False) + '\n')
print(f'добавлено: {added}, обновлено: {updated}, пропущено: {skipped}, всего: {len(existing)}')
