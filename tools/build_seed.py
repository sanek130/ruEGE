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
            answers[rec['id']] = rec

notes = {}
notes_path = TOOLS / 'fipi-bank-notes.md'
if notes_path.exists():
    for line in notes_path.read_text(encoding='utf-8').splitlines():
        m = re.match(r'^([0-9A-Fa-f]{6})\s*\|\s*\d+\s*\|\s*[^|]*\|\s*(.+)$', line.strip())
        if m:
            notes[m.group(1).upper()] = m.group(2).strip()

# Битые/чужие записи банка: E1F55D — задание на НЕ/НИ старого формата,
# в классификаторе ошибочно попало в n=2.
SKIP_IDS = {'E1F55D'}
# Ответы задания 4, исправленные по орфоэпическому списку ФИПИ.
N4_ANSWER_OVERRIDES = {
    'EFFBAA': '15',
    'e3F954': '1245',
    'e47c9F': '124',
    'E5DF39': '124',
}
# Ответы задания 7 (грамматические нормы) — в открытом банке ФИПИ ключей нет,
# исправленная форма слова собрана по нормам употребления (раздел 3.5).
N7_ANSWER_OVERRIDES = {
    '2A3746': 'семьюстами', '247443': 'вафель', '5D5744': 'две',
    'ED6747': 'приобретя', 'F23DF9': 'соусы', 'BCCEFC': 'двумястами',
    '2F7CFF': 'восьмисотый', 'D754F9': 'блюдец', 'AA8707': 'пятьюстами',
    'A4cB01': 'печёт', 'BE9871': 'восьмисотый', '1F3478': 'положил',
    'AE0374': 'повидлом', 'CA147A': 'соусы', 'c88373': 'спалён',
    '944170': 'повара', '32E17B': 'восьмисот', 'E60EB4': 'ихних',
    'B1C91E': 'лягте', '187C1A': 'приобретя', '2B1518': 'ананасы',
    'D05218': 'яблок', '56EC13': 'знамени', 'A42414': 'наиболее',
    '98BE1B': 'солдат', '617D1E': 'громче', 'F26529': 'красивее',
    '41D6D8': 'угрюм', 'C542DC': 'времени', 'F43551': 'повидла',
    'FE285C': 'лягте', 'B95F57': 'выше', '18355B': 'плеч',
    '5C0D5E': 'полутораста', '99D255': 'пятидесяти', '6C3050': 'звучнее',
    '69CA59': 'стами', '848e52': 'адреса', '4B38A8': 'двух',
    '729EAA': 'ботинок', 'A704Ae': 'обоих', 'FB76CB': 'сапог',
    '74EFC9': 'шестьюстами', '20ECC0': 'бухгалтеры', '86D4CC': 'повара',
    '730999': 'шестисот', 'D8BE94': 'сожгший', '93AE9E': 'длинней',
    '3F1F92': 'пятистах', '0BB6E7': 'спелые', '09D8E7': 'двух',
    '7D35EA': 'решительнее', 'B3DAe9': 'двум', '2850E4': 'моложе',
    'DD4AE3': 'испечёт', 'E97CE0': 'яблок', 'ECF2E7': 'шкафу',
    'E7D8E1': 'стах', '3282E5': 'пятисотый', 'F5ED6D': 'сапога',
    '2BD565': 'звучный', '84916e': 'восьмью', 'F05133': 'две',
    '7C773B': 'полуторастами', '27713B': 'выигранный', '2AD233': 'торты',
    '810334': 'шестисот', 'F61987': 'платьев', '521887': 'угрюм',
    '5CFD83': 'трёхстах', 'A7C780': 'их',
}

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

ROW_MARK = re.compile(r'^\s*(\d{1,2})\)\s*(.*)$')
TAIL_BOILER = re.compile(
    r'^\s*(?:Запишите в таблицу|Не забудьте перенести|Для ответа на это задание|'
    r'Сочинение пишите|Объём сочинения|Работа, написанная|При выполнении|'
    r'Часть\s+\d)', re.I)


