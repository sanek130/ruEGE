#!/usr/bin/env python3
"""Выгрузка партий заданий для ручного решения.

Использование:
  python3 tools/dump_batch.py --n 9 --offset 0 --limit 20
  python3 tools/dump_batch.py --ids ID1 ID2 ...
  python3 tools/dump_batch.py --passage HASH

Печатает компактные карточки: id, n, тип ответа, условие, варианты, текст (если есть).
"""
import json
import re
import sys
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parent
d = json.loads((ROOT / 'fipi-bank-classified.json').read_text(encoding='utf-8'))
passages = {p['hash']: p['body'] for p in json.loads((ROOT / 'fipi-bank-tasks.json').read_text(encoding='utf-8'))['passages']}
by_id = {t['bank_id']: t for t in d}


def fmt(t, with_passage=False, passage_snip=None):
    lines = []
    lines.append(f"### {t['bank_id']} | n={t['n']} {t['answerType']} | kind={t['answer_kind']}")
    instr = t['instruction'].strip()
    body = t['tbody'].strip()
    text = (instr + ('\n' + body if body else '')).strip()
    lines.append(text)
    if with_passage and t.get('passage_hash'):
        p = passages.get(t['passage_hash'], '')
        if passage_snip:
            lines.append('--- TEXT ---')
            lines.append(passage_snip(p))
        else:
            lines.append('--- TEXT ---')
            lines.append(p)
    return '\n'.join(lines)


def snip(p, rng=None):
    # вернуть только предложения из диапазона вида «17–24» или «5»
    if not rng:
        return p
    nums = set()
    for part in re.split(r'[,\s]+', rng):
        m = re.match(r'(\d+)\s*[–-]\s*(\d+)', part)
        if m:
            nums.update(range(int(m.group(1)), int(m.group(2)) + 1))
        elif part.isdigit():
            nums.add(int(part))
    if not nums:
        return p
    sents = re.split(r'(?<=\.)\s+(?=\(\d+\))', p)
    out = []
    for s in sents:
        m = re.match(r'\s*\(?(\d+)\)?', s)
        if m and int(m.group(1)) in nums:
            out.append(s.strip())
    return '\n'.join(out) if out else p


def extract_ranges(instr_text):
    m = re.search(r'предложени[йяех]*\s+([\d\s,–\-–]+)', instr_text.lower())
    return m.group(1) if m else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--n', type=int)
    ap.add_argument('--offset', type=int, default=0)
    ap.add_argument('--limit', type=int, default=20)
    ap.add_argument('--ids', nargs='*')
    ap.add_argument('--passage')
    ap.add_argument('--unanswered', action='store_true')
    ap.add_argument('--note')
    args = ap.parse_args()

    answered = set()
    af = ROOT / 'fipi-bank-answers.jsonl'
    if af.exists() and args.unanswered:
        for ln in af.read_text(encoding='utf-8').splitlines():
            if ln.strip():
                answered.add(json.loads(ln)['id'])

    if args.ids:
        sel = [by_id[i] for i in args.ids if i in by_id]
    elif args.passage:
        sel = [t for t in d if t.get('passage_hash') == args.passage]
    else:
        sel = [t for t in d if t['n'] == args.n]
        if args.note:
            sel = [t for t in sel if t['note'] == args.note]
        sel = sel[args.offset:args.offset + args.limit]
    if args.unanswered:
        sel = [t for t in sel if t['bank_id'] not in answered]

    for t in sel:
        rng = extract_ranges(t['instruction'])
        def snip_fn(p, r=rng):
            return snip(p, r)
        print(fmt(t, with_passage=True, passage_snip=snip_fn))
        print()


if __name__ == '__main__':
    main()
