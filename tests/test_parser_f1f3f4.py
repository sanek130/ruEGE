#!/usr/bin/env python3
"""Регресс-тесты F1/F3/F4 (review-report.md) для parse-variants.py и bank_adapter.py.

Запуск: python3 tests/test_parser_f1f3f4.py   (из корня workspace/ruEGE)
F1: строковые поля (ответы!) переносятся дословно — числовой 0 не теряется,
    ведущие/хвостовые пробелы сохраняются.
F3: assets.files с url=None только если файл реально НЕ скопирован в data/;
    скопированный файл → url из file_index, ложного critical gap нет.
F4: ошибки variant.json (нет файла / не разбирается) попадают в
    staging/<subject>-<nn>/manifest.json → importErrors.
"""
import importlib.util
import json
import os
import shutil
import sys
import tempfile

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, REPO)

import bank_adapter as ba  # noqa: E402


def load_parse_variants():
    """parse-variants.py содержит дефис — грузим через importlib."""
    spec = importlib.util.spec_from_file_location(
        "parse_variants", os.path.join(REPO, "parse-variants.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


pv = load_parse_variants()
FAILED = []


def check(cond, msg):
    if cond:
        print(f"  [ok] {msg}")
    else:
        print(f"  [FAIL] {msg}")
        FAILED.append(msg)


def mk_report(name="rus-01", subject="russian"):
    return pv.VariantReport(name, subject)


def gaps_for(report, field_substr):
    return [g for g in report.critical + report.noncritical if field_substr in g[1]]


# ── F1: parse-variants build_task — ответ дословно ───────────────────────────
def test_f1_parse_variants():
    print("F1 parse-variants: ответ дословно")
    vdir = tempfile.mkdtemp()
    try:
        # числовой 0 → "0", не пусто
        rec = {"n": 1, "raw_text": "Найдите значение выражения.", "answer": 0}
        report = mk_report()
        task, part, seed = pv.build_task("russian", "01", 1, {}, rec, report,
                                         vdir, None, {})
        check(task["answer"] == "0", f"числовой 0 → '0' (получено {task['answer']!r})")
        check(not gaps_for(report, "answer"), "нет gap по ответу при answer=0")

        # ведущие/хвостовые пробелы сохраняются
        rec2 = {"n": 2, "raw_text": "Ответьте.", "answer": " 42 "}
        report2 = mk_report()
        task2, _, _ = pv.build_task("russian", "01", 2, {}, rec2, report2,
                                    vdir, None, {})
        check(task2["answer"] == " 42 ", f"пробелы сохранены (получено {task2['answer']!r})")

        # пустая строка ответа → по-прежнему gap (поведение не сломано)
        rec3 = {"n": 3, "raw_text": "Ответьте.", "answer": ""}
        report3 = mk_report()
        pv.build_task("russian", "01", 3, {}, rec3, report3, vdir, None, {})
        check(bool(gaps_for(report3, "answer")), "пустой ответ → gap (регресс не сломан)")
    finally:
        shutil.rmtree(vdir, ignore_errors=True)


# ── F1: bank_adapter ege-fipi — ответ дословно ───────────────────────────────
def test_f1_bank_adapter():
    print("F1 bank_adapter: ege-fipi ответ дословно")
    tmp = tempfile.mkdtemp()
    try:
        bank = os.path.join(tmp, "bank")
        src = os.path.join(bank, "ege-fipi-enriched")
        os.makedirs(src)
        recs = [
            {"kim_n": 1, "condition_text": "Условие с ответом 0.", "answer": 0,
             "solution_text": "Решение задания 1. Видно, что 0."},
            {"kim_n": 2, "condition_text": "  Условие с пробелами.  ", "answer": " 42 "},
        ]
        with open(os.path.join(src, "math-profil-math-p1.jsonl"), "w", encoding="utf-8") as f:
            for r in recs:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
        ba.BANK = bank
        out = os.path.join(tmp, "variants", "math-profil-90")
        ba.adapter_ege_fipi("math-profil", "90", out)
        with open(os.path.join(out, "variant.json"), encoding="utf-8") as f:
            doc = json.load(f)
        by_n = {t["n"]: t for t in doc["tasks"]}
        check(by_n[1].get("answer") == "0", f"ege-fipi: 0 → '0' (получено {by_n[1].get('answer')!r})")
        check(by_n[2].get("answer") == " 42 ", f"ege-fipi: пробелы ответа сохранены ({by_n[2].get('answer')!r})")
        check(by_n[2].get("raw_text") == "  Условие с пробелами.  ",
              f"ege-fipi: пробелы condition_text сохранены ({by_n[2].get('raw_text')!r})")
    finally:
        ba.BANK = os.path.join(REPO, "parser-bank")
        shutil.rmtree(tmp, ignore_errors=True)


# ── F3: assets.files — url только при реально отсутствующем файле ────────────
def test_f3_assets_files():
    print("F3 parse-variants: assets.files url")
    vdir = tempfile.mkdtemp()
    try:
        rec = {"n": 1, "raw_text": "По рисунку.", "answer": "12", "files": ["chart.png"]}
        # файл скопирован в data/ → url есть, ложного gap нет
        report = mk_report()
        task, _, _ = pv.build_task("russian", "01", 1, {}, rec, report,
                                   vdir, None, {}, file_index={"data/chart.png"})
        fl = task.get("assets", {}).get("files", [])
        check(len(fl) == 1 and fl[0]["url"] == "data/chart.png",
              f"скопированный файл → url из data/ (получено {fl})")
        check(not gaps_for(report, "/assets/files/"), "нет ложного critical gap")

        # файл отсутствует → gap остаётся
        report2 = mk_report()
        task2, _, _ = pv.build_task("russian", "01", 1, {}, rec, report2,
                                    vdir, None, {}, file_index={})
        check(bool(gaps_for(report2, "/assets/files/")), "битый путь → gap (регресс не сломан)")
    finally:
        shutil.rmtree(vdir, ignore_errors=True)


# ── F4: ошибки variant.json → manifest.importErrors ──────────────────────────
def test_f4_import_errors():
    print("F4 parse-variants: importErrors в manifest")
    tmp = tempfile.mkdtemp()
    try:
        pv.REPO = tmp
        os.makedirs(os.path.join(tmp, "docs"), exist_ok=True)
        with open(os.path.join(tmp, "docs", "gaps.md"), "w", encoding="utf-8") as f:
            f.write("# Gaps\n\n## 🔴 Critical\n\n## 🟡 Non-critical\n")

        # вариант без variant.json
        vdir = os.path.join(tmp, "variants", "rus-01")
        os.makedirs(vdir)
        pv.process_variant(vdir, {})
        mp = os.path.join(tmp, "staging", "russian-01", "manifest.json")
        check(os.path.isfile(mp), "manifest.json создан при отсутствии variant.json")
        if os.path.isfile(mp):
            man = json.load(open(mp, encoding="utf-8"))
            check(man.get("tasks") == [], "tasks пуст")
            check(len(man.get("importErrors", [])) == 1, "importErrors содержит ошибку")

        # битый variant.json
        vdir2 = os.path.join(tmp, "variants", "rus-02")
        os.makedirs(vdir2)
        with open(os.path.join(vdir2, "variant.json"), "w", encoding="utf-8") as f:
            f.write("{битый json")
        pv.process_variant(vdir2, {})
        mp2 = os.path.join(tmp, "staging", "russian-02", "manifest.json")
        check(os.path.isfile(mp2), "manifest.json создан при битом variant.json")
        if os.path.isfile(mp2):
            man2 = json.load(open(mp2, encoding="utf-8"))
            ie = man2.get("importErrors", [])
            check(len(ie) >= 1 and "не разобран" in ie[0].get("what", ""),
                  f"importErrors фиксирует ошибку разбора (получено {ie})")
    finally:
        pv.REPO = REPO
        shutil.rmtree(tmp, ignore_errors=True)


# ── reshai: резка пула банка на вариант (--nn = k-й представитель) ────────────
def test_reshai_variant_cut():
    print("reshai: вариант --nn из пула банка")
    tmp = tempfile.mkdtemp()
    try:
        bank = os.path.join(tmp, "bank")
        src = os.path.join(bank, "reshai")
        os.makedirs(src)
        recs = [
            # n=1: три записи разной полноты → nn=1 берёт самую полную, nn=2 — вторую
            {"n": 1, "task_text": "Только условие 1а.", "topic": "t"},
            {"n": 1, "task_text": "Полное 1.", "answer": "А", "explanation": "Разбор 1.", "topic": "t"},
            {"n": 1, "task_text": "Среднее 1.", "answer": "Б", "topic": "t"},
            # n=2: одна запись → для nn=2 номера нет (missing)
            {"n": 2, "task_text": "Единственная 2.", "answer": "В", "topic": "t"},
            # n=NaN и n=None → пропуск
            {"n": float("nan"), "task_text": "Мусор NaN.", "answer": "Г"},
            {"task_text": "Без номера.", "answer": "Д"},
            # n=3: представитель без условия/ответа/разбора → пропуск (empty)
            {"n": 3, "topic": "t"},
        ]
        with open(os.path.join(src, "informatics.jsonl"), "w", encoding="utf-8") as f:
            for r in recs:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
        ba.BANK = bank

        out1 = os.path.join(tmp, "variants", "inf-01")
        rc = ba.adapter_reshai("informatics", "1", out1)
        doc1 = json.load(open(os.path.join(out1, "variant.json"), encoding="utf-8"))
        by_n1 = {t["n"]: t for t in doc1["tasks"]}
        check(rc in (None, 0), "reshai nn=1: код возврата ok")
        check(by_n1[1].get("raw_text") == "Полное 1.",
              f"nn=1: лучший представитель (получено {by_n1[1].get('raw_text')!r})")
        check(2 in by_n1, "nn=1: номер с одной записью попадает в вариант")
        check(3 not in by_n1, "nn=1: пустой представитель (только topic) пропущен")
        check(all(t["n"] != "nan" for t in doc1["tasks"]), "NaN-записи не попали в вариант")

        out2 = os.path.join(tmp, "variants", "inf-02")
        ba.adapter_reshai("informatics", "2", out2)
        doc2 = json.load(open(os.path.join(out2, "variant.json"), encoding="utf-8"))
        by_n2 = {t["n"]: t for t in doc2["tasks"]}
        check(by_n2[1].get("raw_text") == "Среднее 1.",
              f"nn=2: второй по полноте представитель (получено {by_n2[1].get('raw_text')!r})")
        check(2 not in by_n2 and 3 not in by_n2, "nn=2: номера с <2 записями в missing")
        check("номеров [2, 3]" in doc2.get("adapter_note", ""),
              f"adapter_note перечисляет missing (получено {doc2.get('adapter_note')!r})")
    finally:
        ba.BANK = os.path.join(REPO, "parser-bank")
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    test_f1_parse_variants()
    test_f1_bank_adapter()
    test_f3_assets_files()
    test_f4_import_errors()
    test_reshai_variant_cut()
    if FAILED:
        print(f"\n{len(FAILED)} проверок провалено: {FAILED}")
        sys.exit(1)
    print("\nВсе регресс-проверки F1/F3/F4 пройдены.")