def format_numbered(tb):
    """'1) \\n\\nтекст1\\n\\nтекст2\\n2) \\n\\nтекст3' -> '1) текст1 текст2\\n2) текст3'.
    Строки служебных примечаний («Запишите в таблицу...» и т.п.) отбрасываются."""
    items = []
    cur = None
    for raw in tb.split('\n'):
        m = ROW_MARK.match(raw)
        if m:
            if cur is not None:
                items.append(cur)
            cur = [m.group(1), m.group(2).strip()]
        elif cur is not None:
            s = raw.strip()
            if s and not TAIL_BOILER.match(s):
                cur.append(s)
    if cur is not None:
        items.append(cur)
    if not items:
        return ''
    out = []
    for num, *parts in items:
        text = ' '.join(p for p in parts if p).strip()
        text = re.sub(r'\s+', ' ', text)
        if text:
            out.append(f'{num}) {text}')
    return '\n'.join(out)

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
        seg = re.sub(r'[_\s]+', ' ', seg).strip()
        m2 = re.match(r'^\(([^()]*)\)', seg)
        if m2:
            cand = m2.group(1)
        else:
            cand = re.split(r'\s+и\s+|\s+–\s+', seg)[0]
        cand = re.sub(r'\s+', ' ', cand).strip(' ,;:«»()')
        if len(cand) < 3:
            # нет текста после пропуска — берём описание перед ним
            pre = src[max(0, m.start() - 160):m.start()]
            pre = re.split(r'[.»]\s*|\n', pre)[-1]
            pre = re.sub(r'\s+', ' ', pre).strip(' ,;:–-')
            cand = pre[-70:].strip()
        left.append(cand[:90].strip())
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

passage_bodies = {p['seedKey']: p['body'] for p in passages}

# ---------- задание 1: видимый пропуск в тексте ----------
def _paragraph_spans(body):
    spans = []
    start = 0
    for m in re.finditer(r'\n\s*\n', body):
        spans.append((start, m.start()))
        start = m.end()
    spans.append((start, len(body)))
    out = []
    for a, b in spans:
        text = body[a:b].strip()
        if text:
            out.append((a, b, text))
    return out

def _target_span(body, instr):
    m = re.search(r'(первом|втором|третьем|четвёртом|пятом|шестом|последнем)\s*(?:\((\d{1,2})\))?\s+(предложении|абзаце|текста)', instr or '', re.I)
    if not m:
        return None
    word, num_s, unit = m.group(1).lower(), m.group(2), m.group(3).lower()
    num = int(num_s) if num_s else {'первом': 1, 'втором': 2, 'третьем': 3, 'четвёртом': 4, 'пятом': 5, 'шестом': 6, 'последнем': -1}[word]
    paras = _paragraph_spans(body)
    if unit.startswith('абзац') or unit == 'текста':
        usable = [p for p in paras if not re.match(r'^\(По\s', p[2])]
        if not usable:
            usable = paras
        if num == -1:
            p = usable[-1]
        else:
            p = usable[num - 1] if 0 < num <= len(usable) else None
        return (p[0], p[1]) if p else None
    # «предложение»: в банке часто одно предложение = абзац или пометка (1)(2)(3)
    for p in paras:
        if num_s and f'({num})' in p[2]:
            return (p[0], p[1])
    return None

def _blank_candidates(body):
    cands = set()
    for m in re.finditer(r'[ \t]+', body):
        a, b = m.span()
        prev = body[a - 1] if a else ''
        nxt = body[b] if b < len(body) else ''
        if b - a >= 2 and '\n' not in body[a:b]:
            cands.add((a, b)); continue
        if prev == '\n' and re.match(r'[а-яё]', nxt):
            cands.add((a, b)); continue
        if re.search(r'\(\d+\)$', body[:a]) and (re.match(r'[а-яё]', nxt) or nxt in ',.;:!?'):
            cands.add((a, b)); continue
        if nxt in ',.;:!?':
            cands.add((a, b))
    for m in re.finditer(r'\(\d+\)(?=,)', body):
        cands.add((m.end(), m.end()))
    return sorted(cands)

def _n2_headwords(body):
    heads = []
    for m in re.finditer(r'^\s*(\d{1,2})\)\s*([^\n.(]+)', body or '', re.M):
        heads.append((int(m.group(1)), re.sub(r'\s+', ' ', m.group(2)).strip()))
    return heads

def _n2_explanation(body, answer):
    heads = dict(_n2_headwords(body))
    nums = [int(x) for x in re.findall(r'\d', str(answer or ''))]
    words = [heads[n] for n in nums if n in heads]
    if not words:
        return ''
    return 'Значение слова в тексте совпадает со словарным у: ' + ', '.join(words) + '.'

