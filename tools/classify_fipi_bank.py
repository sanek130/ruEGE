#!/usr/bin/env python3
"""Классификация задач открытого банка ФИПИ по номерам ЕГЭ-2026 (n=1..27).

Вход: tools/fipi-bank-tasks.json
Выход: tools/fipi-bank-classified.json

Логика: сначала явные маркеры в условии, затем коды КЭС из «СВОЙСТВА ЗАДАНИЯ».
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = json.loads((ROOT / 'fipi-bank-tasks.json').read_text(encoding='utf-8'))


def clean_lines(body: str) -> str:
    out = []
    for ln in body.split('\n'):
        s = ln.replace('\t', ' ').rstrip()
        s = re.sub(r' {2,}', ' ', s)
        out.append(s)
    text = '\n'.join(out)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()


# Служебные строки-заголовки из выгрузки банка — не часть вопроса
BOILERPLATE = {
    'впишите правильный ответ.',
    'выберите один или нескольких правильных ответов.',
    'выберите один или несколько правильных ответов.',
    'установите соответствие и впишите ответ.',
    'дайте развернутый ответ.',
}

# маркер начала содержимого задания: первый нумерованный вариант «1)»
# (варианты всегда идут с единицы; «13)» внутри диапазонов «9–13)» не считается),
# заголовки колонок соответствия
CONTENT_START = re.compile(r'^\s*1\)\s*')
COLUMN_HEAD = re.compile(
    r'^\s*(?:ГРАММАТИЧЕСКИЕ ОШИБКИ|Список терминов|ПРЕДЛОЖЕНИЯ\s+ИЗОБРАЗИТЕЛЬНО|'
    r'ИЗОБРАЗИТЕЛЬНО-ВЫРАЗИТЕЛЬНЫЕ СРЕДСТВА)')


def split_instruction_body(body: str):
    """Делит тело задания на (вопрос, содержимое).

    Содержимое начинается с первого нумерованного варианта «1)»,
    буквы столбца «А)» или заголовка колонок соответствия.
    """
    lines = body.split('\n')
    cut = None
    for i, ln in enumerate(lines):
        s = ln.strip()
        if COLUMN_HEAD.match(s):
            cut = i
            break
        if i > 0 and CONTENT_START.match(ln):
            cut = i
            break
    if cut is None:
        instruction, tbody = body.strip(), ''
    else:
        instruction = '\n'.join(lines[:cut]).strip()
        tbody = '\n'.join(lines[cut:]).strip()

    # убираем служебный заголовок банка из начала вопроса
    ps = [p.strip() for p in instruction.split('\n\n') if p.strip()]
    boiler = {b.rstrip('.') for b in BOILERPLATE}
    if ps and ps[0].strip().lower().rstrip('.') in boiler:
        ps = ps[1:]
    return '\n\n'.join(ps).strip(), tbody


def has(text, *words):
    t = text.lower()
    return any(w in t for w in words)


# --- КЭС -> (n, answerType) ---
# кодификатор банка: 1.x текст, 2.x стили, 3.x лексика/орфография/пунктуация
KES_MAP = {
    '1.2': (24, 'digits'),     # логико-смысловые -> характеристики текста
    '1.3': (23, 'digits'),     # информативность текста
    '1.4': (23, 'digits'),     # переработка текста
    '1.5': (23, 'digits'),     # план/тезисы (редко)
    '2.1': (3, 'digits'), '2.2': (3, 'digits'), '2.3': (3, 'digits'),
    '2.4': (3, 'digits'), '2.5': (3, 'digits'),
    '2': (3, 'digits'),
    '3.2.2': (22, 'sequence'), # ИВС фонетики
    '3.2.3': (4, 'digits'),    # произношение/ударение
    '3.3.1': (25, 'word'),     # лексический анализ -> слово из текста
    '3.3.2': (22, 'sequence'), # ИВС лексики (тропы)
    '3.3.3': (6, 'word'),      # лексические нормы
    '3.3.4': (3, 'digits'),    # функц.-стилистическая окраска
    '3.3.5': (3, 'digits'),    # экспресс.-стилистическая окраска
    '3.3.6': (25, 'word'),     # фразеология
    '3.4.1': (9, 'digits'),    # морфемика (уточняется)
    '3.5.1': (7, 'word'),      # морфология — употребление слов
    '3.5.2': (7, 'word'), '3.5.3': (7, 'word'), '3.5.4': (7, 'word'),
    '3.5.5': (7, 'word'), '3.5.6': (7, 'word'),
    '3.6.1': (8, 'sequence'),
    '3.6.2': (22, 'sequence'), # ИВС синтаксиса
    '3.6.3': (8, 'sequence'), '3.6.4': (8, 'sequence'), '3.6.5': (8, 'sequence'),
    '3.6.6': (8, 'sequence'), '3.6.7': (8, 'sequence'),
    '3.7.2': (9, 'digits'),    # корень
    '3.7.3': (10, 'digits'),   # ъ/ь
    '3.7.4': (10, 'digits'),   # приставки, ы/и
    '3.7.5': (11, 'digits'),   # суффиксы
    '3.7.6': (15, 'digits'),   # н/нн
    '3.7.7': (13, 'digits'),   # не/ни
    '3.7.8': (12, 'digits'),   # окончания
    '3.7.9': (14, 'digits'),   # слитно/раздельно/дефис
    '3.8.1': (21, 'digits'),   # пунктуационный анализ
    '3.8.3': (21, 'digits'),   # подлежащее/сказуемое
    '3.8.4': (16, 'digits'),   # однородные
    '3.8.5': (17, 'digits'),   # обособление
    '3.8.6': (18, 'digits'),   # вводные/обращения
    '3.8.7': (19, 'digits'),   # СПП
    '3.8.8': (20, 'digits'),   # разные виды связи
    '3.8.9': (21, 'digits'),   # чужая речь
}


def kes_codes(t):
    codes = []
    for k in t['kes']:
        m = re.match(r'(\d+(?:\.\d+)*)', k)
        if m:
            codes.append(m.group(1))
    return codes


def classify(t):
    b = t['body']
    kind = t['answer_kind']
    low = b.lower()
    codes = kes_codes(t)

    # --- сочинение ---
    if kind == 'Развернутый ответ' or 'сочинение' in low:
        return 27, 'essay', 'essay'

    # --- соответствия ---
    if kind == 'Установление соответствия':
        if has(low, 'грамматическ', 'языков'):
            return 8, 'sequence', 'grammar-match'
        return 22, 'sequence', 'ivs-match'
    if kind == 'Расстановка терминов':
        return 22, 'sequence', 'terms-match'

    # --- явные маркеры условия ---
    if has(low, 'месте пропуска') and has(low, 'союз', 'местоимени', 'связк', 'наречи', 'частиц', 'вводн'):
        return 1, 'word', 'propusk'
    if has(low, 'пять слов', 'лексическое значение', 'лексического значения',
           'значения слова в данном тексте'):
        return 2, 'digits', 'leks-slovo'
    if has(low, 'верные характеристики текста', 'верные характеристики фрагмента',
           'характеристик текста', 'характеристики текста', 'верные характеристики'):
        return 3, 'digits', 'stil-tekst'
    if has(low, 'являются верными', 'являются ошибочными', 'является верным', 'является ошибочным'):
        return 24, 'digits', 'utverzhdeniya'
    if has(low, 'соответствуют содержанию текста', 'содержанию текста',
           'главная информация', 'основная информация', 'верно передана информация',
           'верно переданы сведения'):
        return 23, 'digits', 'soderzh'
    if has(low, 'фразеологизм', 'синоним', 'антоним', 'слово со значением'):
        return 25, 'word', 'leks-tekst'
    if has(low, 'связано(-ы) с предыдущим', 'связи между предложениями',
           'средств связи', 'средства связи', 'связь с предыдущим'):
        return 26, 'digits', 'svyaz'
    if has(low, 'ударени'):
        return 4, 'digits', 'udarenie'
    if has(low, 'пароним'):
        return 5, 'word', 'paronimy'
    if has(low, 'не (ни) с выделенным', 'не с выделенным', 'ни с выделенным'):
        return 13, 'digits', 'ne-ni'
    if has(low, 'слитно', 'раздельно') and has(low, 'дефис', 'напишите', 'выпишите', 'определите', 'выберите'):
        return 14, 'digits', 'slitno'
    if re.search(r'пишется нн|пишется одна буква н\b|н и нн|н/нн', low):
        return 15, 'digits', 'nn'
    if has(low, 'одну запятую', 'одной запятой'):
        return 16, 'digits', 'odna-zapyataya'
    if has(low, 'вводн', 'обращени'):
        return 18, 'digits', 'vvod-obrach'
    if has(low, 'причастн', 'деепричастн'):
        return 17, 'digits', 'oboroty'
    if has(low, 'сложноподчин'):
        return 19, 'digits', 'spp'
    if has(low, 'тире', 'двоеточие') and has(low, 'знак', 'пунктуац'):
        return 21, 'digits', 'tire-dvoetoch'
    if has(low, 'грамматическ', 'ошибк') and has(low, 'предложени', 'слов'):
        if kind == 'Выбор ответов из предложенных вариантов':
            return 7, 'word', 'gramm-normy'
    if has(low, 'лексическ', 'сочетаемост', 'тавтолог', 'плеоназм', 'лишнее слово'):
        return 6, 'word', 'leks-normy'

    # --- по КЭС ---
    for c in codes:
        # самый длинный совпадающий префикс
        best = None
        for k, v in KES_MAP.items():
            if c == k or c.startswith(k + '.'):
                if best is None or len(k) > len(best[0]):
                    best = (k, v)
        if best:
            n, at = best[1]
            return n, at, f'kes:{best[0]}'
    return None, None, 'unclassified'


def main():
    out = []
    from collections import Counter
    stats = Counter()
    for t in SRC['tasks']:
        body = clean_lines(t['body'])
        instruction, tbody = split_instruction_body(body)
        n, at, note = classify(t)
        rec = dict(t)
        rec.update({
            'n': n, 'answerType': at, 'note': note,
            'instruction': instruction, 'tbody': tbody,
        })
        out.append(rec)
        stats[(n, at)] += 1
    (ROOT / 'fipi-bank-classified.json').write_text(
        json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
    for k, v in sorted(stats.items(), key=lambda x: (x[0][0] or 0)):
        print(k, v)


if __name__ == '__main__':
    main()
