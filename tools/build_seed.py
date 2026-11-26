#!/usr/bin/env python3
"""Собирает server/seed/fipi-bank-data.js из классифицированных заданий,
текстов и файла ответов.

Особенности формата банка:
- instruction содержит и вопрос, и содержимое задания -> делим на
  instruction (вопрос) и body (интерактивная часть).
- Задания на соответствие (n=8, n=22) -> matching {left,right}.
"""
import json, re, html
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
        if line:
            rec = json.loads(line)
            answers[rec['id']] = rec.get('answer', '')

notes = {}
notes_path = TOOLS / 'fipi-bank-notes.md'
if notes_path.exists():
    for line in notes_path.read_text(encoding='utf-8').splitlines():
        m = re.match(r'^([0-9A-Fa-f]{6})\s*\|\s*\d+\s*\|\s*[^|]*\|\s*(.+)$', line.strip())
        if m:
            notes[m.group(1).upper()] = m.group(2).strip()

def clean(text):
    text = re.sub(r'<br\s*/?>', '\n', text)
    text = re.sub(r'</p>', '\n', text)
    text = re.sub(r'<[^>]+>', '', text)
    text = html.unescape(text)
    text = text.replace('\xa0', ' ')
    text = re.sub(r'[ \t]+\n', '\n', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()

# ---------- разбор «столбцов» соответствия ----------
LEFT_MARK = re.compile(r'^\s*([А-ЯЁA-Z]{1,2})\)\s*$')
RIGHT_MARK = re.compile(r'^\s*(\d{1,2})\)\s*$')

def split_columns(text):
    """Текст вида 'ЗАГОЛОВОК1 ЗАГОЛОВОК2\\nА)\\nitem\\nБ)\\nitem...\\n1)\\nitem...'
    -> (left_items, right_items) или None."""
    lines = [l.strip() for l in text.split('\n')]
    # найти первый маркер А) и первый маркер 1)
    ai = next((i for i, l in enumerate(lines) if LEFT_MARK.match(l)), None)
    ri = next((i for i, l in enumerate(lines) if RIGHT_MARK.match(l) and int(RIGHT_MARK.match(l).group(1)) == 1), None)
    if ai is None or ri is None or ri <= ai:
        return None
    # граница: последний левый маркер перед ri
    left_marks = [(i, LEFT_MARK.match(l).group(1)) for i, l in enumerate(lines[:ri]) if LEFT_MARK.match(l)]
    if not left_marks:
        return None
    left, right = [], []
    for j, (i, letter) in enumerate(left_marks):
        end = left_marks[j + 1][0] if j + 1 < len(left_marks) else ri
        item = ' '.join(x for x in lines[i + 1:end] if x)
        left.append(item.strip())
    rmarks = [(i, int(RIGHT_MARK.match(l).group(1))) for i, l in enumerate(lines[ri:], start=ri) if RIGHT_MARK.match(l)]
    for j, (i, num) in enumerate(rmarks):
        end = rmarks[j + 1][0] if j + 1 < len(rmarks) else len(lines)
        item = ' '.join(x for x in lines[i + 1:end] if x and not x.startswith('Запишите'))
        right.append(item.strip())
    # отрезать хвост 'Запишите в таблицу...'
    right = [re.sub(r'Запишите в таблицу.*', '', r, flags=re.S).strip() for r in right]
    return [x for x in left if x], [x for x in right if x]

def paras(text):
    return [p.strip() for p in re.split(r'\n\s*\n', text) if p.strip()]

CONTENT_LINE = re.compile(r'^\s*(?:\d{1,2}\)|[А-ЯЁA-Z]\)|\(\d{1,2}\)|\(не\))', re.I | re.M)

def split_instruction(text, n):
    """Делит текст задания на (вопрос, содержимое)."""
    ps = paras(text)
    if n == 27 or len(ps) <= 2:
        return text, ''
    # ищем параграф, начинающий содержимое: строка с маркером варианта/предложения
    for i in range(1, len(ps)):
        if CONTENT_LINE.search(ps[i]):
            return '\n\n'.join(ps[:i]), '\n\n'.join(ps[i:])
    # нет маркеров: вопрос — первые два абзаца (после head), остальное — содержимое
    if len(ps) >= 3:
        return '\n\n'.join(ps[:2]), '\n\n'.join(ps[2:])
    return text, ''

def merge_numbered(text):
    """' 1)\\n\\nтекст' -> '1) текст' — номер варианта на той же строке."""
    text = re.sub(r'(?m)^(\s*\d{1,2}\))\s*\n\s*\n', r'\1 ', text)
    text = re.sub(r'(?m)^(\s*\d{1,2}\))\s*\n(?!\s*\d)', r'\1 ', text)
    return text

# ---------- matching для n=22 «расстановка терминов» ----------
def terms_matching(t, src):
    """instruction: текст с (А)___(Б)___...; tbody: список терминов 1)-9)."""
    tb = clean(t.get('tbody') or '')
    # список терминов: строки '1)'..'9)' с текстом следом
    terms = []
    tlines = tb.split('\n')
    ti = [(i, re.match(r'^\s*(\d{1,2})\)\s*(.*)$', l)) for i, l in enumerate(tlines)]
    ti = [(i, m) for i, m in ti if m]
    for j, (i, m) in enumerate(ti):
        end = ti[j + 1][0] if j + 1 < len(ti) else len(tlines)
        parts = [m.group(2)] if m.group(2).strip() else []
        parts += [x for x in tlines[i + 1:end] if x and not x.startswith('Запишите') and not re.match(r'^[А-ЯЁA-Z]( [А-ЯЁA-Z])+$', x)]
        item = ' '.join(parts)
        item = re.sub(r'Запишите в таблицу.*', '', item, flags=re.S).strip()
        if item:
            terms.append(item)
    # вытащить описания А-Д из instruction
    marks = list(re.finditer(r'\(([А-ЯЁA-Z]{1,4})\)_+', src))
    left = []
    for j, m in enumerate(marks):
        seg = src[m.end(): marks[j + 1].start() if j + 1 < len(marks) else len(src)]
        q = re.search(r'«[^»]+»', seg)
        if q:
            left.append(q.group(0))
            continue
        seg = re.sub(r'[_\s]+', ' ', seg)
        seg = re.split(r'Запишите в таблицу|\s+и\s+|\s+–\s+|\s+\(', seg)[0]
        seg = re.sub(r'\s+', ' ', seg).strip(' ,;:«»()')
        left.append(seg[:90].strip())
    if len(left) < 2 or len(terms) < 4:
        return None, src
    return {'leftTitle': 'Пропуски', 'rightTitle': 'Термины', 'left': left[:4], 'right': terms}, src

# ---------- passages ----------
passage_keys = {}
passages = []
for t in classified:
    h = t.get('passage_hash')
    if not h or h not in passages_raw or h in passage_keys:
        continue
    key = f'p-fipi-bank-{h}'
    passage_keys[h] = key
    body = clean(passages_raw[h])
    am = re.search(r'\(По\s+([^*()\n]{3,80})\)', body)
    author = am.group(1).strip().rstrip('.*') if am else ''
    title = re.sub(r'\s+', ' ', re.sub(r'\(\d+\)\s*', '', body)).strip()[:60]
    if author:
        title = author.split('–')[0].split('—')[0].strip() + ' · ' + title[:30]
    passages.append({
        'seedKey': key,
        'title': 'Банк ФИПИ · ' + title.rstrip(' ,.;:—-') + '…',
        'source': 'ФИПИ, открытый банк заданий',
        'body': body,
    })

def passage_title(h):
    for p in passages:
        if p['seedKey'] == f'p-fipi-bank-{h}':
            return p['title']
    return 'Текст'

# ---------- tasks ----------
tasks = []
groups = {}
MATCH_TITLES = {
    8: ('Грамматические ошибки', 'Предложения'),
    22: ('Предложения', 'Средства выразительности'),
}
for t in classified:
    bid = t['bank_id']
    key = f't-fipi-bank-{bid}'
    n = t['n']
    h = t.get('passage_hash')
    pkey = passage_keys.get(h)
    if pkey:
        groups.setdefault(h, []).append(key)

    src = clean(t.get('instruction') or t.get('body') or '')
    tb = clean(t.get('tbody') or '')
    matching = None
    body = ''

    if tb:
        cols = split_columns(tb)
        if n == 22 and t.get('answer_kind') == 'Расстановка терминов':
            matching, _ = terms_matching(t, src)
            instr = src
        elif cols and n in (8, 22):
            lt, rt = MATCH_TITLES.get(n, ('', ''))
            matching = {'leftTitle': lt, 'rightTitle': rt, 'left': cols[0], 'right': cols[1]}
            # вопрос — часть instruction до заголовков колонок
            q = re.split(r'ПРЕДЛОЖЕНИЯ|ГРАММАТИЧЕСКИЕ|Список терминов|ИЗОБРАЗИТЕЛЬНО', src)[0].strip()
            instr = q or src
        else:
            instr, body = split_instruction(src, n)
            body = merge_numbered(tb) or body
    elif n == 22 and t.get('answer_kind') == 'Расстановка терминов':
        matching, _ = terms_matching(t, src)
        instr = src
    elif n == 22:
        # литературное соответствие внутри instruction:
        # блок от строки заголовков колонок до 'Запишите в таблицу'
        hi = src.find('ПРЕДЛОЖЕНИЯ')
        ti = src.find('Запишите в таблицу')
        cols = None
        if hi > 0 and ti > hi:
            cols = split_columns(src[hi:ti])
        if cols:
            matching = {'leftTitle': 'Предложения', 'rightTitle': 'Средства выразительности', 'left': cols[0], 'right': cols[1]}
            instr = src[:hi].strip()
        else:
            instr, body = split_instruction(src, n)
    else:
        instr, body = split_instruction(src, n)
        body = merge_numbered(body)

    if matching:
        body = ''
    tasks.append({
        'seedKey': key,
        'n': n,
        'type': 'fipi',
        'difficulty': 2,
        'instruction': instr,
        'body': body,
        'passage': pkey,
        'answer': answers.get(bid, ''),
        'answerType': t.get('answerType') or 'digits',
        'matching': matching,
        'hints': [],
        'rules': [],
        'explanation': notes.get(bid.upper(), ''),
        'source': 'ФИПИ, открытый банк заданий',
        'visibility': 'public',
    })

# ---------- variants ----------
variants = []
for h, keys in sorted(groups.items()):
    if len(keys) < 3:
        continue
    title = passage_title(h).replace('Банк ФИПИ · ', '')
    variants.append({
        'seedKey': f'v-fipi-bank-{h}',
        'title': 'Банк ФИПИ · ' + title,
        'description': 'Задания открытого банка ФИПИ к одному тексту.',
        'kind': 'training',
        'n': 1,
        'tasks': keys,
        'settings': {'timeLimit': 0, 'allowHints': True, 'allowRules': True, 'showTable': True},
    })

def js(obj):
    return json.dumps(obj, ensure_ascii=False, indent=1)

out = []
out.append('// Сгенерировано tools/build_seed.py из открытого банка ФИПИ. Не редактировать вручную.')
out.append(f'export const passages = {js(passages)};')
out.append(f'export const tasks = {js(tasks)};')
out.append(f'export const variants = {js(variants)};')
(ROOT / 'server/seed/fipi-bank-data.js').write_text('\n'.join(out) + '\n', encoding='utf-8')

mtasks = sum(1 for t in tasks if t.get('matching'))
print(f'passages={len(passages)} tasks={len(tasks)} variants={len(variants)} answered={sum(1 for t in tasks if t["answer"])} matching={mtasks}')
