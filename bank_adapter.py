#!/usr/bin/env python3
"""bank_adapter.py — адаптер parser-bank → raw-форма variants/<subject>-NN/.

Перекладывает записи внешних банков (ege-fipi-enriched / kpolyakov / reshai)
в контрактную raw-форму variant.json (variants/template/README-contract.md),
НИЧЕГО не выдумывая: отсутствующие/спорные поля помечаются в comment
(→ meta.gaps через importErrors/парсер) и не заполняются.

Запуск:
  python3 bank_adapter.py ege-fipi math-profil --nn 90 [--out variants/matpro-90]
  python3 bank_adapter.py kpolyakov  math-profil --nn 90
  python3 bank_adapter.py reshai     russian     --nn 01

Имена каталогов: rus-NN, matpro-NN, matbak-NN, inf-NN (см. parse-variants.py ALIAS).
"""

import argparse
import json
import os
import re
import shutil
import sys

REPO = os.path.dirname(os.path.abspath(__file__))
BANK = os.path.join(REPO, "parser-bank")

SUBJ_AL = {"russian": "rus", "math-profil": "matpro", "math-basic": "matbak",
           "informatics": "inf"}
SUBJ_DIRS = {"russian": "russian", "math-profil": "math", "informatics": "informatics",
             "math-basic": "math"}


def load_jsonl(path):
    out = []
    with open(path, encoding="utf-8") as f:
        for ln, line in enumerate(f, 1):
            line = line.strip()
            if not line:
                continue
            try:
                out.append(json.loads(line))
            except json.JSONDecodeError as e:
                print(f"[warn] {path}:{ln} пропущена: {e}", file=sys.stderr)
    return out


def verbatim(v):
    """F1: значение → строка дословно. None → None; числа (включая 0) → str();
    строки без strip — ведущие/хвостовые пробелы и 0 не теряются."""
    if v is None:
        return None
    return v if isinstance(v, str) else str(v)


def has_value(v):
    """F1: наличие значения без or/strip: None и "" = нет; всё остальное (включая 0) = есть."""
    return v is not None and v != ""


# ── ege-fipi-enriched ────────────────────────────────────────────────────────
def adapter_ege_fipi(subject, nn, out_dir):
    """Строго по kim_n. Представитель группы: ответ+решение > ответ > первая."""
    src_dir = os.path.join(BANK, "ege-fipi-enriched")
    if not os.path.isdir(src_dir):
        print(f"[FAIL] ege-fipi: нет каталога {src_dir}", file=sys.stderr)
        return 1
    files = sorted(f for f in os.listdir(src_dir) if f.startswith(f"{subject}-"))
    recs = []
    for fn in files:
        for r in load_jsonl(os.path.join(src_dir, fn)):
            if r.get("kim_n") is not None:
                r["_src"] = f"parser-bank/ege-fipi-enriched/{fn}"
                recs.append(r)
    groups = {}
    for r in recs:
        try:
            groups.setdefault(int(r["kim_n"]), []).append(r)
        except (TypeError, ValueError):
            continue  # kim_n: NaN/мусор → пропуск

    tasks = []
    for n in sorted(groups):
        g = groups[n]
        def score(r):
            a = verbatim(r.get("answer"))
            s = verbatim(r.get("solution_text"))
            return (has_value(a) and has_value(s), has_value(a), r.get("_src", "").endswith("p2.jsonl"))
        best = max(g, key=score)
        rec = {"n": n}
        cond = verbatim(best.get("condition_text"))
        if has_value(cond):
            rec["raw_text"] = cond
        else:
            rec["comment"] = "ege-fipi: нет condition_text"
        ans = verbatim(best.get("answer"))
        if has_value(ans):
            rec["answer"] = ans
        sol = verbatim(best.get("solution_text"))
        if has_value(sol):
            # вычистить шаблонные обрамления (не выдумывая содержимое); дословно, без strip
            sol = re.sub(r"^Решение задания \S+\s*", "", sol)
            sol = re.sub(r"\n*Ответ:\s*.*$", "", sol)
            if sol.strip():
                rec["solutions"] = [{"body": sol, "answer": ans}]
        files_rel = best.get("files_local") or best.get("files") or []
        if files_rel:
            rec["files"] = files_rel
        if best.get("kim_n_confidence"):
            c = f"ege-fipi kim_n_confidence={best['kim_n_confidence']}"
            rec["comment"] = (rec["comment"] + "; " + c) if rec.get("comment") else c
        rec["comment"] = (rec.get("comment", "") + "; src=" + best["_src"]).lstrip("; ")
        tasks.append(rec)

    write_out(out_dir, tasks, note=f"ege-fipi-enriched kim_n=обязателен; {len(recs)} записей → {len(tasks)} номеров")
    copy_files_ege(subject, out_dir)