def _udarenie_words(instr):
    paras = [p.strip() for p in re.split(r'\n\s*\n', instr or '') if p.strip()]
    if len(paras) < 6 or 'НЕВЕРНО выделена буква' not in paras[0]:
        return []
    return paras[1:]

def _n4_rows(body):
    rows = {}
    for m in re.finditer(r'^\s*(\d{1,2})\)\s*(.+?)\s*$', body or '', re.M):
        rows[int(m.group(1))] = m.group(2)
    return rows

def _n4_explanation(body, answer):
    rows = _n4_rows(body)
    nums = set(int(x) for x in re.findall(r'\d', str(answer or '')))
    ok = [rows[n] for n in sorted(rows) if n in nums]
    bad = [rows[n] for n in sorted(rows) if n not in nums]
    parts = []
    if ok:
        parts.append('Верно выделено ударение: ' + ', '.join(ok) + '.')
    if bad:
        parts.append('Неверно выделено: ' + ', '.join(bad) + '.')
    return ' '.join(parts)

def _paronim_split(instr):
    paras = [p.strip() for p in re.split(r'\n\s*\n', instr or '') if p.strip()]
    if not paras or 'НЕВЕРНО употреблено' not in paras[0]:
        return None, []
    sents = [' '.join(p.split()) for p in paras[1:] if p.strip()]
    return paras[0], sents

def _common_prefix(a, b):
    n = 0
    for x, y in zip(a, b):
        if x != y:
            break
        n += 1
    return n

def _paronim_explanation(body, answer):
    ans = str(answer or '').strip().lower()
    best = None
    for line in (body or '').split('\n'):
        for m in re.finditer(r'[А-ЯЁ]{2,}', line):
            w = m.group(0)
            pref = _common_prefix(w.lower(), ans)
            if best is None or pref > best[0]:
                best = (pref, w)
    if best and best[0] >= 4:
        return f'Неверно употреблён пароним «{best[1]}»; правильное слово — «{answer}».'
    return f'Исправьте лексическую ошибку: вместо неверно употреблённого паронима нужно записать «{answer}».'

def _lexnorm_explanation(instr, answer):
    ans = str(answer or '').strip()
    if 'исключив лишнее слово или выражение' in instr:
        return f'В предложении есть лишнее слово или выражение; его нужно исключить. Ответ: «{ans}».'
    if 'исключив лишнее слово' in instr:
        return f'В предложении есть лишнее слово, дублирующее смысл; его нужно исключить. Ответ: «{ans}».'
    if 'заменив неверно употреблённое' in instr:
        return f'Слово употреблено неверно; его нужно заменить нормативным вариантом. Ответ: «{ans}».'
    return f'Исправьте лексическую ошибку. Ответ: «{ans}».'

def _n9_explanation(instr, answer, answer_type):
    ans = str(answer or '').strip()
    kind = 'чередующейся' if 'чередующаяся' in (instr or '') else 'проверяемой'
    if answer_type == 'word':
        return (f'В одном из слов пропущена безударная {kind} гласная корня. '
                f'Правильное написание слова — «{ans}».')
    return (f'Номера строк, где во всех словах пропущена безударная {kind} '
            f'гласная корня: {ans}.')

def _punct_explanation(instr, answer):
    ans = str(answer or '').strip()
    if 'местоимен' in (instr or '') or 'повтор' in (instr or ''):
        return f'Предложение(я) {ans} связано с предыдущим при помощи личного местоимения и лексического повтора.'
    return f'Предложения {ans} содержат запятые, поставленные по одному и тому же правилу пунктуации.'

def _n13_explanation(instr, answer, answer_type):
    ans = str(answer or '').strip()
    mode = 'раздельно' if 'РАЗДЕЛЬНО' in (instr or '').upper() else 'слитно'
    if answer_type == 'word':
        return (f'НЕ с выделенным словом в этом предложении пишется {mode}. '
                f'Раскрытое слово — «{ans}».')
    return f'Номера предложений, где НЕ (НИ) с выделенным словом пишется {mode}: {ans}.'

def _gram_explanation(answer):
    ans = str(answer or '').strip()
    return (f'В одном из слов допущена ошибка в образовании формы слова. '
            f'Исправленная форма — «{ans}». Нормы: существительные, прилагательные, '
            f'числительные, местоимения и глаголы (см. теорию задания 7).')

