#!/usr/bin/env python3
"""Извлечение заданий из текстовых дампов открытого банка ФИПИ.

Вход: txt-файлы из server/seed/fipi-bank-src/.
Выход: tools/fipi-bank-tasks.json — уникальные задания с дедупликацией
по идентификатору «Номер: XXXXX» из блока «СВОЙСТВА ЗАДАНИЯ».
"""
import json
import re
import hashlib
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parent.parent / 'server' / 'seed' / 'fipi-bank-src'
OUT = Path(__file__).resolve().parent / 'fipi-bank-tasks.json'

HDR_RE = re.compile(r'^Задание\s*№\s*(\d+)\.\s*(.*)$')
# у части блоков (соответствие грамматических ошибок) нет заголовка «Задание №N.» —
# блок начинается сразу с типовой фразы
TYPE_HEADERS = {
    'Установите соответствие и впишите ответ.': 'Установление соответствия',
    'Впишите правильный ответ.': 'Краткий ответ',
    'Выберите один или нескольких правильных ответов.': 'x',
    'Выберите один или несколько правильных ответов.': 'Выбор ответов из предложенных вариантов',
    'Дайте развернутый ответ.': 'Развернутый ответ',
}
PASSAGE_MARK = 'Прочитайте текст и выполните задания.'
META_START = 'СВОЙСТВА ЗАДАНИЯ'
STATUS_RE = re.compile(r'^Статус задания:.*$')
NUM_RE = re.compile(r'^Номер:\s*([0-9A-Fa-f]+)')


def parse_file(path: Path):
    text = path.read_text(encoding='utf-8')
    lines = text.split('\n')
    blocks = []  # (kind, payload)
    cur_passage = None
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        if line.strip() == PASSAGE_MARK:
            # собираем текст до ближайшего заголовка задания
            j = i + 1
            buf = []
            while j < n and not HDR_RE.match(lines[j].strip()) and lines[j].strip() not in TYPE_HEADERS:
                buf.append(lines[j])
                j += 1
            body = '\n'.join(buf).strip()
            # убираем хвостовые пустые строки
            cur_passage = body or cur_passage
            i = j
            continue
        m = HDR_RE.match(line.strip())
        th = TYPE_HEADERS.get(line.strip())
        if m or th:
            if m:
                num = int(m.group(1))
                head_rest = m.group(2).strip()
            else:
                # блок без «Задание №N.» — заголовок = типовая фраза
                num = None
                head_rest = line.strip()
            j = i + 1
            content = []
            if head_rest:
                content.append(head_rest)
            meta = {}
            kes = []
            while j < n:
                l = lines[j]
                if l.strip() == 'i' and j + 1 < n and lines[j + 1].strip() == META_START:
                    # метаданные до строки «Статус задания: ...»
                    j += 2
                    kes_lines = []
                    while j < n:
                        lj = lines[j]
                        if STATUS_RE.match(lj.strip()):
                            j += 1
                            break
                        kes_lines.append(lj)
                        j += 1
                    meta_raw = '\n'.join(kes_lines)
                    # КЭС: строки после «КЭС:» до «Тип ответа:»
                    kes_m = re.search(r'КЭС:\s*\n(.*?)Тип ответа:', meta_raw, re.S)
                    if kes_m:
                        kes = [x.strip() for x in kes_m.group(1).split('\n') if x.strip()]
                    for key, rx in [('answer_kind', r'Тип ответа:\s*(.+)'), ('bank_id', r'Номер:\s*(\S+)')]:
                        mm = re.search(rx, meta_raw, re.M)
                        if mm:
                            meta[key] = mm.group(1).strip()
                    break
                content.append(l)
                j += 1
            body = '\n'.join(content).strip()
            # нормализуем пробелы внутри строк (в дампах много артефактов)
            blocks.append({
                'bank_n': num,
                'head': head_rest,
                'body': body,
                'passage': cur_passage,
                'kes': kes,
                'answer_kind': meta.get('answer_kind', ''),
                'bank_id': meta.get('bank_id', ''),
                'file': path.name,
            })
            i = j
            continue
        i += 1
    return blocks


def main():
    all_blocks = []
    for p in sorted(SRC.iterdir()):
        if p.is_file():
            bs = parse_file(p)
            print(f'{p.name}: {len(bs)} блоков')
            all_blocks.extend(bs)

    # дедупликация: по bank_id, иначе по хэшу (пассаж+заголовок+тело)
    seen = {}
    uniq = []
    for b in all_blocks:
        key = b['bank_id'] or hashlib.md5(
            (b['passage'] or '') + '|' + b['head'] + '|' + b['body']).hexdigest()
        if key in seen:
            seen[key]['files'].append(b['file'])
            continue
        b['files'] = [b['file']]
        seen[key] = b
        uniq.append(b)

    print(f'всего блоков: {len(all_blocks)}, уникальных: {len(uniq)}')
    from collections import Counter
    print('по bank_n:', Counter(b['bank_n'] for b in uniq))
    print('по answer_kind:', Counter(b['answer_kind'] for b in uniq))

    # нормализация passажей: хэш -> id
    pmap = {}
    for b in uniq:
        if b['passage']:
            h = hashlib.md5(re.sub(r'\s+', ' ', b['passage']).strip().encode()).hexdigest()[:12]
            b['passage_hash'] = h
            pmap.setdefault(h, b['passage'])
        else:
            b['passage_hash'] = None

    out = {
        'passages': [{'hash': h, 'body': body} for h, body in pmap.items()],
        'tasks': [{
            'bank_id': b['bank_id'],
            'bank_n': b['bank_n'],
            'head': b['head'],
            'body': b['body'],
            'passage_hash': b['passage_hash'],
            'answer_kind': b['answer_kind'],
            'kes': b['kes'],
            'files': sorted(set(b['files'])),
        } for b in uniq],
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'записано: {OUT} ({OUT.stat().st_size} байт), пассажей: {len(pmap)}')


if __name__ == '__main__':
    sys.exit(main())