def copy_files_ege(subject, out_dir):
    src_dir = os.path.join(BANK, "ege-fipi-enriched")
    dst_root = os.path.join(out_dir, "data")
    for fn in os.listdir(src_dir):
        if not fn.startswith(f"{subject}-"):
            continue
        for r in load_jsonl(os.path.join(src_dir, fn)):
            for rel in (r.get("files_local") or []):
                src = os.path.join(BANK, rel)
                if os.path.isfile(src):
                    os.makedirs(dst_root, exist_ok=True)
                    shutil.copyfile(src, os.path.join(dst_root, os.path.basename(rel)))


# ── kpolyakov ────────────────────────────────────────────────────────────────
def adapter_kpolyakov(subject, nn, out_dir):
    """parser-bank/kpolyakov/<task>/entry-*.json; группировка по каталогу задания,
    представитель с answer_source=='run_py' > с answer > первый. Вложения — из _files/."""
    src_root = os.path.join(BANK, "kpolyakov")
    files_root = os.path.join(src_root, "_files")
    groups = {}
    if not os.path.isdir(src_root):
        print(f"[FAIL] kpolyakov: нет каталога {src_root}", file=sys.stderr)
        return 1
    for task_dir in sorted(os.listdir(src_root)):
        tdir = os.path.join(src_root, task_dir)
        if not os.path.isdir(tdir) or task_dir.startswith("_"):
            continue
        for fn in sorted(os.listdir(tdir)):
            if not fn.endswith(".json"):
                continue
            with open(os.path.join(tdir, fn), encoding="utf-8") as f:
                r = json.load(f)
            n = r.get("task") or task_dir
            r["_src"] = f"parser-bank/kpolyakov/{task_dir}/{fn}"
            groups.setdefault(str(n), []).append(r)

    def parse_files(raw):
        if isinstance(raw, list):
            return [str(x) for x in raw]
        if isinstance(raw, str) and raw.strip():
            try:
                v = json.loads(raw)
                return [str(x) for x in v] if isinstance(v, list) else []
            except json.JSONDecodeError:
                return [raw]
        return []

    def clean(v):
        if v is None:
            return None
        if isinstance(v, str) and v.strip() in ("", "None"):
            return None
        return v

    tasks_by_n = {}
    for n, g in sorted(groups.items(), key=lambda kv: int(kv[0]) if str(kv[0]).isdigit() else 999):
        def score(r):
            src = r.get("answer_source")
            return (src == "run_py" or (isinstance(src, str) and src.startswith("run_py")),
                    clean(r.get("answer")) is not None)
        best = max(g, key=score)
        rec = {"n": int(n) if str(n).isdigit() else n}
        stmt = verbatim(best.get("statement"))
        if has_value(stmt):
            rec["raw_text"] = stmt
        ans = clean(best.get("answer"))
        if ans is not None:
            if isinstance(ans, dict):
                rec["answer"] = ", ".join(f"{k}: {v}" for k, v in sorted(ans.items()))
                rec["comment"] = f"kpolyakov: answers — несколько значений ({len(ans)})"
            else:
                rec["answer"] = str(ans)
        sols = []
        code = clean(best.get("solution_code"))
        sfile = clean(best.get("solution_file"))
        sbody = None
        if code:
            sbody = str(code)
        elif sfile:
            cand = os.path.join(files_root, os.path.basename(str(sfile)))
            if os.path.isfile(cand):
                with open(cand, encoding="utf-8") as f:
                    sbody = f.read()
            else:
                rec["comment_gap"] = f"kpolyakov: solution_file «{sfile}» отсутствует в _files/"
        if sbody:
            sols.append({"body": sbody, "method": None,
                         "answer": str(ans) if ans is not None else None})
        if sols:
            rec["solutions"] = sols
        files = parse_files(best.get("files"))
        if files:
            rec["files"] = files
        src_ans = clean(best.get("answer_source"))
        rec["comment"] = "src=" + best["_src"] + "; " + (
            f"answer_source={src_ans}" if src_ans else "answer_source=None")
        tasks_by_n[n] = rec
    write_out(out_dir, list(tasks_by_n.values()),
              note="kpolyakov: группировка по 'task', представитель с run_py")
    # вложения из _files/
    dst_root = os.path.join(out_dir, "data")
    for rec in tasks_by_n.values():
        for rel in rec.get("files", []):
            src = os.path.join(files_root, os.path.basename(str(rel)))
            if os.path.isfile(src):
                os.makedirs(dst_root, exist_ok=True)
                shutil.copyfile(src, os.path.join(dst_root, os.path.basename(rel)))


