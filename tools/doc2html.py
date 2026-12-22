#!/usr/bin/env python3
"""odt/ods -> простой HTML (без зависимостей).

Читает word/document.xml (odt) или content.xml (ods) из zip-архива
и собирает HTML: абзацы, заголовки, списки, таблицы, базовое форматирование.
Использование: python3 tools/doc2html.py input.odt > out.html
"""
import re
import sys
import zipfile
from xml.etree import ElementTree as ET

NS = {
    'text': 'urn:oasis:names:tc:opendocument:xmlns:text:1.0',
    'table': 'urn:oasis:names:tc:opendocument:xmlns:table:1.0',
    'style': 'urn:oasis:names:tc:opendocument:xmlns:style:1.0',
    'office': 'urn:oasis:names:tc:opendocument:xmlns:office:1.0',
    'draw': 'urn:oasis:names:tc:opendocument:xmlns:drawing:1.0',
    'xlink': 'http://www.w3.org/1999/xlink',
}


def esc(s):
    return (s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;'))


def local(tag):
    return tag.rsplit('}', 1)[-1]


def inline(el):
    """Текстовое содержимое элемента с базовым форматированием."""
    out = []
    if el.text:
        out.append(esc(el.text))
    for ch in el:
        tag = local(ch.tag)
        if tag in ('s', 'tab'):
            out.append(' ')
            continue
        if tag == 'line-break':
            out.append('<br>')
            continue
        inner = inline(ch)
        if tag in ('span', 'a'):
            out.append(inner)
        elif tag in ('strong', 'b'):
            out.append(f'<b>{inner}</b>')
        elif tag in ('em', 'i'):
            out.append(f'<i>{inner}</i>')
        else:
            out.append(inner)
        if ch.tail:
            out.append(esc(ch.tail))
    return ''.join(out)


def para_html(p):
    style = p.get(f'{{{NS["text"]}}}style-name') or ''
    txt = inline(p).strip()
    if not txt:
        return ''
    if 'Heading' in style or 'heading' in style:
        m = re.search(r'(\d+)', style)
        lvl = min(4, int(m.group(1)) + 1) if m else 3
        return f'<h{lvl}>{txt}</h{lvl}>'
    if 'List' in style or 'list' in style:
        return f'<p class="li">{txt}</p>'
    return f'<p>{txt}</p>'


def table_html(tbl):
    rows = []
    for tr in tbl.iter(f'{{{NS["table"]}}}table-row'):
        cells = []
        for cell in list(tr):
            if local(cell.tag) not in ('table-cell', 'covered-table-cell'):
                continue
            # в ячейках не плодим <p> — склеиваем через <br>, это сильно компактнее
            paras = []
            for p in cell.iter(f'{{{NS["text"]}}}p'):
                h = para_html(p)
                if h:
                    paras.append(re.sub(r'</?p[^>]*>', '', h))
            cells.append(f'<td>{"<br>".join(paras)}</td>')
        if cells:
            rows.append('<tr>' + ''.join(cells) + '</tr>')
    if not rows:
        return ''
    return '<table border="1" cellspacing="0" cellpadding="4">' + ''.join(rows) + '</table>'


def convert(path):
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
        xml_name = 'word/document.xml' if 'word/document.xml' in names else 'content.xml'
        raw = z.read(xml_name)
    root = ET.fromstring(raw)
    body = root.find(f'.//{{{NS["office"]}}}body')
    if body is None:
        return '<p>(пустой документ)</p>'
    parts = []
    # ods: office:body > office:spreadsheet > table:table (+ text:p в ячейках)
    for ss in body.iter(f'{{{NS["office"]}}}spreadsheet'):
        for tbl in ss.iter(f'{{{NS["table"]}}}table'):
            h = table_html(tbl)
            if h:
                parts.append(h)
        if parts:
            break
    if parts:
        return '\n'.join(parts)
    # odt: office:body > (office:text >) text:p / table:table / text:list
    containers = [el for el in body if local(el.tag) in ('text', 'p', 'table', 'list')]
    for container in containers:
        if local(container.tag) == 'text':
            children = list(container)
        else:
            children = [container]
        for el in children:
            tag = local(el.tag)
            if tag == 'p':
                h = para_html(el)
                if h:
                    parts.append(h)
            elif tag == 'table':
                h = table_html(el)
                if h:
                    parts.append(h)
            elif tag == 'list':
                # списки odt: элементы list-item с параграфами
                items = []
                for li in el.iter(f'{{{NS["text"]}}}list-item'):
                    ps = [para_html(p) for p in li.iter(f'{{{NS["text"]}}}p')]
                    txt = ' '.join(re.sub(r'<[^>]+>', '', x).strip() for x in ps if x).strip()
                    if txt:
                        items.append(f'<li>{txt}</li>')
                if items:
                    parts.append('<ul>' + ''.join(items) + '</ul>')
    return '\n'.join(parts) or '<p>(пустой документ)</p>'


def main():
    if len(sys.argv) < 2:
        print('usage: doc2html.py file.odt|file.ods', file=sys.stderr)
        sys.exit(2)
    print(convert(sys.argv[1]))


if __name__ == '__main__':
    main()
