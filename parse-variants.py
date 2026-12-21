#!/usr/bin/env python3
"""parse-variants.py — ядро парсера variants/<subject>-NN/ → staging/<subject>-NN/.

Контракт входа: variants/template/README-contract.md и ТЗ (workspace/parser-task-prompt.md).
Вход:  variants/<alias>-NN/ (variant.json + data/ + media/, опционально)
Выход: staging/<canonical>-NN/ (tasks/*.json + manifest.json), копия resources в media//data/,
       обновление docs/gaps.md.

Правила:
- Контрактная форма variant.json (см. README-contract.md): массив записей,
  {"tasks": [...]} или одиночный {"n": ...}. Лишние верхнеуровневые ключи
  (например fixture/source) допускаются и игнорируются.
- Дубли ключей JSON → импорт-ошибка, вариант не распространяется.
- Конфликт subject (запись vs каталог) или дубль (n, part) → карантин записи.
- Задание по матрице без записи → скелет (critical gap /body).
- Идемпотентность: неизменный task-файл не перезаписывается; reviewed/published не трогаются.
- Атомарная запись (tmp + rename).

Запуск:
  python3 parse-variants.py                 # все variants/* (кроме template/)
  python3 parse-variants.py matpro-90 rus-01
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import sys
from datetime import datetime, timezone

REPO = os.path.dirname(os.path.abspath(__file__))

# ── subject alias ────────────────────────────────────────────────────────────
ALIAS = {"rus": "russian", "matpro": "math-profil", "matbak": "math-basic",
         "inf": "informatics", "phys": "physics", "chem": "chemistry",
         "bio": "biology", "hist": "history", "soc": "social-studies",
         "geo": "geography", "eng": "english"}

SUBJECT_MAX = {"russian": 27, "math-profil": 19, "math-basic": 21, "informatics": 27}

# legacy-имена инструментов (только для tools/render, contract-значения не меняем)
TOOL_RENAME = {"truthTable": "truth-table-builder", "codeEditor": "code-runner"}

MIME = {".md": "text/markdown", ".txt": "text/plain", ".csv": "text/csv",
        ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml",
        ".pdf": "application/pdf", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ".zip": "application/zip", ".py": "text/x-python"}

METHODS = {"analytic", "graph", "code", "enumerate", "visual", "table", None}

# enum /assets/files/*/type по schema TaskFull
TYPE_ENUM = {".zip": "zip", ".xls": "xls", ".xlsx": "xlsx", ".txt": "txt", ".csv": "csv"}


def file_type_enum(name):
    return TYPE_ENUM.get(os.path.splitext(str(name))[1].lower())

# Команды начала instruction (первое предложение).
CMD_RE = re.compile(
    r"^(Впишите|Укажите|Дайте|Перепишите|Запишите|Прочитайте|Сформулируйте|Найдите|"
    r"Установите|Определите|Вычислите|Измените|Расставьте|Уточните|Докажите|Сравните)[.!]")


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def mime_of(name):
    return MIME.get(os.path.splitext(name)[1].lower(), "application/octet-stream")


# ── матрица ──────────────────────────────────────────────────────────────────
def parse_matrix():
    """→ {subject: {n: row}}, row = dict полей матрицы."""
    path = os.path.join(REPO, "mega", "subject-matrix.template.md")
    rows, subject = {}, None
    with open(path, encoding="utf-8") as f:
        for line in f:
            m = re.match(r"^##\s+(russian|math-profil|math-basic|informatics)\b", line)
            if m:
                subject = m.group(1)
                rows.setdefault(subject, {})
                continue
            if subject and line.startswith("|"):
                cells = [c.strip() for c in line.strip().strip("|").split("|")]
                if len(cells) == 15 and re.fullmatch(r"\d+", cells[0]):
                    n = int(cells[0])
                    rows[subject][n] = {
                        "type": cells[1], "ans": cells[2], "mode": cells[3],
                        "tools": cells[4], "blocks": cells[5], "pack": cells[6],
                        "assets": cells[7], "chap": cells[8], "eng": cells[9],
                        "tags": cells[10], "ins": cells[11], "body": cells[12],
                        "answer": cells[13], "sol": cells[14],
                    }
    return rows


def split_csv(cell):
    if not cell or cell == "—":
        return []
    return [c.strip() for c in cell.split(",") if c.strip()]


# ── variant.json ─────────────────────────────────────────────────────────────
def _no_dups(pairs):
    keys = [k for k, _ in pairs]
    dups = sorted({k for k in keys if keys.count(k) > 1})
    if dups:
        raise ValueError(f"duplicate JSON key: {dups}")
    return dict(pairs)


def load_variant_json(path):
    with open(path, "rb") as f:
        raw = f.read()
    doc = json.loads(raw.decode("utf-8"), object_pairs_hook=_no_dups)
    if isinstance(doc, list):
        tasks = doc
    elif isinstance(doc, dict) and "tasks" in doc and isinstance(doc["tasks"], list):
        tasks = doc["tasks"]
    elif isinstance(doc, dict) and "n" in doc:
        tasks = [doc]
    else:
        raise ValueError("неизвестная форма variant.json (ожидается массив / {tasks:[...]} / {n:...})")
    fixture = bool(doc.get("fixture")) if isinstance(doc, dict) else False
    return tasks, sha256_bytes(raw), fixture


def split_instruction(raw_text):
    """Первое предложение-команда → instruction; остальное → body. Иначе None/full."""
    text = raw_text.strip()
    m = re.search(r"[.!?]", text)
    if not m:
        return None, text
    first = text[: m.end()].strip()
    if CMD_RE.match(first):
        rest = text[m.end():].strip()
        return (first, rest) if rest else (None, text)
    return None, text


def parse_passage_gaps(text):
    """{{i|opt1|opt2|correct}} → [{i, options, correct}]."""
    gaps = []
    for m in re.finditer(r"\{\{([^{}|]*)\|([^{}|]*)\|([^{}|]*)\}\}", text):
        gaps.append({"i": m.start(), "options": [m.group(2), m.group(3)], "correct": m.group(1) or None})
    return gaps


def parse_tables(markdown):
    tables = []
    for block in re.split(r"\n\s*\n", markdown):
        lines = [l for l in block.strip().splitlines() if l.strip().startswith("|")]
        if len(lines) < 2:
            continue
        def cells(l):
            return [c.strip() for c in l.strip().strip("|").split("|")]
        header = cells(lines[0])
        rows = [cells(l) for l in lines[2:]]
        if not rows:
            continue
        tables.append({"columns": header, "rows": rows})
    return tables


# ── gaps ─────────────────────────────────────────────────────────────────────
class VariantReport:
    def __init__(self, variant_dir, subject):
        self.variant_dir = variant_dir
        self.subject = subject
        self.critical = []   # (n, field, what, howToFix)
        self.noncritical = []
        self.import_errors = []  # (sourceRef, what, howToFix)

    def gap(self, n, field, what, how_to_fix, priority):
        how = f"TODO(слабая-модель): {how_to_fix}" if not how_to_fix.startswith("TODO(") else how_to_fix
        entry = (n, field, what, how, priority)
        (self.critical if priority == "critical" else self.noncritical).append(entry)


def update_gaps_md(report):
    """Заменить строки docs/gaps.md для данного варианта; вернуть число изменённых строк."""
    path = os.path.join(REPO, "docs", "gaps.md")
    with open(path, encoding="utf-8") as f:
        lines = f.read().splitlines()
    vid = os.path.basename(report.variant_dir)

    def section_end(i):
        """Последняя строка таблицы, начинающейся на/после i (заголовок секции)."""
        end = i
        started = False
        for j in range(i, len(lines)):
            if lines[j].startswith("|"):
                started = True
                end = j
            elif started and not lines[j].strip():
                break
        return end

    # найти секции
    red = next((i for i, l in enumerate(lines) if l.startswith("## 🔴")), None)
    yel = next((i for i, l in enumerate(lines) if l.startswith("## 🟡")), None)
    if red is None or yel is None:
        return 0
    # удалить старые строки этого варианта
    keep = []
    removed = 0
    for i, l in enumerate(lines):
        if l.startswith("|") and f"| {vid} |" in l:
            removed += 1
            continue
        keep.append(l)
    lines = keep
    red = next((i for i, l in enumerate(lines) if l.startswith("## 🔴")))
    yel = next((i for i, l in enumerate(lines) if l.startswith("## 🟡")))
    subj = report.subject
    # вставить новые строки в конец каждой таблицы
    yel_end = section_end(yel) + 1
    new_rows = [f"| {subj} | {vid} | №{n} | {field} — {what} |" for n, field, what, _, _ in
                sorted(report.noncritical)]
    lines[yel_end:yel_end] = new_rows
    red = next((i for i, l in enumerate(lines) if l.startswith("## 🔴")))
    red_end = section_end(red) + 1
    new_rows = [f"| {subj} | {vid} | №{n} | {field} — {what} | {how}" for n, field, what, how, _ in
                sorted(report.critical)]
    lines[red_end:red_end] = new_rows
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    os.replace(tmp, path)
    return removed + len(report.critical) + len(report.noncritical)


# ── построение task ──────────────────────────────────────────────────────────
def as_verbatim_text(v):
    """F1: значение → строка дословно. None → ""; числа (включая 0) → str();
    без or/strip —Leading/whitespace и числовой 0 в ответах не теряются."""
    if v is None:
        return ""
    return v if isinstance(v, str) else str(v)


def build_task(subject_canon, nn, n, row, rec, report, variant_dir, passage_text, passage_gap_map, file_index=None):
    seed_base = f"{subject_canon}-{nn}-n{n}"
    part = rec.get("part") if rec else None
    if part is not None:
        if not re.fullmatch(r"[a-z0-9]+", str(part)):
            report.import_errors.append(
                (f"variants/{os.path.basename(variant_dir)}/variant.json",
                 f"№{n}: part={part!r} не соответствует [a-z0-9]+ — запись в карантине",
                 "исправить part в variant.json"))
            return None
        part = str(part)
    seed = seed_base + (f"-{part}" if part else "")
    row = row or {}

    raw_text = (rec or {}).get("raw_text")
    gaps = []
    def gap(field, what, how, prio):
        gaps.append({"taskN": n, "field": field, "what": what,
                     "howToFix": f"TODO(слабая-модель): {how}", "priority": prio})

    # ── instruction / body
    if raw_text is None or not str(raw_text).strip():
        instruction, body = None, ""
        gap("/body", "нет raw_text — текст задания отсутствует",
            "внести полный текст задания из КИМ", "critical")
        report.gap(n, "/body", "нет raw_text — текст задания отсутствует", "внести полный текст", "critical")
    else:
        instruction, body = split_instruction(str(raw_text))
        if instruction is None:
            gap("/instruction", "граница instruction/body неразрешима — инструкция не распознана",
                "разметить instruction в variant.json (поле instruction)", "major")
            report.gap(n, "/instruction", "граница instruction/body не разрешена",
                       "разметить instruction в variant.json", "major")

    # ── ответ
    answer = as_verbatim_text((rec or {}).get("answer"))
    if not answer and row.get("mode") != "manual":
        gap("/answer", "ответ не указан в source", "внести ответ из ключей КИМ", "major")
        report.gap(n, "/answer", "ответ не указан", "внести ответ из ключей КИМ", "major")

    manual = row.get("mode") == "manual"
    if manual and not answer:
        gap("/rubric", "ручная проверка — рубрика отсутствует",
            "внести рубрику оценивания", "major")
        report.gap(n, "/rubric", "ручная проверка — рубрика отсутствует", "внести рубрику", "major")

    # ── solutions
    solutions = []
    for i, s in enumerate((rec or {}).get("solutions") or []):
        method = s.get("method")
        solutions.append({
            "method": method if method in METHODS else None,
            "title": f"Решение {i + 1}",
            "body": s.get("body", ""),
            "answer": as_verbatim_text(s.get("answer")),
            "verifiedBy": None, "verifiedAt": None, "explanations": [],
        })
    if not solutions and not manual:
        gap("/solutions", "нет решения — черновик без разбора",
            "внести решение (метод/body/answer)", "major")
        report.gap(n, "/solutions", "нет решения", "внести решение", "major")

    # ── assets
    assets = {}
    # video — placeholder (video-spec: publish только ready или placeholder)
    chapters = [{"t": 0, "title": "Условие", "solutionIndex": None}]
    for i in range(len(solutions)):
        chapters.append({"t": 0, "title": f"Решение {i + 1}", "solutionIndex": i})
    chapters.append({"t": 0, "title": "Типичные ошибки", "solutionIndex": None})
    assets["media"] = {"video": {
        "provider": "github", "url": None, "poster": None,
        "durationSec": None, "aspectRatio": "9:16", "chapters": chapters,
        "checkpoints": [], "interactiveFlags": {"codeRunAt": [], "graphAt": [], "formulaAt": []},
        "subtitles": [], "author": None, "recordedAt": None, "version": 1, "mediaId": seed,
    }}
    gap("/assets/media/video/poster", "нет постера видео", "отрендерить/взять кадр из видео", "major")
    gap("/assets/media/video/url", "нет video URL — видео не записано",
        "записать видео и указать GitHub raw URL", "minor")
    report.gap(n, "/assets/media/video/poster", "нет постера видео", "взять кадр видео", "major")
    report.gap(n, "/assets/media/video/url", "нет video URL", "записать видео", "minor")

    # textBlock (hasPassage: 23–27 rus)
    if row.get("pack") and "hasPassage" in row["pack"] and passage_text:
        assets["textBlock"] = {"text": passage_text, "gaps": passage_gap_map, "audioUrl": None}
    elif row.get("pack") and "hasPassage" in row["pack"] and not passage_text:
        gap("/assets/textBlock", "задание на текст, но data/text-passage.md отсутствует",
            "внести текст passage в data/text-passage.md", "critical")
        report.gap(n, "/assets/textBlock", "нет data/text-passage.md", "внести passage", "critical")

    # tables
    tables_raw = (rec or {}).get("tables_raw")
    if tables_raw:
        tbls = parse_tables(tables_raw)
        assets["tables"] = [{"id": f"t{i+1}", "title": None, "format": "markdown",
                             "columns": t["columns"], "rows": t["rows"]} for i, t in enumerate(tbls)]
    # formula
    formula_raw = (rec or {}).get("formula_raw")
    if formula_raw:
        assets["formula"] = {"latex": re.sub(r"^\$+|\$+$", "", str(formula_raw).strip())}
    # code
    code_raw = (rec or {}).get("code_raw")
    if code_raw:
        code = str(code_raw)
        m = re.match(r"^```(\w+)?\n(.*)\n?```$", code, re.S)
        lang, inner = ("python", code)
        if m:
            lang, inner = (m.group(1) or "python", m.group(2))
        assets["code"] = [{"id": "c1", "language": lang, "starter": inner}]
    # image_desc: dict с nodes/edges → graph; строка → пометка в body
    image_desc = (rec or {}).get("image_desc")
    if isinstance(image_desc, dict) and ("nodes" in image_desc or "edges" in image_desc):
        assets["graph"] = [{"id": "g1", "nodes": image_desc.get("nodes", []),
                            "edges": image_desc.get("edges", {"from": [], "to": [], "weight": []})}]
    elif isinstance(image_desc, str) and image_desc.strip():
        body = (body + "\n\n" if body else "") + f"*[Иллюстрация: {image_desc.strip()}]*"

    # files_needed
    files_needed = (rec or {}).get("files") or []
    if files_needed:
        fl = []
        for i, name in enumerate(files_needed):
            name_s = str(name)
            # F3: файл, реально скопированный в data/, → url из manifest.files, без gap
            url = None
            for rel in (file_index or {}):
                if os.path.basename(rel) == name_s:
                    url = rel
                    break
            fl.append({"name": name_s, "type": file_type_enum(name_s), "url": url})
            if url is None:
                gap(f"/assets/files/{i}/url", f"файл «{name_s}» не приложен к variant",
                    "положить файл в data/ и указать url из manifest.files", "critical")
                report.gap(n, f"/assets/files/{i}/url", f"нет файла «{name_s}»",
                           f"положить «{name_s}» в data/", "critical")
        assets["files"] = fl

    # matching
    matching = (rec or {}).get("matching")
    # ── grading / render
    tools = [TOOL_RENAME.get(t, t) for t in split_csv(row.get("tools", ""))]
    blocks = split_csv(row.get("blocks", ""))
    grading_mode = row.get("mode") or "numeric"
    normalize = {}
    if row.get("ans") in ("numeric", "decimal"):
        normalize = {"commaToPoint": True}
    elif "inf" in str(row.get("ans", "")):
        normalize = {"stripSpaces": False}
    render = {"blocks": blocks, "enabledTools": tools,
              "layout": "code-wide" if any(b in ("codeEditor", "code-runner") for b in blocks) else "default"}
    runtime = None
    if any(b in ("codeEditor", "code-runner") for b in blocks):
        runtime = {"language": "python", "tests": []}

    # ── engagement / pack / tags
    eng_cells = split_csv(row.get("eng", ""))
    engagement = {"estimatedMinutes": None, "cognitiveLoad": None,
                  "prerequisiteSlugs": [], "followUpSlugs": []}
    if len(eng_cells) >= 2:
        try:
            engagement["estimatedMinutes"] = int(eng_cells[0])
            engagement["cognitiveLoad"] = int(eng_cells[1])
        except ValueError:
            pass
    if len(eng_cells) >= 4:
        engagement["prerequisiteSlugs"] = split_csv(eng_cells[2])
        engagement["followUpSlugs"] = split_csv(eng_cells[3])
    pack_cells = split_csv(row.get("pack", ""))
    subject_pack = {p: True for p in pack_cells if p and not p.startswith("!")}
    subject_pack.update({p[1:]: False for p in pack_cells if p.startswith("!")})

    gap("/difficulty", "нет данных о уровне сложности", "указать difficulty после экспертной оценки", "major")
    gap("/confidence", "нет верификации — confidence не определён",
        "провести независимую проверку ответа", "major")
    report.gap(n, "/difficulty", "нет уровня сложности", "оценить экспертизой", "major")
    report.gap(n, "/confidence", "нет верификации", "провести проверку", "major")

    source_ref = f"variants/{os.path.basename(variant_dir)}/variant.json"
    task = {
        "seedKey": seed,
        "subject": subject_canon,
        "n": n,
        "type": row.get("type") or f"{subject_canon}.{n}.todo",
        "answerType": row.get("ans") or None,
        "meta": {"sourceRef": source_ref, "gaps": gaps,
                 "migrationNotes": (rec or {}).get("comment") or None},
        "pipelineStatus": "draft",
        "visibility": "private",
        "difficulty": None,
        "confidence": None,
        "engagement": engagement,
        "skillTags": split_csv(row.get("tags", "")),
        "subjectPack": subject_pack,
        "tools": tools,
        "render": render,
        "grading": {"mode": grading_mode, "normalize": normalize,
                    "partialScore": False, "sandboxTestIds": []},
        "body": body,
        "instruction": instruction,
        "answer": answer,
        "answerVariants": (rec or {}).get("answer_variants") or [],
        "solutions": solutions,
        "manual": manual,
        "multiPart": bool((rec or {}).get("multi_part")),
    }
    if matching:
        task["matching"] = matching
    if runtime:
        task["runtime"] = runtime
    if assets:
        task["assets"] = assets
    return task, part, seed


# ── основная обработка варианта ──────────────────────────────────────────────
def write_error_manifest(name, subject, nn, errors, source_hash=None):
    """F4: ошибка уровня envelope (variant.json отсутствует/не разобран) →
    staging/<subject>-<nn>/manifest.json с пустыми tasks и записями importErrors.
    source_hash=None, если хэшировать нечего."""
    staging_dir = os.path.join(REPO, "staging", f"{subject}-{nn}")
    os.makedirs(staging_dir, exist_ok=True)
    manifest = {
        "version": 1, "subject": subject, "variant": nn,
        "sourceHash": source_hash, "tasks": [], "files": [], "videos": [],
        "importErrors": [{"sourceRef": r, "what": w, "howToFix": h} for r, w, h in errors],
    }
    tmp = os.path.join(staging_dir, "manifest.json.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, os.path.join(staging_dir, "manifest.json"))


def process_variant(vdir, matrix, report_extra=None):
    name = os.path.basename(vdir)
    m = re.fullmatch(r"([a-z]+)-(\d{2})", name)
    if not m:
        print(f"[skip] {name}: имя не соответствует <subject>-NN")
        return None
    alias, nn = m.group(1), m.group(2)
    subject = ALIAS.get(alias)
    if subject is None:
        print(f"[skip] {name}: неизвестный subject alias {alias!r}")
        return None
    vjson = os.path.join(vdir, "variant.json")
    if not os.path.isfile(vjson):
        print(f"[FAIL] {name}: нет variant.json — вариант не распространяется")
        errors = [(".", "нет variant.json", "создать variant.json")]
        # F4: ошибка видна в manifest, а не теряется молча
        write_error_manifest(name, subject, nn, errors, source_hash=None)
        return {"import_errors": errors, "n_ok": 0}

    report = VariantReport(name, subject)
    try:
        recs, source_hash, fixture = load_variant_json(vjson)
    except (ValueError, json.JSONDecodeError) as e:
        report.import_errors.append((vjson, f"variant.json не разобран: {e}", "исправить variant.json"))
        print(f"[FAIL] {name}: {e}")
        # F4: ошибка парсинга → manifest.importErrors
        write_error_manifest(name, subject, nn, report.import_errors,
                             source_hash=sha256_file(vjson))
        update_gaps_md(report)
        return {"import_errors": report.import_errors, "n_ok": 0}

    rows = matrix.get(subject, {})
    max_n = max(SUBJECT_MAX.get(subject, 27), *rows) if rows else SUBJECT_MAX.get(subject, 27)

    # валидация записей
    by_key, quarantined = {}, 0
    for idx, rec in enumerate(recs):
        if not isinstance(rec, dict) or "n" not in rec:
            report.import_errors.append((f"{vjson}#/tasks/{idx}",
                                         "запись без поля n — карантин", "указать n"))
            quarantined += 1
            continue
        n = rec["n"]
        rec_subj = rec.get("subject")
        if rec_subj and ALIAS.get(rec_subj, rec_subj) != subject:
            report.import_errors.append((f"{vjson}#/tasks/{idx}",
                                         f"subject {rec_subj!r} конфликтует с каталогом {subject!r} — карантин",
                                         "привести subject к каталогу"))
            quarantined += 1
            continue
        if not isinstance(n, int) or not (1 <= n <= max_n):
            report.import_errors.append((f"{vjson}#/tasks/{idx}",
                                         f"n={n!r} вне диапазона 1..{max_n} — карантин", "исправить n"))
            quarantined += 1
            continue
        key = (n, rec.get("part"))
        if key in by_key:
            report.import_errors.append((f"{vjson}#/tasks/{idx}",
                                         f"дубль ключа (n={n}, part={rec.get('part')}) — обе записи в карантине",
                                         "оставить одну запись"))
            by_key[key] = None
            quarantined += 2
            continue
        by_key[key] = rec

    # passage
    passage_text = None
    passage_file = os.path.join(vdir, "data", "text-passage.md")
    if os.path.isfile(passage_file):
        with open(passage_file, encoding="utf-8") as f:
            passage_text = f.read()
    passage_gap_map = parse_passage_gaps(passage_text) if passage_text else []

    # build tasks: все номера матрицы (скелеты для отсутствующих)
    staging_dir = os.path.join(REPO, "staging", f"{subject}-{nn}")
    tasks_dir = os.path.join(staging_dir, "tasks")
    os.makedirs(tasks_dir, exist_ok=True)

    # ресурсы: media/ и data/ → staging, с link'ами
    manifest_files, linked = [], {}   # relpath -> [seedKey]
    for sub in ("media", "data"):
        src_root = os.path.join(vdir, sub)
        if not os.path.isdir(src_root):
            continue
        for root, _, files in os.walk(src_root):
            for fn in sorted(files):
                src = os.path.join(root, fn)
                rel = os.path.relpath(src, vdir)
                dst = os.path.join(staging_dir, rel)
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                if os.path.isfile(src):
                    shutil.copyfile(src, dst)
                    manifest_files.append({
                        "path": rel, "sha256": sha256_file(src),
                        "bytes": os.path.getsize(src), "mime": mime_of(fn),
                        "seedKeys": [],
                    })
    file_index = {f["path"]: f for f in manifest_files}

    written, skipped = 0, 0
    all_ns = sorted(set(list(rows.keys()) + [k[0] for k in by_key if by_key.get(k)]))
    for n in all_ns:
        row = rows.get(n)
        recs_for_n = [r for k, r in by_key.items() if r and k[0] == n]
        if not recs_for_n:
            # задание по матрице без записи → скелет
            recs_for_n = [None]
        for rec in recs_for_n:
            built = build_task(subject, nn, n, row, rec, report, vdir,
                               passage_text, passage_gap_map, file_index)
            if built is None:
                continue
            task, part, seed = built
            # link resources
            if task.get("assets", {}).get("textBlock") and "data/text-passage.md" in file_index:
                if seed not in file_index["data/text-passage.md"]["seedKeys"]:
                    file_index["data/text-passage.md"]["seedKeys"].append(seed)
            for rel in file_index:
                if any(str(fn) in rel for fn in ((rec or {}).get("files") or [])):
                    if seed not in file_index[rel]["seedKeys"]:
                        file_index[rel]["seedKeys"].append(seed)
            # запись (идемпотентно)
            out_path = os.path.join(tasks_dir, f"{seed}.json")
            payload = json.dumps(task, ensure_ascii=False, indent=1) + "\n"
            if os.path.isfile(out_path):
                try:
                    old = json.load(open(out_path, encoding="utf-8"))
                except json.JSONDecodeError:
                    old = None
                if old and old.get("pipelineStatus") in ("reviewed", "published"):
                    skipped += 1
                    continue
                if old and sha256_bytes(payload.encode()) == sha256_file(out_path):
                    skipped += 1
                    continue
            tmp = out_path + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                f.write(payload)
            os.replace(tmp, out_path)
            written += 1

    # unlinked resources → importErrors (major)
    for f in manifest_files:
        if not f["seedKeys"]:
            report.import_errors.append(
                (f"variants/{name}/{f['path']}",
                 f"файл «{f['path']}» не привязан ни к одному заданию",
                 "привязать в raw-записи (files/files_needed)"))

    manifest = {
        "version": 1,
        "subject": subject,
        "variant": nn,
        "sourceHash": source_hash,
        "tasks": [],
        "files": manifest_files,
        "videos": [],
        "importErrors": [{"sourceRef": r, "what": w, "howToFix": h}
                         for r, w, h in report.import_errors],
    }
    if fixture:
        manifest["fixture"] = True  # синтетический/фикстурный вариант — не публиковать
    for fn in sorted(os.listdir(tasks_dir), key=lambda s: (len(s), s)):
        if not fn.endswith(".json"):
            continue
        p = os.path.join(tasks_dir, fn)
        manifest["tasks"].append({
            "seedKey": fn[:-5], "path": f"tasks/{fn}",
            "sha256": sha256_file(p), "pipelineStatus": "draft",
        })
    tmp = os.path.join(staging_dir, "manifest.json.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, os.path.join(staging_dir, "manifest.json"))

    update_gaps_md(report)
    print(f"[ok] {name} → staging/{subject}-{nn}: written={written} skipped={skipped} "
          f"quarantined={quarantined} critical={len(report.critical)} "
          f"noncritical={len(report.noncritical)} importErrors={len(report.import_errors)}")
    return {"written": written, "skipped": skipped, "quarantined": quarantined}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("variants", nargs="*", help="имена вариантов (default: все)")
    args = ap.parse_args()

    matrix = parse_matrix()
    vroot = os.path.join(REPO, "variants")
    names = args.variants or sorted(
        d for d in os.listdir(vroot)
        if os.path.isdir(os.path.join(vroot, d)) and d != "template")
    total_fail = 0
    for name in names:
        vdir = os.path.join(vroot, name)
        if not os.path.isdir(vdir):
            print(f"[FAIL] {name}: каталог не найден")
            total_fail += 1
            continue
        if process_variant(vdir, matrix) is None:
            total_fail += 1
    return 1 if total_fail else 0


if __name__ == "__main__":
    sys.exit(main())
