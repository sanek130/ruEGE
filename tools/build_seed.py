#!/usr/bin/env python3
"""Собирает server/seed/fipi-bank-data.js из классифицированных заданий,
текстов и файла ответов."""
import json, re, html, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / 'tools'

tasks_raw = json.loads((TOOLS / 'fipi-bank-tasks.json').read_text(encoding='utf-8'))
classified = json.loads((TOOLS / 'fipi-bank-classified.json').read_text(encoding='utf-8'))
passages_raw = {p['hash']: p['body'] for p in tasks_raw['passages']}

answers = {}
ans_path = TOOLS / 'fipi-bank-answers.jsonl'
if ans_path.exists():
    for line in ans_path.read_text(encoding='utf-8').splitlines():
        line = line.strip()
        if not line:
            continue
        rec = json.loads(line)
        answers[rec['id']] = rec.get('answer', '')

# пояснения из fipi-bank-notes.md: строки вида "ID | n | answer | note"
notes = {}
notes_path = TOOLS / 'fipi-bank-notes.md'
if notes_path.exists():
    for line in notes_path.read_text(encoding='utf-8').splitlines():
        m = re.match(r'^([0-9A-Fa-f]{6})\s*\|\s*\d+\s*\|\s*[^|]*\|\s*(.+)$', line.strip())
        if m:
            notes[m.group(1).upper()] = m.group(2).strip()

def clean(text):
    # убираем остатки HTML-разметки дампов
    text = re.sub(r'<br\s*/?>', '\n', text)
    text = re.sub(r'</p>', '\n', text)
    text = re.sub(r'<[^>]+>', '', text)
    text = html.unescape(text)
    text = text.replace('\xa0', ' ')
    text = re.sub(r'[ \t]+\n', '\n', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()

passage_keys = {}
passages = []
for t in classified:
    h = t.get('passage_hash')
    if not h or h not in passages_raw:
        continue
    key = f'p-fipi-bank-{h}'
    if h in passage_keys:
        continue
    passage_keys[h] = key
    passages.append({
        'seedKey': key,
        'title': 'Текст открытого банка ФИПИ',
        'source': 'ФИПИ, открытый банк заданий',
        'body': clean(passages_raw[h]),
    })

tasks = []
groups = {}
for t in classified:
    bid = t['bank_id']
    key = f't-fipi-bank-{bid}'
    h = t.get('passage_hash')
    pkey = passage_keys.get(h)
    if pkey:
        groups.setdefault(h, []).append(key)
    tasks.append({
        'seedKey': key,
        'n': t['n'],
        'type': 'fipi',
        'difficulty': 2,
        'instruction': clean(t.get('instruction') or t.get('head') or ''),
        'body': clean(t.get('tbody') or t.get('body') or ''),
        'passage': pkey,
        'answer': answers.get(bid, ''),
        'answerType': t.get('answerType') or 'digits',
        'hints': [],
        'rules': [],
        'explanation': notes.get(bid.upper(), ''),
        'source': 'ФИПИ, открытый банк заданий',
        'visibility': 'public',
    })

variants = []
for h, keys in sorted(groups.items()):
    if len(keys) < 3:
        continue
    variants.append({
        'seedKey': f'v-fipi-bank-{h}',
        'title': 'Открытый банк ФИПИ · текст',
        'description': 'Задания открытого банка ФИПИ к одному тексту.',
        'kind': 'training',
        'n': 1,
        'tasks': keys,
        'settings': {'timeLimit': 0, 'allowHints': True, 'allowRules': True, 'showTable': True},
    })

def js(obj, indent=1):
    s = json.dumps(obj, ensure_ascii=False, indent=indent)
    return s

out = []
out.append('// Сгенерировано tools/build_seed.py из открытого банка ФИПИ. Не редактировать вручную.')
out.append(f'export const passages = {js(passages)};')
out.append(f'export const tasks = {js(tasks)};')
out.append(f'export const variants = {js(variants)};')
(ROOT / 'server/seed/fipi-bank-data.js').write_text('\n'.join(out) + '\n', encoding='utf-8')

print(f'passages={len(passages)} tasks={len(tasks)} variants={len(variants)} answered={sum(1 for t in tasks if t["answer"])}')