def mark_blank(body, instr):
    if not body:
        return body, False
    cands = _blank_candidates(body)
    if not cands:
        return body, False
    scope = _target_span(body, instr)
    if len(cands) > 1 and scope:
        inside = [c for c in cands if scope[0] <= c[0] <= scope[1]]
        if inside:
            cands = inside
    a, b = cands[0]
    if a == b:
        return body[:a] + ' … ' + body[a:], True
    lead = (a == 0 or body[a - 1] == '\n')
    mark = '… ' if lead else ' … '
    return body[:a] + mark + body[b:].lstrip(' \t'), True

# ---------- tasks ----------
tasks = []
groups = {}
MATCH_TITLES = {
    8: ('Грамматические ошибки', 'Предложения'),
    22: ('Предложения', 'Средства выразительности'),
}
for t in classified:
    bid = t['bank_id']
    if bid in SKIP_IDS:
        continue
    key = f't-fipi-bank-{bid}'
    n = t['n']
    h = t.get('passage_hash')
    pkey = passage_keys.get(h)
    # kes:3.3.3 в n=6 — это задания «значение слова по словарной статье»,
    # а не лексические нормы; в задание 6 оставляем только leks-normy.
    if n == 6 and t.get('note') == 'kes:3.3.3':
        continue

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
            # src — уже только вопрос (содержимое ушло в tbody)
            instr = re.split(r'Запишите в таблицу', src, flags=re.S)[0].strip() or src
        else:
            instr, body = split_instruction(src, n)
            body = format_numbered(tb) or body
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
        instr = src
        body = format_numbered(tb)
        if not body and tb:
            instr, body = split_instruction(src, n)

    if matching:
        body = ''
    ans_rec = answers.get(bid) or {}
    task_n = ans_rec.get('n') or n
    answer = ans_rec.get('answer', '')
    answer_type = ans_rec.get('answerType') or t.get('answerType') or 'digits'
    if task_n == 7 and bid in N7_ANSWER_OVERRIDES:
        answer = N7_ANSWER_OVERRIDES[bid]
        answer_type = 'word'
    if task_n == 4 and bid in N4_ANSWER_OVERRIDES:
        answer = N4_ANSWER_OVERRIDES[bid]
        answer_type = 'digits'
    explanation = notes.get(bid.upper(), '')
    passage_ref = pkey
    if task_n == 2:
        if 'Запишите номера ответов' not in instr:
            instr = instr.rstrip() + ' Запишите номера ответов.'
        if not explanation and answer:
            explanation = _n2_explanation(body, answer)
    if task_n == 4:
        if answer_type == 'word' and not body:
            words = _udarenie_words(instr)
            if len(words) == 5:
                bad = str(answer).strip()
                bad_idx = next((i for i, w in enumerate(words, 1) if w.strip().lower() == bad.lower()), None)
                if bad_idx is None:
                    bad_idx = next((i for i, w in enumerate(words, 1) if bad.lower() in w.lower() or w.lower() in bad.lower()), None)
                if bad_idx:
                    instr = 'Укажите варианты ответов, в которых верно выделена буква, обозначающая ударный гласный звук. Запишите номера ответов.'
                    body = '\n'.join(f'{i}) {w}' for i, w in enumerate(words, 1))
                    answer = ''.join(str(i) for i in range(1, 6) if i != bad_idx)
                    answer_type = 'digits'
        if 'Запишите номера ответов' not in instr:
            instr = instr.rstrip() + ' Запишите номера ответов.'
        if not explanation and answer:
            explanation = _n4_explanation(body, answer)
    if task_n == 5 and answer_type == 'word':
        prompt, sents = _paronim_split(instr)
        if not sents and body:
            sents = [re.sub(r'^\s*\d{1,2}\)\s*', '', l).strip() for l in body.split('\n') if l.strip()]
        if prompt and len(sents) == 5:
            if 'НЕВЕРНО употреблено' in prompt:
                instr = prompt
            body = '\n'.join(sents)
        if not explanation and answer:
            explanation = _paronim_explanation(body, answer)
    if task_n == 6 and answer_type == 'word':
        if not answer:
            continue
        blocks = [p.strip() for p in re.split(r'\n\s*\n', instr or '') if p.strip()]
        prompt = blocks[0] if blocks and 'Отредактируйте предложение' in blocks[0] else None
        sents = [' '.join(p.split()) for p in (blocks[1:] if prompt else []) if p.strip()]
        if not sents and body:
            sents = [re.sub(r'^\s*\d{1,2}\)\s*', '', l).strip() for l in body.split('\n') if l.strip()]
        if prompt and sents:
            instr = prompt
            body = ' '.join(sents)
        if not explanation:
            explanation = _lexnorm_explanation(instr, answer)
    if task_n == 7 and answer_type == 'word':
        # instr может содержать и вопрос, и сами слова (старый разбор);
        # оставляем только вопрос, слова — нумерованными строками в body.
        ps = [p.strip() for p in re.split(r'\n\s*\n', instr or '') if p.strip()]
        prompt = next((p for p in ps if 'образовании формы слова' in p or 'грамматическая ошибка' in p), ps[0] if ps else '')
        if 'Запишите' not in prompt and 'запишите' not in prompt:
            prompt = prompt.rstrip() + ' Запишите слово правильно.'
        instr = prompt
        if not body:
            items = [' '.join(p.split()) for p in ps[1:] if p.strip()]
            if len(items) != 5:
                items = [re.sub(r'^\s*\d{1,2}\)\s*', '', l).strip() for l in tb.split('\n') if l.strip()]
            body = '\n'.join(f'{i}) {x}' for i, x in enumerate(items, 1) if x) if items else ''
        if not explanation:
            explanation = _gram_explanation(answer)
    if task_n == 9:
        ps = [p.strip() for p in re.split(r'\n\s*\n', instr or '') if p.strip()]
        prompt = ps[0] if ps else ''
        if answer_type == 'word':
            words = [' '.join(p.split()) for p in ps[1:] if p.strip()]
            if not words and body:
                words = [re.sub(r'^\s*\d{1,2}\)\s*', '', l).strip() for l in body.split('\n') if l.strip()]
            if prompt and words:
                instr = prompt
                body = '\n'.join(words)
        if not explanation:
            explanation = _n9_explanation(instr, answer, answer_type)
    if task_n == 13:
        ps = [p.strip() for p in re.split(r'\n\s*\n', instr or '') if p.strip()]
        prompt = next((p for p in ps if 'НЕ' in p and ('СЛИТНО' in p.upper() or 'РАЗДЕЛЬНО' in p.upper() or 'НИ' in p)), ps[0] if ps else '')
        if answer_type == 'word':
            sents = [' '.join(p.split()) for p in ps[1:] if p.strip()]
            if not sents and body:
                sents = [re.sub(r'^\s*\d{1,2}\)\s*', '', l).strip() for l in body.split('\n') if l.strip()]
            if prompt and sents:
                instr = prompt
                body = '\n'.join(f'{i}) {s}' for i, s in enumerate(sents, 1))
        else:
            if prompt:
                instr = prompt
        if not explanation:
            explanation = _n13_explanation(instr, answer, answer_type)
    if task_n in (21, 26) and not body:
        # Предложения размечены как (1)текст (2)текст ... — выносим в body.
        src_txt = instr or ''
        marks = list(re.finditer(r'\((\d{1,2})\)', src_txt))
        if marks:
            prompt = src_txt[:marks[0].start()].strip()
            lines = []
            for i, m in enumerate(marks):
                end = marks[i + 1].start() if i + 1 < len(marks) else len(src_txt)
                sent = ' '.join(src_txt[m.end():end].split())
                sent = re.sub(r'\s*Не забудьте.*$', '', sent).strip()
                if sent:
                    lines.append(f'{m.group(1)}) {sent}')
            if prompt and lines:
                instr = prompt
                body = '\n'.join(lines)
        if not explanation:
            explanation = _punct_explanation(instr, answer)
    if task_n == 1 and pkey:
        raw_passage = passage_bodies.get(pkey, '')
        marked, ok = mark_blank(raw_passage, instr)
        if ok:
            body = marked
            passage_ref = None
            if not explanation and answer:
                kind = re.search(r'подберите\s+([^,]+), которое', instr or '')
                explanation = f'Пропуск обозначен многоточием. Нужное слово — «{answer}».' + (f' Оно должно быть {kind.group(1)}.' if kind else '')
    if pkey:
        groups.setdefault(h, []).append(key)
    tasks.append({
        'seedKey': key,
        'n': task_n,
        'type': 'fipi',
        'difficulty': 2,
        'instruction': instr,
        'body': body,
        'passage': passage_ref,
        'answer': answer,
        'answerType': answer_type,
        'matching': matching,
        'hints': [],
        'rules': [],
        'explanation': explanation,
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