# ── reshai ──────────────────────────────────────────────────────────────────
def adapter_reshai(subject, nn, out_dir):
    """Резка банка reshai на варианты.

    Банк — пул по темам (~70–120 записей на номер), признак варианта в нём
    отсутствует. Контракт ждёт одну запись на номер, поэтому из каждого
    номера берётся ОДИН представитель: лучшая по полноте (условие+ответ+разбор)
    запись; --nn K = K-й по качеству представитель (вращение по пулу).
    Номера, где записей меньше K, в вариант не попадают и перечисляются в
    adapter_note (→ gaps). Ничего не выдумывается: каждая запись — дословная
    из банка.
    """
    src = os.path.join(BANK, "reshai", f"{subject}.jsonl")
    if not os.path.isfile(src):
        print(f"[FAIL] reshai: нет файла {src}", file=sys.stderr)
        return 1
    groups = {}
    total = skipped = 0
    for r in load_jsonl(src):
        total += 1
        n = r.get("n")
        if n is None:
            skipped += 1
            continue
        try:
            n = int(n)  # NaN/мусор в n → пропуск записи (reshai-файлы содержат n: NaN)
        except (TypeError, ValueError):
            skipped += 1
            continue
        groups.setdefault(n, []).append(r)

    def score(r):
        """Полнота записи: условие+ответ+разбор > ответ > условие; детерминированно."""
        text = verbatim(r.get("task_text"))
        ans = verbatim(r.get("answer"))
        expl = verbatim(r.get("explanation"))
        return (has_value(text) and has_value(ans) and has_value(expl),
                has_value(ans), has_value(text), len(str(expl or "")))

    try:
        k = int(nn)
    except (TypeError, ValueError):
        k = 1
    k = max(1, k)  # nn=00/отрицательный → первый представитель, не g[-1]
    tasks = []
    missing = []
    empty_ns = []
    for n in sorted(groups):
        g = sorted(groups[n], key=score, reverse=True)
        if k > len(g):
            missing.append(n)
            continue
        r = g[k - 1]
        if not (has_value(verbatim(r.get("task_text")))
                or has_value(verbatim(r.get("answer")))
                or has_value(verbatim(r.get("explanation")))):
            empty_ns.append(n)  # представитель без условия/ответа/разбора — мусорный дубль
            continue
        rec = {"n": n}
        text = verbatim(r.get("task_text"))
        if has_value(text):
            rec["raw_text"] = text
        ans = verbatim(r.get("answer"))
        if has_value(ans):
            rec["answer"] = ans
        expl = verbatim(r.get("explanation"))
        if has_value(expl):
            rec["solutions"] = [{"body": expl, "answer": rec.get("answer")}]
        opts = r.get("options")
        if opts:
            rec["options"] = opts
        ct = r.get("common_text")
        if ct:
            rec["comment"] = f"reshai: common_text (общий текст) — приложить вручную; topic={r.get('topic')}"
        else:
            rec["comment"] = f"reshai: difficulty={r.get('difficulty')}; url={r.get('url')}"
        tasks.append(rec)
    note = (f"reshai {subject}: сборка варианта {nn} из пула банка "
            f"(записей всего: {total}, пропущено без n: {skipped}, "
            f"уникальных номеров: {len(groups)}; taken: {k}-й представитель по полноте)")
    if missing:
        note += f"; НЕТ записей для номеров {missing} (в пуле < {k} шт.)"
    if empty_ns:
        note += f"; пустые представители пропущены для номеров {empty_ns}"
    write_out(out_dir, tasks, note=note)


def write_out(out_dir, tasks, note=""):
    os.makedirs(out_dir, exist_ok=True)
    doc = {"adapter_note": note, "tasks": tasks}
    tmp = os.path.join(out_dir, "variant.json.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, os.path.join(out_dir, "variant.json"))
    print(f"[ok] {out_dir}/variant.json: {len(tasks)} raw-записей ({note})")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("bank", choices=["ege-fipi", "kpolyakov", "reshai"])
    ap.add_argument("subject", choices=sorted(SUBJ_AL))
    ap.add_argument("--nn", required=True, help="номер варианта (NN)")
    ap.add_argument("--out", help="каталог variants/<alias>-NN (default: авто)")
    args = ap.parse_args()
    alias = SUBJ_AL[args.subject]
    out = args.out or os.path.join(REPO, "variants", f"{alias}-{args.nn}")
    if not re.fullmatch(r"[a-z]+-\d{2}", os.path.basename(out)):
        print(f"[FAIL] --out должен быть variants/<alias>-NN, получено {out}", file=sys.stderr)
        return 1
    if os.path.exists(out) and os.listdir(out):
        print(f"[FAIL] {out} не пуст — удалить/выбрать другой каталог", file=sys.stderr)
        return 1
    adapter = {"ege-fipi": adapter_ege_fipi, "kpolyakov": adapter_kpolyakov,
               "reshai": adapter_reshai}[args.bank]
    return adapter(args.subject, args.nn, out) or 0


if __name__ == "__main__":
    sys.exit(main())
