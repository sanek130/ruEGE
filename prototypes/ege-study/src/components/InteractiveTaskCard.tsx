import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Eraser,
  Flag,
  HelpCircle,
  Highlighter,
  Lightbulb,
  PenTool,
  Redo2,
  RotateCcw,
  Sparkles,
  Type,
  Undo2,
  X,
} from "lucide-react";
import {
  JOIN,
  PUNCT_CYCLE,
  parseBody,
  wordText,
  type GapDef,
  type ParsedBody,
  type ParsedLine,
  type SlotDef,
  type WordItem,
} from "@shared/dsl.js";
import { essayMetrics } from "@shared/essay.js";
import { scoreAnswer } from "@shared/scoring.js";
import { russian } from "@shared/subjects/russian.js";
import { GlassButton } from "@/components/liquid-glass";
import { EngineToolDock, SolutionTabs } from "@/components/EngineTools";
import { LegendModal } from "@/components/RuleModal";
import {
  BR,
  ESSAY_CHECKS,
  GROUPS,
  GROUP_NAME,
  MEMBERS,
  MORPH,
  MORPH_FOR,
  POS,
  QUICK_MARKS_BY_N,
  SHORT_MARK_LABELS,
  TASK_TIPS,
  VOWEL_RE,
  clampPopoverPos,
  gapDisplay,
  keyToLetter,
  leftLetter,
  pluralPara,
  pluralWords,
  rightNum,
  wordLabel,
  wordScope,
} from "@/components/task-markup-constants";
import {
  getRussianTaskMeta,
  type CatalogPassage,
  type CatalogRule,
  type CatalogTask,
} from "@/lib/catalog";
import { MarkdownBlock } from "@/lib/markdown";
import {
  createEmptyTaskState,
  readStored,
  readTaskState,
  writeStored,
  writeTaskState,
  type TaskMarkupState,
  type WordAnnotation,
} from "@/lib/storage";

type PopoverState =
  | null
  | { type: "gap"; gapId: string; rect: DOMRect }
  | { type: "word"; wordId: string; parsedKey: string; rect: DOMRect }
  | { type: "group"; a: string; b: string; rect: DOMRect }
  | { type: "rule"; wordId: string; parsedKey: string; rect: DOMRect };

export function InteractiveTaskCard({
  task,
  passage,
  rulesMap,
  bookmarked,
  flagged,
  showFlag,
  deadline,
  onToggleBookmark,
  onToggleFlag,
  onAttempt,
  onOpenRule,
  onNext,
  nextLabel,
}: {
  task: CatalogTask;
  passage?: CatalogPassage | null;
  rulesMap: Record<string, CatalogRule>;
  bookmarked: boolean;
  flagged?: boolean;
  showFlag?: boolean;
  deadline?: number | null;
  onToggleBookmark: () => void;
  onToggleFlag?: () => void;
  onAttempt: (result: {
    correct: boolean;
    partial?: boolean;
    score: number;
    max: number;
    answer: string;
  }) => void;
  onOpenRule: (ruleKey: string) => void;
  onNext?: () => void;
  nextLabel?: string;
}) {
  const meta = useMemo(
    () => (task.subject === "russian" ? getRussianTaskMeta(task.n) : null),
    [task.subject, task.n],
  );
  const answerType = task.answerType || meta?.answer || "digits";
  const auto = answerType === "word" ? null : (meta?.auto ?? null);
  const nnForAnswer = useMemo(
    () =>
      /одн[ау] (?:буква )?н(?![А-ЯЁ])|буква н(?![А-ЯЁ])/iu.test(task.instruction || "")
        ? "н"
        : "нн",
    [task.instruction],
  );
  const emphasis = Boolean(meta?.hintCaps);
  const isEmph = useCallback(
    (txt: string) => {
      if (!emphasis) return false;
      const letters = String(txt).replace(/[^А-Яа-яЁё]/g, "");
      if (letters.length < 2) return false;
      return /[А-ЯЁ]/.test(letters.slice(1));
    },
    [emphasis],
  );

  const [state, setState] = useState<TaskMarkupState>(() => readTaskState(task.id));
  const [past, setPast] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [verdict, setVerdict] = useState<null | {
    correct: boolean;
    partial?: boolean;
    score: number;
    max: number;
    manual?: boolean;
    empty?: boolean;
  }>(null);
  const [brush, setBrush] = useState(false);
  const [quickMark, setQuickMark] = useState("");
  const [stressMode, setStressMode] = useState(false);
  const [drawOpen, setDrawOpen] = useState(() => readTaskState(task.id).strokes.length > 0);
  const [activeStroke, setActiveStroke] = useState<string[] | null>(null);
  const [popover, setPopover] = useState<PopoverState>(null);
  const [legendOpen, setLegendOpen] = useState(false);
  const [hintIndex, setHintIndex] = useState(0);
  const [wholePassage, setWholePassage] = useState(false);
  const [passageOpen, setPassageOpen] = useState(true);
  const [focusedSentence, setFocusedSentence] = useState<string | null>(null);
  const [matchSel, setMatchSel] = useState<number | null>(null);
  const [essayNotice, setEssayNotice] = useState("");
  const [dragRange, setDragRange] = useState<{ a: string; b: string } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [freeGapInput, setFreeGapInput] = useState("");
  const [wordNoteDraft, setWordNoteDraft] = useState("");
  const codeStarter = useMemo(
    () => `# ${task.topic}\n# Напишите решение и запустите его (Ctrl+Enter)\n\n`,
    [task.topic],
  );
  const [toolTab, setToolTab] = useState(() => task.tools?.[0] || "");
  const [code, setCode] = useState(() => readStored(`code:${task.id}`, codeStarter));

  useEffect(() => {
    writeStored(`code:${task.id}`, code);
  }, [task.id, code]);

  const openCode = useCallback(
    (sample?: string) => {
      if (sample) setCode(sample);
      setToolTab("codeEditor");
      requestAnimationFrame(() =>
        document.getElementById(`tools-${task.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    },
    [task.id],
  );

  const cardRef = useRef<HTMLDivElement>(null);
  const answerInputRef = useRef<HTMLInputElement>(null);
  const drawSvgRef = useRef<SVGSVGElement>(null);
  const matchGridRef = useRef<HTMLDivElement>(null);
  const [matchCurves, setMatchCurves] = useState<
    Array<{ li: number; rn: string; d: string; x1: number; y1: number; x2: number; y2: number; status: "" | "ok" | "bad" }>
  >([]);

  useEffect(() => {
    const loaded = readTaskState(task.id);
    setState(loaded);
    setPast([]);
    setFuture([]);
    setRevealed(false);
    setVerdict(null);
    setBrush(false);
    setQuickMark("");
    setStressMode(false);
    setDrawOpen(loaded.strokes.length > 0);
    setPopover(null);
    setHintIndex(0);
    setFocusedSentence(null);
    setMatchSel(null);
    setEssayNotice("");
    setElapsed(0);
  }, [task.id]);

  useEffect(() => {
    writeTaskState(task.id, state);
  }, [task.id, state]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsed((s) => s + 1);
      if (deadline) setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [deadline, task.id]);

  const remainingSec = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;

  const parsedBody = useMemo(
    () =>
      parseBody(task.body || "", {
        n: task.n,
        letters: meta?.letters,
        join: meta?.join,
        auto,
        prefix: "",
        nnValue: nnForAnswer,
        answer: revealed && task.answer ? task.answer : undefined,
      }),
    [task.body, task.n, task.answer, meta?.letters, meta?.join, auto, nnForAnswer, revealed],
  );

  const parsedPassage = useMemo(
    () =>
      passage?.body
        ? parseBody(passage.body, {
            n: 0,
            letters: meta?.letters,
            join: meta?.join,
            auto: auto === "sentences" ? "sentences" : null,
            prefix: "P",
          })
        : null,
    [passage?.body, meta?.letters, meta?.join, auto],
  );

  const parsedMatching = useMemo(() => {
    if (!task.matching) return { left: [] as ParsedBody[], right: [] as ParsedBody[] };
    return {
      left: (task.matching.left || []).map((value, i) =>
        parseBody(value.replace(/^\s*(?:[А-ЯЁ]|\d+)\)\s*/i, ""), { prefix: `Mleft${i}-` }),
      ),
      right: (task.matching.right || []).map((value, i) =>
        parseBody(value.replace(/^\s*(?:[А-ЯЁ]|\d+)\)\s*/i, ""), { prefix: `Mright${i}-` }),
      ),
    };
  }, [task.matching]);

  const parsedLookup = useMemo(() => {
    const map: Record<string, ParsedBody> = { body: parsedBody };
    if (parsedPassage) map.passage = parsedPassage;
    parsedMatching.left.forEach((p, i) => { map[`Mleft${i}`] = p; });
    parsedMatching.right.forEach((p, i) => { map[`Mright${i}`] = p; });
    return map;
  }, [parsedBody, parsedPassage, parsedMatching]);

  const { allGaps, wordIndex, wordsMap } = useMemo(() => {
    const gaps: Record<string, GapDef> = { ...parsedBody.gaps };
    if (parsedPassage) Object.assign(gaps, parsedPassage.gaps);
    for (const p of [...parsedMatching.left, ...parsedMatching.right]) Object.assign(gaps, p.gaps);
    const wIdx: Record<string, number> = {};
    const wMap: Record<string, WordItem> = {};
    for (const p of [parsedBody, parsedPassage, ...parsedMatching.left, ...parsedMatching.right]) {
      if (!p) continue;
      let i = 0;
      for (const ln of p.lines) {
        for (const it of ln.items) {
          if (it.t === "w") {
            wIdx[it.id] = i++;
            wMap[it.id] = it;
          }
        }
      }
    }
    return { allGaps: gaps, wordIndex: wIdx, wordsMap: wMap };
  }, [parsedBody, parsedPassage, parsedMatching]);

  const computeAutoAnswer = useCallback(
    (s: TaskMarkupState): string => {
      if (answerType === "essay") return s.essay || "";
      const num = (a: string | number, b: string | number) => Number(a) - Number(b);
      if (auto === "rows") return [...s.rows].sort(num).join("");
      if (auto === "nn") {
        return Object.values(parsedBody.gaps)
          .filter((g) => g.kind === "nn" && g.label && s.gaps[g.id] === nnForAnswer)
          .map((g) => g.label as string)
          .sort(num)
          .join("");
      }
      if (auto === "commas") {
        return Object.values(parsedBody.slots)
          .filter((sl) => sl.label && s.slots[sl.id] === ",")
          .map((sl) => sl.label as string)
          .sort(num)
          .join("");
      }
      if (auto === "sentences") return [...s.nums].sort(num).join(",");
      if (auto === "links" && task.matching) {
        return task.matching.left.map((_, i) => s.links[i] || "").join("").trim();
      }
      return s.answer || "";
    },
    [answerType, auto, parsedBody, nnForAnswer, task.matching],
  );

  const commit = useCallback(
    (mutator: (draft: TaskMarkupState) => void) => {
      setState((prev) => {
        const snap = JSON.stringify(prev);
        setPast((p) => (p.length >= 200 ? [...p.slice(1), snap] : [...p, snap]));
        setFuture([]);
        const next = JSON.parse(snap) as TaskMarkupState;
        mutator(next);
        if (!next.answerManual) next.answer = computeAutoAnswer(next);
        return next;
      });
    },
    [computeAutoAnswer],
  );

  const undo = useCallback(() => {
    setPast((p) => {
      if (!p.length) return p;
      const prevSnap = p[p.length - 1];
      setState((cur) => {
        setFuture((f) => [...f, JSON.stringify(cur)]);
        return JSON.parse(prevSnap) as TaskMarkupState;
      });
      return p.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (!f.length) return f;
      const nextSnap = f[f.length - 1];
      setState((cur) => {
        setPast((p) => [...p, JSON.stringify(cur)]);
        return JSON.parse(nextSnap) as TaskMarkupState;
      });
      return f.slice(0, -1);
    });
  }, []);

  const clearAll = useCallback(() => {
    commit((draft) => { Object.assign(draft, createEmptyTaskState()); });
    setPopover(null);
  }, [commit]);

  const toggleBrush = useCallback((marker = "") => {
    setBrush((prev) => (marker === quickMark ? !prev : true));
    setQuickMark((prev) => (marker === prev && brush ? "" : marker));
    setStressMode(false);
  }, [quickMark, brush]);

  const toggleStress = useCallback(() => {
    setStressMode((prev) => {
      if (!prev) {
        setBrush(false);
        setQuickMark("");
      }
      return !prev;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setPopover(null); return; }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.code === "KeyY") {
        e.preventDefault(); redo();
      } else if (e.altKey && e.code === "KeyB") {
        e.preventDefault(); toggleBrush();
      } else if (e.altKey && e.code === "KeyD") {
        e.preventDefault(); setDrawOpen((v) => !v);
      } else if (e.altKey && e.code === "KeyA") {
        e.preventDefault(); answerInputRef.current?.focus();
      } else if (e.altKey && e.code === "KeyU" && task.n === 4) {
        e.preventDefault(); toggleStress();
      } else if (e.altKey && e.code === "KeyX") {
        e.preventDefault(); clearAll();
      } else if (e.key === "F1") {
        e.preventDefault(); setLegendOpen(true);
      } else if (
        !e.altKey && !e.ctrlKey && !e.metaKey && matchSel != null && /^[1-9]$/.test(e.key) &&
        task.matching?.right.some((t, i) => rightNum(t, i) === e.key)
      ) {
        e.preventDefault();
        const chosen = e.key;
        commit((s) => { s.links[matchSel] = chosen; });
        setMatchSel(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, toggleBrush, toggleStress, clearAll, task.n, task.matching, matchSel, commit]);

  useEffect(() => {
    if (!popover) return;
    const onDown = (e: MouseEvent) => {
      if ((e.target as HTMLElement | null)?.closest("[data-task-popover]")) return;
      setPopover(null);
    };
    const timer = window.setTimeout(() => document.addEventListener("mousedown", onDown), 0);
    return () => { window.clearTimeout(timer); document.removeEventListener("mousedown", onDown); };
  }, [popover]);

  const correctAnswer = String(task.answer || "");
  const correctDigits = useMemo(() => new Set(correctAnswer.replace(/\D/g, "").split("").filter(Boolean)), [correctAnswer]);
  const correctNums = useMemo(
    () => new Set(task.n === 21 ? [...correctAnswer.replace(/\D/g, "")] : correctAnswer.split(/[^0-9]+/).filter(Boolean)),
    [correctAnswer, task.n],
  );

  const verdictGap = useCallback(
    (gp: GapDef, v: string | undefined): "" | "ok" | "bad" | "miss" => {
      if (!revealed || gp.correct == null) return "";
      if (v == null || v === "") return gp.correct === "" && v === "" ? "ok" : "miss";
      return v === gp.correct || (gp.correct === "" && v === "_") ? "ok" : "bad";
    },
    [revealed],
  );

  const groupsAt = useCallback(
    (wid: string) => {
      const idx = wordIndex[wid];
      const scope = wordScope(wid);
      return state.groups.filter((g) => wordScope(g.a) === scope && wordIndex[g.a] <= idx && idx <= wordIndex[g.b]);
    },
    [state.groups, wordIndex],
  );

  const applyGroup = useCallback(
    (a: string, b: string, k: string) => {
      if (wordScope(a) !== wordScope(b)) return;
      let lo = a, hi = b;
      if (wordIndex[lo] > wordIndex[hi]) [lo, hi] = [hi, lo];
      commit((s) => {
        const existing = s.groups.findIndex((g) => g.a === lo && g.b === hi && g.k === k);
        if (existing >= 0) s.groups.splice(existing, 1);
        else {
          if (k.startsWith("hl-")) s.groups = s.groups.filter((g) => !(g.a === lo && g.b === hi && g.k.startsWith("hl-")));
          s.groups.push({ a: lo, b: hi, k });
        }
      });
    },
    [commit, wordIndex],
  );

  const setGap = useCallback(
    (gp: GapDef, value: string | null, advance: boolean) => {
      commit((s) => {
        if (value == null) delete s.gaps[gp.id];
        else s.gaps[gp.id] = value;
      });
      setPopover(null);
      setFreeGapInput("");
      if (advance) {
        const ids = Object.keys(allGaps);
        const next = ids[ids.indexOf(gp.id) + 1];
        if (next) requestAnimationFrame(() => cardRef.current?.querySelector<HTMLButtonElement>(`[data-gid="${next}"]`)?.focus());
      }
    },
    [commit, allGaps],
  );

  const passagesByNumber = useMemo(() => {
    const map = new Map<string, ParsedLine["items"]>();
    if (!parsedPassage) return map;
    let curNum: string | null = null;
    for (const line of parsedPassage.lines) {
      for (const item of line.items) {
        if (item.t === "num") {
          curNum = item.v;
          if (!map.has(curNum)) map.set(curNum, []);
        } else if (curNum) map.get(curNum)!.push(item);
      }
    }
    return map;
  }, [parsedPassage]);

  const sentenceText = useCallback(
    (n: string | number) => {
      if (!parsedPassage) return "";
      const items = passagesByNumber.get(String(n));
      if (!items) return "";
      return items.map((it) => (it.t === "w" ? wordText(it, parsedPassage.gaps, state.gaps) : it.t === "s" ? " " : it.t === "p" ? it.v : "")).join("").trim();
    },
    [parsedPassage, passagesByNumber, state.gaps],
  );

  const wordRangeText = useCallback(
    (from: string, to: string) => {
      if (!parsedPassage) return "";
      const items = parsedPassage.lines.flatMap((l) => [...l.items, { t: "s" as const, id: "" }]);
      const start = items.findIndex((it) => it.t === "w" && it.id === from);
      const end = items.findIndex((it) => it.t === "w" && it.id === to);
      if (start < 0 || end < start) return "";
      return items.slice(start, end + 1).map((it) => (it.t === "w" ? wordText(it, parsedPassage.gaps, state.gaps) : it.t === "s" ? " " : it.t === "p" ? it.v : it.t === "num" ? ` (${it.v}) ` : "")).join("").trim();
    },
    [parsedPassage, state.gaps],
  );

  const relevantRanges = useMemo(() => {
    if (!parsedPassage) return [] as Array<[number, number]>;
    const dir = `${task.instruction} ${task.body}`;
    const found = [...dir.matchAll(/(?:предложени[а-яё]*|предл\.)\s*(\d{1,2})(?:\s*[–—-]\s*(\d{1,2}))?/gi)]
      .map(([, from, to]) => [Number(from), Number(to || from)] as [number, number])
      .filter(([from]) => passagesByNumber.has(String(from)));
    return [...new Map(found.map((pair) => [pair.join("-"), pair])).values()];
  }, [parsedPassage, task.instruction, task.body, passagesByNumber]);

  const passageSections = useMemo(() => {
    if (!parsedPassage) return { paras: [] as Array<{ lines: ParsedLine[]; nums: string[]; interactive: boolean }>, vis: [] as boolean[], hidden: 0 };
    const paras: Array<{ lines: ParsedLine[]; nums: string[]; interactive: boolean }> = [];
    let cur: { lines: ParsedLine[]; nums: string[]; interactive: boolean } | null = null;
    for (const ln of parsedPassage.lines) {
      const startsNum = ln.items?.[0]?.t === "num";
      if (ln.empty || (startsNum && cur && cur.nums.length)) { cur = null; if (ln.empty) continue; }
      if (!cur) { cur = { lines: [], nums: [], interactive: false }; paras.push(cur); }
      cur.lines.push(ln);
      for (const it of ln.items) {
        if (it.t === "num") cur.nums.push(it.v);
        if (it.t === "slot" || (it.t === "w" && it.segs.some((sg) => sg.t === "g"))) cur.interactive = true;
      }
    }
    const list = paras.length ? paras : [{ lines: parsedPassage.lines.filter((l) => !l.empty), nums: [], interactive: true }];
    const vis = list.map((p) => {
      if (p.interactive) return true;
      if (!relevantRanges.length) return false;
      return p.nums.some((v) => relevantRanges.some(([from, to]) => Number(v) >= (task.n === 26 ? from - 1 : from) && Number(v) <= to));
    });
    const focused = vis.some(Boolean);
    return { paras: list, vis: focused ? vis : list.map(() => true), hidden: focused ? vis.filter((v) => !v).length : 0 };
  }, [parsedPassage, relevantRanges, task.n]);

  const addEssayRef = useCallback(
    (raw: string) => {
      const excerpt = raw.trim().slice(0, 1200);
      if (!excerpt || state.essayRefs.includes(excerpt)) return;
      if (state.essayRefs.length >= 2) {
        setEssayNotice("В плане уже закреплены 2 примера. Удалите один, чтобы добавить новый.");
        return;
      }
      setEssayNotice("");
      commit((s) => { s.essayRefs.push(excerpt); });
    },
    [state.essayRefs, commit],
  );

  const jumpToSentence = useCallback((num: number) => {
    setPassageOpen(true);
    setWholePassage(true);
    setFocusedSentence(String(num));
    requestAnimationFrame(() => cardRef.current?.querySelector(`[data-sentence="${num}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  }, []);

  const handleMouseUpSelection = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      if (brush) return;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) return;
      const range = sel.getRangeAt(0);
      const ws = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-wid]")].filter((el) => range.intersectsNode(el));
      if (!ws.length) return;
      const a = ws[0].dataset.wid!, b = ws[ws.length - 1].dataset.wid!;
      if (wordScope(a) !== wordScope(b)) return;
      setPopover({ type: "group", a, b, rect: range.getBoundingClientRect() });
    },
    [brush],
  );

  const handleBrushPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!brush) return;
      const target = (e.target as HTMLElement).closest<HTMLElement>("[data-wid]");
      if (!target?.dataset.wid) return;
      e.preventDefault();
      setDragRange({ a: target.dataset.wid, b: target.dataset.wid });
    },
    [brush],
  );

  const handleBrushPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!dragRange) return;
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.<HTMLElement>("[data-wid]");
      if (el?.dataset.wid && wordScope(el.dataset.wid) === wordScope(dragRange.a) && el.dataset.wid !== dragRange.b) {
        setDragRange({ a: dragRange.a, b: el.dataset.wid });
      }
    },
    [dragRange],
  );

  useEffect(() => {
    if (!dragRange) return;
    const onUp = () => {
      const { a, b } = dragRange;
      setDragRange(null);
      if (quickMark) applyGroup(a, b, quickMark);
      else {
        const el = cardRef.current?.querySelector<HTMLElement>(`[data-wid="${b}"]`);
        if (el) setPopover({ type: "group", a, b, rect: el.getBoundingClientRect() });
      }
    };
    window.addEventListener("pointerup", onUp, { once: true });
    return () => window.removeEventListener("pointerup", onUp);
  }, [dragRange, quickMark, applyGroup]);

  const recomputeCurves = useCallback(() => {
    const grid = matchGridRef.current;
    if (!grid || !task.matching) { setMatchCurves([]); return; }
    const gr = grid.getBoundingClientRect();
    const correctArr = revealed ? [...correctAnswer.replace(/\D/g, "")] : null;
    const next: typeof matchCurves = [];
    for (const [liStr, rn] of Object.entries(state.links)) {
      const li = Number(liStr);
      const L = grid.querySelector<HTMLElement>(`[data-left="${li}"]`);
      const R = grid.querySelector<HTMLElement>(`[data-right="${rn}"]`);
      if (!L || !R) continue;
      const a = L.getBoundingClientRect(), b = R.getBoundingClientRect();
      if (b.left < a.right - 4) continue;
      const x1 = a.right - gr.left, y1 = a.top + Math.min(a.height / 2, 24) - gr.top;
      const x2 = b.left - gr.left, y2 = b.top + b.height / 2 - gr.top;
      const cx = (x1 + x2) / 2;
      const d = `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`;
      const status = correctArr ? (correctArr[li] === rn ? "ok" : "bad") : "";
      next.push({ li, rn, d, x1, y1, x2, y2, status });
    }
    setMatchCurves(next);
  }, [task.matching, state.links, revealed, correctAnswer]);

  useLayoutEffect(() => {
    const raf = requestAnimationFrame(recomputeCurves);
    window.addEventListener("resize", recomputeCurves);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", recomputeCurves); };
  }, [recomputeCurves]);

  const drawPoint = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = drawSvgRef.current!.getBoundingClientRect();
    return `${Math.max(0, Math.min(1000, Math.round(((e.clientX - rect.left) * 1000) / rect.width)))},${Math.max(0, Math.min(200, Math.round(((e.clientY - rect.top) * 200) / rect.height)))}`;
  };
  const onDrawDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!e.isPrimary || e.button !== 0 || state.strokes.length >= 28) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveStroke([drawPoint(e)]);
  };
  const onDrawMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!activeStroke || !e.currentTarget.hasPointerCapture(e.pointerId) || activeStroke.length >= 96) return;
    const pt = drawPoint(e);
    if (pt !== activeStroke[activeStroke.length - 1]) setActiveStroke([...activeStroke, pt]);
  };
  const onDrawUp = () => {
    if (!activeStroke) return;
    const pts = activeStroke;
    setActiveStroke(null);
    if (pts.length > 1) commit((s) => s.strokes.push(pts));
  };

  const handleCheck = (e?: FormEvent) => {
    e?.preventDefault();
    if (remainingSec === 0) return;
    const given = answerType === "essay" ? state.essay : state.answer;
    const res = scoreAnswer({ answer: task.answer, answerType, max: task.max ?? meta?.max ?? 1, n: task.n, auto }, given);
    setVerdict(res);
    setRevealed(true);
    if (!res.empty) onAttempt({ correct: res.correct, partial: res.partial, score: res.score, max: res.max, answer: given });
  };

  const renderLines = (parsed: ParsedBody, parsedKey: string, isPassage: boolean, lines: ParsedLine[] = parsed.lines) => {
    const dragBounds = dragRange && wordIndex[dragRange.a] != null && wordIndex[dragRange.b] != null
      ? [Math.min(wordIndex[dragRange.a], wordIndex[dragRange.b]), Math.max(wordIndex[dragRange.a], wordIndex[dragRange.b])]
      : null;

    return lines.map((ln) => {
      if (ln.empty) return <div key={ln.id} className="h-3" />;
      const isRowSelectable = ln.row != null && !isPassage && auto === "rows";
      const rowOn = ln.row != null && state.rows.includes(ln.row);
      const rowVerdict = revealed && isRowSelectable && ln.row != null
        ? correctDigits.has(String(ln.row)) ? (rowOn ? "ok" : "miss") : rowOn ? "bad" : ""
        : "";
      let prevWord: string | null = null;

      return (
        <div key={ln.id} className={`task-line ${ln.row != null ? "is-row" : ""} ${ln.heading ? "is-head" : ""} ${rowOn ? "row-on" : ""} ${rowVerdict ? `row-${rowVerdict}` : ""}`}>
          {ln.row != null && !isPassage && !isRowSelectable && <span className="row-num">{ln.row})</span>}
          {isRowSelectable && ln.row != null && (
            <button
              type="button"
              aria-pressed={rowOn}
              aria-label={`Вариант ${ln.row}${rowOn ? ", выбран" : ""}`}
              className={`row-check ${rowOn ? "is-on" : ""} ${rowVerdict ? `v-${rowVerdict}` : ""}`}
              onClick={() => commit((s) => { const r = ln.row!; s.rows = s.rows.includes(r) ? s.rows.filter((x) => x !== r) : [...s.rows, r]; })}
            >
              <span className="row-box">{rowOn && <Check className="size-3.5" />}</span>
              <span className="row-num">{ln.row})</span>
            </button>
          )}
          <span className="task-line-content">
            {ln.items.map((it, idx) => {
              if (it.t === "w") {
                const ann = state.words[it.id];
                const grp = groupsAt(it.id);
                const openBr = state.groups.filter((g) => g.a === it.id && BR[g.k]);
                const closeBr = state.groups.filter((g) => g.b === it.id && BR[g.k]);
                const isDrag = Boolean(dragRange && dragBounds && wordScope(it.id) === wordScope(dragRange.a) && wordIndex[it.id] >= dragBounds[0] && wordIndex[it.id] <= dragBounds[1]);
                const plain = it.segs.filter((sg): sg is { t: "x"; v: string } => sg.t === "x").map((sg) => sg.v).join("");
                const label = wordLabel(ann);
                const tip = [
                  ann?.member ? MEMBERS.find((m) => m[0] === ann.member)?.[1] : "",
                  ann?.pos ? POS.find((p) => p[0] === ann.pos)?.[2] : "",
                  ann?.note ? `Заметка: ${ann.note}` : "",
                  ...grp.map((g) => GROUP_NAME[g.k] || ""),
                ].filter(Boolean).join(" · ");
                const cls = ["rw", ann?.underline && "is-underlined", ann?.member && `m-${ann.member}`, ann?.mark && `mark-${ann.mark}`, isEmph(plain) && "is-emph", isDrag && "is-dragging", ...grp.map((g) => `g-${g.k}`)].filter(Boolean).join(" ");
                prevWord = it.id;
                let charPos = 0;

                return (
                  <Fragment key={it.id}>
                    {openBr.map((g, bi) => <span key={`ob-${bi}`} className={`gbr gbr-${g.k}`}>{BR[g.k][0]}</span>)}
                    <span
                      data-wid={it.id}
                      className={cls}
                      title={tip || undefined}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest("[data-gid]")) return;
                        const sel = window.getSelection();
                        if (sel && !sel.isCollapsed && sel.toString().trim()) return;
                        if (brush) return;
                        setWordNoteDraft(ann?.note || "");
                        setPopover({ type: "word", wordId: it.id, parsedKey, rect: e.currentTarget.getBoundingClientRect() });
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setPopover({ type: "rule", wordId: it.id, parsedKey, rect: new DOMRect(e.clientX, e.clientY, 0, 0) });
                      }}
                    >
                      {label && <span className="rw-label">{label}</span>}
                      <span className="rw-text">
                        {it.segs.map((sg, sgi) => {
                          if (sg.t === "x") {
                            const segStart = charPos;
                            charPos += sg.v.length;
                            if (stressMode && task.n === 4) {
                              return (
                                <Fragment key={sgi}>
                                  {[...sg.v].map((ch, ci) => {
                                    const pos = segStart + ci;
                                    return VOWEL_RE.test(ch) ? (
                                      <button
                                        key={ci}
                                        type="button"
                                        aria-pressed={ann?.stress === pos}
                                        className={`vowel-btn ${ann?.stress === pos ? "is-stressed" : ""}`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          commit((s) => {
                                            const w = (s.words[it.id] ||= {});
                                            if (w.stress === pos) delete w.stress; else w.stress = pos;
                                          });
                                        }}
                                      >
                                        {ch}
                                      </button>
                                    ) : <Fragment key={ci}>{ch}</Fragment>;
                                  })}
                                </Fragment>
                              );
                            }
                            if (ann?.stress != null && ann.stress >= segStart && ann.stress < segStart + sg.v.length) {
                              const k = ann.stress - segStart;
                              return <Fragment key={sgi}>{sg.v.slice(0, k)}<span className="rw-stress">{sg.v[k]}</span>{sg.v.slice(k + 1)}</Fragment>;
                            }
                            return <Fragment key={sgi}>{sg.v}</Fragment>;
                          }
                          const gp = parsed.gaps[sg.id];
                          const val = state.gaps[gp.id];
                          const vg = verdictGap(gp, val);
                          const joinCls = gp.kind === "join" && val != null ? `join-${val === "" ? "slit" : val === " " ? "razd" : "def"}` : "";
                          return (
                            <button
                              key={gp.id}
                              type="button"
                              data-gid={gp.id}
                              title={revealed && gp.note ? gp.note : undefined}
                              className={`rgap rgap-${gp.kind} ${val != null ? "is-filled" : ""} ${vg ? `v-${vg}` : ""} ${joinCls}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                const opts = gp.kind === "join" ? Object.keys(JOIN) : gp.options;
                                if (gp.kind === "letter" && opts.length === 1) { setGap(gp, opts[0], true); return; }
                                setFreeGapInput("");
                                setPopover({ type: "gap", gapId: gp.id, rect: e.currentTarget.getBoundingClientRect() });
                              }}
                              onKeyDown={(e) => {
                                if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                                  const ch = keyToLetter(e.key);
                                  if (ch && (gp.free || gp.options.includes(ch))) { e.preventDefault(); setGap(gp, ch, true); }
                                } else if (e.key === "Backspace" || e.key === "Delete") {
                                  e.preventDefault(); setGap(gp, null, false);
                                }
                              }}
                            >
                              {gp.label && <sup className="rgap-label">{gp.label}</sup>}
                              <span>{gapDisplay(gp, val)}</span>
                              {revealed && vg && vg !== "ok" && gp.correct != null && (
                                <span className="rgap-correct">
                                  {gp.kind === "join" ? Object.keys(JOIN).find((k) => JOIN[k] === gp.correct) || "" : gp.correct === "" ? "∅" : gp.correct}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </span>
                    </span>
                    {closeBr.map((g, bi) => <span key={`cb-${bi}`} className={`gbr gbr-${g.k}`}>{BR[g.k][1]}</span>)}
                  </Fragment>
                );
              }
              if (it.t === "s") {
                const nextW = ln.items.slice(idx + 1).find((x): x is WordItem => x.t === "w");
                const shared = prevWord && nextW ? state.groups.filter((g) => groupsAt(prevWord!).includes(g) && groupsAt(nextW.id).includes(g)).map((g) => `g-${g.k}`).join(" ") : "";
                const sign = state.spaces[it.id];
                if (meta?.punct && !isPassage && prevWord) {
                  return (
                    <span
                      key={it.id}
                      role="button"
                      tabIndex={-1}
                      title="Нажмите, чтобы поставить знак препинания"
                      className={`rsp rsp-free ${sign ? "has-sign" : ""} ${shared}`}
                      onClick={() => commit((s) => { const nx = PUNCT_CYCLE[(PUNCT_CYCLE.indexOf(s.spaces[it.id] || "") + 1) % PUNCT_CYCLE.length]; if (nx) s.spaces[it.id] = nx; else delete s.spaces[it.id]; })}
                    >
                      {sign && <span className="rsp-sign">{sign}</span>}{" "}
                    </span>
                  );
                }
                return <span key={it.id} className={`rsp ${shared}`}>{sign && <span className="rsp-sign">{sign}</span>}{" "}</span>;
              }
              if (it.t === "p") return <span key={`p-${idx}`} className="rpn">{it.v}</span>;
              if (it.t === "slot") {
                const sl: SlotDef = parsed.slots[it.id];
                const val = state.slots[sl.id] || "";
                const vs = revealed && sl.correct != null ? (val === sl.correct ? (val ? "ok" : "") : val ? "bad" : "miss") : "";
                const cycle = auto === "commas" ? ["", ","] : PUNCT_CYCLE;
                return (
                  <button
                    key={sl.id}
                    type="button"
                    className={`rslot ${val ? "is-filled" : ""} ${vs ? `v-${vs}` : ""}`}
                    title={`Позиция ${sl.label || ""}: ${val === "," ? "запятая" : val || "без знака"}`}
                    onClick={() => commit((s) => { const nx = cycle[(cycle.indexOf(s.slots[sl.id] || "") + 1) % cycle.length]; if (nx) s.slots[sl.id] = nx; else delete s.slots[sl.id]; })}
                  >
                    <span className="rslot-sign">{val || (vs === "miss" ? sl.correct : "")}</span>
                    {sl.label && <sup className="rslot-label">{sl.label}</sup>}
                  </button>
                );
              }
              if (it.t === "num") {
                const clickable = auto === "sentences";
                const on = state.nums.includes(it.v);
                const vn = revealed && auto === "sentences" ? (correctNums.has(it.v) ? (on ? "ok" : "miss") : on ? "bad" : "") : "";
                return (
                  <Fragment key={`num-${it.v}-${idx}`}>
                    {clickable ? (
                      <button
                        type="button"
                        data-sentence={it.v}
                        aria-pressed={on}
                        className={`snum is-clickable ${on ? "is-on" : ""} ${vn ? `v-${vn}` : ""} ${focusedSentence === it.v ? "is-focused" : ""}`}
                        onClick={() => commit((s) => { s.nums = s.nums.includes(it.v) ? s.nums.filter((x) => x !== it.v) : [...s.nums, it.v]; })}
                      >
                        ({it.v})
                      </button>
                    ) : (
                      <span data-sentence={it.v} className={`snum ${focusedSentence === it.v ? "is-focused" : ""}`}>({it.v})</span>
                    )}
                    {isPassage && task.n === 27 && (
                      <button type="button" className="passage-pin-btn" title="В план сочинения" onClick={() => addEssayRef(sentenceText(it.v))}>
                        <Bookmark className="size-3.5" />
                      </button>
                    )}
                  </Fragment>
                );
              }
              return null;
            })}
          </span>
        </div>
      );
    });
  };

  const quickMarks = task.subject === "russian" ? QUICK_MARKS_BY_N[task.n] || [] : [];
  const workingHint =
    task.subject === "russian"
      ? TASK_TIPS[task.n] ||
        (meta?.join
          ? "Нажмите на значок между частями слова, чтобы выбрать написание."
          : meta?.letters
            ? "Нажмите на пропуск или введите букву с клавиатуры."
            : auto === "commas"
              ? "Нажмите на номер пропуска (1), (2)… чтобы поставить запятую."
              : "Нажмите на слово для разбора (часть речи, член предложения, ударение, заметка) или выделите фрагмент.")
      : "Используйте встроенные инструменты под условием для расчётов, графа или кода.";

  const taskRuleKeys = useMemo(
    () => [...new Set([...(task.rules || []), ...(meta?.rules || [])])].filter((k) => rulesMap[k]),
    [task.rules, meta?.rules, rulesMap],
  );

  const compareNum = task.n === 26 ? state.nums[state.nums.length - 1] : null;
  const essayWordCount = answerType === "essay" ? essayMetrics(state.essay).words : 0;
  const difficultyLabel = task.difficulty === 3 ? "Сложный" : task.difficulty === 2 ? "Средний" : "Базовый";
  const timerText =
    remainingSec != null
      ? remainingSec === 0 ? "Время вышло" : `${Math.floor(remainingSec / 60)}:${String(remainingSec % 60).padStart(2, "0")}`
      : `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;

  const renderPopover = () => {
    if (!popover) return null;

    if (popover.type === "gap") {
      const gp = allGaps[popover.gapId];
      if (!gp) return null;
      const opts = gp.kind === "join" ? Object.keys(JOIN) : gp.options;
      const cur = state.gaps[gp.id];
      const pos = clampPopoverPos(popover.rect, 276, 210);
      return (
        <div data-task-popover className="task-popover w-[276px]" style={{ left: pos.left, top: pos.top }}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wide text-[#88b6ff] uppercase">
              {gp.kind === "join" ? "Как пишется?" : gp.kind === "nn" ? "Н или НН?" : "Выберите букву"}
            </span>
            <button type="button" className="text-muted hover:text-white" onClick={() => setPopover(null)}><X className="size-4" /></button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {opts.map((op) => {
              const val = gp.kind === "join" ? JOIN[op] : op;
              return (
                <button key={op} type="button" className={`task-chip min-w-[40px] justify-center text-sm font-medium ${cur === val ? "is-on" : ""}`} onClick={() => setGap(gp, val, true)}>
                  {op === "_" ? "ничего" : op}
                </button>
              );
            })}
          </div>
          {gp.free && (
            <form className="mt-2.5 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); const t = freeGapInput.trim(); if (t) setGap(gp, keyToLetter(t) || t.toLowerCase(), true); }}>
              <input autoFocus maxLength={3} value={freeGapInput} onChange={(e) => setFreeGapInput(e.target.value)} placeholder="Или введите букву" className="min-w-0 flex-1 rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs text-white placeholder:text-muted" />
              <button type="submit" className="task-chip is-on">ОК</button>
            </form>
          )}
          {cur != null && <button type="button" className="mt-2.5 text-xs text-muted hover:text-white" onClick={() => setGap(gp, null, false)}>Очистить пропуск</button>}
        </div>
      );
    }

    if (popover.type === "word") {
      const wd = wordsMap[popover.wordId];
      const parsed = parsedLookup[popover.parsedKey];
      if (!wd || !parsed) return null;
      const ann = state.words[wd.id] || {};
      const upd = (fn: (a: WordAnnotation) => void) => {
        commit((s) => {
          const a: WordAnnotation = { ...(s.words[wd.id] || {}) };
          fn(a);
          const clean = Object.fromEntries(Object.entries(a).filter(([, v]) => v != null && v !== "" && v !== false && !(typeof v === "object" && !Object.keys(v).length))) as WordAnnotation;
          if (Object.keys(clean).length) s.words[wd.id] = clean; else delete s.words[wd.id];
        });
      };
      const plain = wd.segs.map((sg) => (sg.t === "x" ? sg.v : "\u0000")).join("");
      const morphKeys = (ann.pos && MORPH_FOR[ann.pos]) || (meta?.morph && !ann.pos ? ["spr", "lico", "chislo"] : []);
      const pos = clampPopoverPos(popover.rect, 356, 420);

      return (
        <div data-task-popover className="task-popover max-h-[80vh] w-[min(92vw,356px)] overflow-y-auto" style={{ left: pos.left, top: pos.top }}>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-base font-semibold text-white">{wordText(wd, parsed.gaps, state.gaps)}</span>
            <button type="button" className="text-muted hover:text-white" onClick={() => setPopover(null)}><X className="size-4" /></button>
          </div>
          <div className="space-y-3">
            <div>
              <p className="pop-label">Часть речи</p>
              <div className="flex flex-wrap gap-1">
                {POS.map(([k, shortLabel]) => (
                  <button key={k} type="button" className={`task-chip ${ann.pos === k ? "is-on" : ""}`} onClick={() => upd((a) => { a.pos = a.pos === k ? null : k; if (!a.pos) a.morph = null; })}>
                    {shortLabel}
                  </button>
                ))}
              </div>
            </div>
            {morphKeys.length > 0 && (
              <div className="space-y-2 rounded-xl border border-line bg-canvas/80 p-2.5">
                {morphKeys.map((mk) => (
                  <div key={mk}>
                    <p className="pop-label">{MORPH[mk][0]}</p>
                    <div className="flex flex-wrap gap-1">
                      {MORPH[mk][1].map(([val, label]) => (
                        <button key={val} type="button" className={`task-chip ${ann.morph?.[mk] === val ? "is-on" : ""}`} onClick={() => upd((a) => { a.morph = { ...(a.morph || {}) }; if (a.morph[mk] === val) delete a.morph[mk]; else a.morph[mk] = val; })}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div>
              <p className="pop-label">Член предложения</p>
              <div className="flex flex-wrap gap-1">
                {MEMBERS.map(([k, name]) => (
                  <button key={k} type="button" className={`task-chip ${ann.member === k ? "is-on" : ""}`} onClick={() => upd((a) => { a.member = a.member === k ? null : k; })}>
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="pop-label">Ударение</p>
              <div className="flex flex-wrap gap-1">
                {[...plain].map((ch, idx) => VOWEL_RE.test(ch) ? (
                  <button key={idx} type="button" className={`task-chip ${ann.stress === idx ? "is-on" : ""}`} onClick={() => upd((a) => { a.stress = a.stress === idx ? null : idx; })}>
                    {plain.slice(Math.max(0, idx - 1), idx)}<strong className="text-white">{ch.toUpperCase()}</strong>{plain.slice(idx + 1, idx + 2)}
                  </button>
                ) : null)}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className={`task-chip ${ann.mark === "ok" ? "is-ok" : ""}`} onClick={() => upd((a) => { a.mark = a.mark === "ok" ? null : "ok"; })}><Check className="size-3.5" /> Верно</button>
              <button type="button" className={`task-chip ${ann.mark === "bad" ? "is-bad" : ""}`} onClick={() => upd((a) => { a.mark = a.mark === "bad" ? null : "bad"; })}><X className="size-3.5" /> Ошибка</button>
              <button type="button" className={`task-chip ${ann.underline ? "is-on" : ""}`} onClick={() => upd((a) => { a.underline = !a.underline; })}>Подчеркнуть</button>
              <button type="button" className="task-chip" onClick={() => setPopover({ type: "group", a: wd.id, b: wd.id, rect: popover.rect })}>Выделить</button>
              {answerType === "word" && (
                <button type="button" className="task-chip is-on" onClick={() => { commit((s) => { s.answer = wordText(wd, parsed.gaps, s.gaps).toLowerCase(); s.answerManual = true; }); setPopover(null); }}>
                  В ответ
                </button>
              )}
            </div>
            <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); upd((a) => { a.note = wordNoteDraft.trim(); }); }}>
              <input value={wordNoteDraft} maxLength={60} onChange={(e) => setWordNoteDraft(e.target.value)} onBlur={() => upd((a) => { a.note = wordNoteDraft.trim(); })} placeholder="Заметка над словом (проверочное слово…)" className="min-w-0 flex-1 rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs text-white placeholder:text-muted" />
            </form>
            <div className="flex items-center justify-between border-t border-line pt-2.5 text-xs">
              <button type="button" className="inline-flex items-center gap-1.5 text-[#88b6ff] hover:underline" onClick={() => setPopover({ type: "rule", wordId: wd.id, parsedKey: popover.parsedKey, rect: popover.rect })}>
                <BookOpen className="size-3.5" /> Правила к слову
              </button>
              {Object.keys(ann).length > 0 && (
                <button type="button" className="text-muted hover:text-white" onClick={() => upd((a) => { Object.keys(a).forEach((k) => delete (a as Record<string, unknown>)[k]); })}>
                  Сбросить
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (popover.type === "group") {
      let lo = popover.a, hi = popover.b;
      if (wordIndex[lo] > wordIndex[hi]) [lo, hi] = [hi, lo];
      const ids = Object.keys(wordIndex).filter((id) => wordScope(id) === wordScope(lo) && wordIndex[id] >= wordIndex[lo] && wordIndex[id] <= wordIndex[hi]);
      const preview = ids.slice(0, 7).map((id) => wordText(wordsMap[id], allGaps, state.gaps)).join(" ") + (ids.length > 7 ? " …" : "");
      const existing = state.groups.filter((g) => g.a === lo && g.b === hi);
      const pos = clampPopoverPos(popover.rect, 328, 300);
      const pick = (k: string) => { applyGroup(lo, hi, k); window.getSelection()?.removeAllRanges(); setPopover(null); };

      return (
        <div data-task-popover className="task-popover w-[min(92vw,328px)]" style={{ left: pos.left, top: pos.top }}>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-white">«{preview}»</span>
            <button type="button" className="text-muted hover:text-white" onClick={() => setPopover(null)}><X className="size-4" /></button>
          </div>
          <p className="pop-label">Маркер</p>
          <div className="mb-3 flex flex-wrap gap-2">
            {GROUPS.filter((g) => g[2] === "mark").map(([k, name]) => (
              <button key={k} type="button" title={name} aria-label={name} className={`swatch-btn sw-${k} ${existing.some((g) => g.k === k) ? "is-on" : ""}`} onClick={() => pick(k)} />
            ))}
          </div>
          <p className="pop-label">Синтаксическая конструкция</p>
          <div className="flex flex-wrap gap-1.5">
            {GROUPS.filter((g) => g[2] !== "mark").map(([k, name]) => (
              <button key={k} type="button" className={`task-chip ${existing.some((g) => g.k === k) ? "is-on" : ""}`} onClick={() => pick(k)}>{name}</button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
            {task.n === 27 && lo.startsWith("P") && (
              <button type="button" className="inline-flex items-center gap-1.5 text-[#88b6ff] hover:underline" onClick={() => { addEssayRef(wordRangeText(lo, hi)); window.getSelection()?.removeAllRanges(); setPopover(null); }}>
                <Bookmark className="size-3.5" /> В план сочинения
              </button>
            )}
            {existing.length > 0 && (
              <button type="button" className="text-muted hover:text-white" onClick={() => { commit((s) => { s.groups = s.groups.filter((g) => !(g.a === lo && g.b === hi)); }); setPopover(null); }}>
                Снять выделение
              </button>
            )}
          </div>
        </div>
      );
    }

    if (popover.type === "rule") {
      const wd = wordsMap[popover.wordId];
      const parsed = parsedLookup[popover.parsedKey];
      if (!wd || !parsed) return null;
      const keys: string[] = [];
      for (const sg of wd.segs) if (sg.t === "g") { const r = parsed.gaps[sg.id]?.rule; if (r) keys.push(r); }
      for (const k of taskRuleKeys) keys.push(k);
      const uniqueKeys = [...new Set(keys)].filter((k) => rulesMap[k]);
      const pos = clampPopoverPos(popover.rect, 290, 220);

      return (
        <div data-task-popover className="task-popover w-[min(90vw,290px)]" style={{ left: pos.left, top: pos.top }}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-white">Правила · «{wordText(wd, parsed.gaps, state.gaps)}»</span>
            <button type="button" className="text-muted hover:text-white" onClick={() => setPopover(null)}><X className="size-4" /></button>
          </div>
          {uniqueKeys.length ? (
            <div className="space-y-1">
              {uniqueKeys.map((k) => (
                <button key={k} type="button" className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-white/90 hover:bg-white/8" onClick={() => { setPopover(null); onOpenRule(k); }}>
                  <BookOpen className="size-3.5 shrink-0 text-[#88b6ff]" /><span>{rulesMap[k].title}</span>
                </button>
              ))}
            </div>
          ) : <p className="text-xs text-muted">Для этого слова отдельные правила не привязаны.</p>}
          <div className="mt-2 border-t border-line pt-2">
            <button type="button" className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-muted hover:bg-white/6 hover:text-white" onClick={() => { setWordNoteDraft(state.words[wd.id]?.note || ""); setPopover({ type: "word", wordId: wd.id, parsedKey: popover.parsedKey, rect: popover.rect }); }}>
              <PenTool className="size-3.5" /> Разметить слово
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <section ref={cardRef} className={`task-card-shell panel ${brush ? "is-brush" : ""}`}>
      <header className="task-card-head">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="task-badge-num">ЗАДАНИЕ {String(task.n).padStart(2, "0")}</span>
            <span className="task-badge-subtle">{difficultyLabel}</span>
            {task.sourceId && <span className="font-mono text-xs text-muted">#{task.sourceId}</span>}
            {meta && <span className="text-xs text-muted">· до {meta.max} б.</span>}
          </div>
          <h3 className="text-lg font-semibold text-white sm:text-xl">{meta?.title || task.topic}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="task-metrics">
            <span>ваш: <strong className="font-mono text-white">{(answerType === "essay" ? `${essayWordCount} сл.` : state.answer || "—").slice(0, 18)}</strong></span>
            {revealed && task.answer && <span>верный: <strong className="font-mono text-mint">{task.answer.split("|")[0].slice(0, 18)}</strong></span>}
            {verdict && !verdict.empty && !verdict.manual && (
              <span className={verdict.correct ? "text-mint" : verdict.partial ? "text-[#fdd17a]" : "text-[#ffb6c2]"}>{verdict.score}/{verdict.max}</span>
            )}
            <span className="inline-flex items-center gap-1 font-mono text-xs text-muted"><Clock className="size-3.5" />{timerText}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {taskRuleKeys.length > 0 && <button type="button" className="task-icon-btn" title="Открыть правило" onClick={() => onOpenRule(taskRuleKeys[0])}><BookOpen className="size-4" /></button>}
            {task.hints && task.hints.length > 0 && <button type="button" className={`task-icon-btn ${hintIndex > 0 ? "is-active" : ""}`} title="Показать подсказку" onClick={() => setHintIndex((i) => Math.min(task.hints!.length, i + 1))}><Lightbulb className="size-4" /></button>}
            {showFlag && onToggleFlag && <button type="button" aria-pressed={flagged} className={`task-icon-btn ${flagged ? "is-active" : ""}`} title={flagged ? "Снять флажок" : "Пометить задание"} onClick={onToggleFlag}><Flag className="size-4" /></button>}
            <button type="button" aria-pressed={bookmarked} className={`task-icon-btn ${bookmarked ? "is-active" : ""}`} title={bookmarked ? "Убрать из отложенных" : "Отложить задание"} onClick={onToggleBookmark}><Bookmark className="size-4" /></button>
          </div>
        </div>
      </header>

      <div className="task-toolbar" role="toolbar" aria-label="Инструменты разметки" data-no-swipe>
        <button type="button" disabled={!past.length} className="tool-pill" title="Отменить (Ctrl+Z)" onClick={undo}><Undo2 className="size-3.5" /><span>Отменить</span></button>
        <button type="button" disabled={!future.length} className="tool-pill" title="Повторить (Ctrl+Y)" onClick={redo}><Redo2 className="size-3.5" /><span>Повторить</span></button>
        <span className="h-4 w-px bg-line" aria-hidden="true" />
        <button type="button" aria-pressed={brush && !quickMark} className={`tool-pill ${brush && !quickMark ? "is-on" : ""}`} title="Маркер (Alt+B)" onClick={() => toggleBrush()}><Highlighter className="size-3.5" /><span>Маркер</span></button>
        {task.subject === "russian" && task.n === 4 && (
          <button type="button" aria-pressed={stressMode} className={`tool-pill ${stressMode ? "is-on" : ""}`} title="Ударение (Alt+U)" onClick={toggleStress}><Type className="size-3.5" /><span>Ударение</span></button>
        )}
        {quickMarks.map((mark) => (
          <button key={mark} type="button" aria-pressed={brush && quickMark === mark} className={`tool-pill ${brush && quickMark === mark ? "is-on" : ""}`} onClick={() => toggleBrush(mark)}><span>{SHORT_MARK_LABELS[mark]}</span></button>
        ))}
        <button type="button" aria-pressed={drawOpen} className={`tool-pill ${drawOpen ? "is-on" : ""}`} title="Черновик (Alt+D)" onClick={() => setDrawOpen((v) => !v)}><PenTool className="size-3.5" /><span>Черновик</span></button>
        <button type="button" className="tool-pill" title="Очистить (Alt+X)" onClick={clearAll}><Eraser className="size-3.5" /><span>Очистить</span></button>
        <button type="button" className="tool-pill ml-auto" title="Справка (F1)" onClick={() => setLegendOpen(true)}><HelpCircle className="size-3.5" /><span>Разметка</span></button>
      </div>

      <p className="task-hint-strip">{workingHint}</p>

      {drawOpen && (
        <div className="mx-5 mt-3 overflow-hidden rounded-xl border border-line bg-canvas sm:mx-6">
          <div className="flex items-center justify-between border-b border-line px-3 py-1.5 text-xs text-muted">
            <span>Черновик для схем и пометок (рисуйте мышью или стилусом)</span>
            {state.strokes.length > 0 && <button type="button" className="text-[#88b6ff] hover:underline" onClick={() => commit((s) => { s.strokes = []; })}>Стереть рисунки</button>}
          </div>
          <svg ref={drawSvgRef} viewBox="0 0 1000 200" preserveAspectRatio="none" className="block h-36 w-full cursor-crosshair touch-none text-[#88b6ff]" onPointerDown={onDrawDown} onPointerMove={onDrawMove} onPointerUp={onDrawUp} onPointerCancel={onDrawUp}>
            {[...state.strokes, ...(activeStroke ? [activeStroke] : [])].map((pts, i) => (
              <polyline key={i} points={pts.join(" ")} fill="none" stroke="currentColor" strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
            ))}
          </svg>
        </div>
      )}

      <div className="space-y-5 p-5 sm:p-6">
        {task.instruction && <div className="task-instruction"><MarkdownBlock text={task.instruction} /></div>}

        {hintIndex > 0 && task.hints && task.hints.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-[#88b6ff]/30 bg-[#2f74e6]/10 p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-[#88b6ff]">
              <span className="inline-flex items-center gap-1.5"><Lightbulb className="size-3.5" /> Подсказка ({hintIndex} из {task.hints.length})</span>
              {hintIndex < task.hints.length && <button type="button" className="hover:underline" onClick={() => setHintIndex((i) => i + 1)}>Ещё подсказка</button>}
            </div>
            {task.hints.slice(0, hintIndex).map((h, i) => <MarkdownBlock key={i} text={h} />)}
          </div>
        )}

        {parsedPassage && passage && (
          <div className="overflow-hidden rounded-2xl border border-line bg-canvas">
            <button type="button" className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-white hover:bg-white/[0.03]" onClick={() => setPassageOpen((o) => !o)}>
              <span className="inline-flex items-center gap-2">
                {passageOpen ? <ChevronDown className="size-4 text-muted" /> : <ChevronRight className="size-4 text-muted" />}
                {passage.title || "Исходный текст"}
              </span>
              {passage.source && <span className="text-xs text-muted">{passage.source}</span>}
            </button>
            {passageOpen && (
              <div className="border-t border-line">
                {(passageSections.hidden > 0 || passageSections.paras.length > 1) && (
                  <div className="flex flex-wrap items-center gap-2 border-b border-line bg-white/[0.02] px-4 py-2">
                    <div className="inline-flex rounded-lg border border-line bg-surface p-0.5 text-xs">
                      <button type="button" className={`rounded-md px-2.5 py-1 ${!wholePassage ? "bg-[#2f74e6]/25 text-[#88b6ff]" : "text-muted hover:text-white"}`} onClick={() => setWholePassage(false)}>Только нужное</button>
                      <button type="button" className={`rounded-md px-2.5 py-1 ${wholePassage ? "bg-[#2f74e6]/25 text-[#88b6ff]" : "text-muted hover:text-white"}`} onClick={() => setWholePassage(true)}>Весь текст</button>
                    </div>
                    {!wholePassage && passageSections.hidden > 0 && <span className="text-xs text-muted">скрыто {passageSections.hidden} {pluralPara(passageSections.hidden)}</span>}
                    {relevantRanges.slice(0, 6).map(([from, to]) => (
                      <button key={`${from}-${to}`} type="button" className="task-chip" onClick={() => jumpToSentence(from)}>К предл. {from === to ? from : `${from}–${to}`}</button>
                    ))}
                  </div>
                )}
                <div className="task-text max-h-[46vh] overflow-y-auto px-4 py-4 sm:px-5" lang="ru" onMouseUp={handleMouseUpSelection} onPointerDown={handleBrushPointerDown} onPointerMove={handleBrushPointerMove}>
                  {passageSections.paras.map((p, idx) => wholePassage || passageSections.vis[idx] ? <div key={idx} className="mb-3 last:mb-0">{renderLines(parsedPassage, "passage", true, p.lines)}</div> : null)}
                </div>
                {compareNum && Number(compareNum) > 1 && sentenceText(compareNum) && sentenceText(Number(compareNum) - 1) && (
                  <div className="border-t border-line bg-[#2f74e6]/10 px-4 py-3 text-sm">
                    <p className="mb-1.5 text-xs font-semibold text-[#88b6ff]">Сравнение с предыдущим предложением</p>
                    {[Number(compareNum) - 1, Number(compareNum)].map((n) => (
                      <p key={n} className="mt-1 text-white/90">
                        <button type="button" className="mr-1.5 font-mono text-xs text-[#88b6ff] hover:underline" onClick={() => jumpToSentence(n)}>({n})</button>
                        {sentenceText(n)}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {parsedBody.lines.some((l) => !l.empty) && (
          <div className={`task-body-box task-text ${meta?.punct ? "is-punct" : ""}`} lang="ru" onMouseUp={handleMouseUpSelection} onPointerDown={handleBrushPointerDown} onPointerMove={handleBrushPointerMove}>
            {renderLines(parsedBody, "body", false)}
          </div>
        )}

        {task.matching && (
          <div className="space-y-3">
            <p className="text-xs text-muted">Выберите пункт слева, затем нажмите номер справа (или нажмите цифру на клавиатуре). Нажмите на линию, чтобы удалить связь.</p>
            <div ref={matchGridRef} className="match-grid-modern" onMouseUp={handleMouseUpSelection} onPointerDown={handleBrushPointerDown} onPointerMove={handleBrushPointerMove}>
              <div className="flex flex-col gap-2.5">
                {task.matching.leftTitle && <div className="font-mono text-[11px] font-semibold tracking-wider text-muted uppercase">{task.matching.leftTitle}</div>}
                {task.matching.left.map((item, i) => {
                  const cur = state.links[i];
                  const correctArr = revealed ? [...correctAnswer.replace(/\D/g, "")] : null;
                  const v = correctArr ? (cur === correctArr[i] ? "ok" : cur ? "bad" : "miss") : "";
                  const rNums = task.matching!.right.map((t, ri) => rightNum(t, ri));
                  return (
                    <div key={i} data-left={i} className={`match-card ${matchSel === i ? "is-sel" : ""} ${cur ? "is-linked" : ""} ${v ? `v-${v}` : ""}`}>
                      <div className="flex items-start gap-2">
                        <button type="button" className="shrink-0 rounded-lg border border-line bg-control px-2 py-1 font-mono text-xs font-semibold text-[#88b6ff] hover:border-[#88b6ff]" onClick={() => setMatchSel((prev) => (prev === i ? null : i))}>{leftLetter(item, i)})</button>
                        <div className="min-w-0 flex-1 text-sm leading-relaxed text-white/90">{renderLines(parsedMatching.left[i], `Mleft${i}`, false)}</div>
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-1 border-t border-line/60 pt-2">
                        <span className="mr-1 font-mono text-[11px] text-muted">{leftLetter(item, i)} →</span>
                        {rNums.map((rn) => (
                          <button key={rn} type="button" className={`match-num-chip ${cur === rn ? "is-on" : ""}`} onClick={() => commit((s) => { if (s.links[i] === rn) delete s.links[i]; else s.links[i] = rn; })}>{rn}</button>
                        ))}
                        {v && v !== "ok" && correctArr?.[i] && <span className="ml-auto font-mono text-xs text-mint">верно: {correctArr[i]}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="hidden lg:block" aria-hidden="true" />
              <div className="flex flex-col gap-2.5">
                {task.matching.rightTitle && <div className="font-mono text-[11px] font-semibold tracking-wider text-muted uppercase">{task.matching.rightTitle}</div>}
                {task.matching.right.map((item, i) => {
                  const rn = rightNum(item, i);
                  const linked = Object.values(state.links).includes(rn);
                  return (
                    <div key={i} data-right={rn} className={`match-card ${linked ? "is-linked" : ""} ${matchSel != null ? "is-targetable" : ""}`} onClick={() => { if (matchSel != null) { commit((s) => { s.links[matchSel] = rn; }); setMatchSel(null); } }}>
                      <div className="flex items-start gap-2">
                        <button type="button" className="shrink-0 rounded-lg border border-line bg-control px-2 py-1 font-mono text-xs font-semibold text-white" onClick={(e) => { e.stopPropagation(); if (matchSel != null) { commit((s) => { s.links[matchSel] = rn; }); setMatchSel(null); } }}>{rn})</button>
                        <div className="min-w-0 flex-1 text-sm leading-relaxed text-white/90">{renderLines(parsedMatching.right[i], `Mright${i}`, false)}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <svg className="match-svg-layer hidden lg:block" aria-hidden="true">
                {matchCurves.map((c) => (
                  <g key={`${c.li}-${c.rn}`}>
                    <path d={c.d} className={`match-curve ${c.status ? `is-${c.status}` : ""}`} />
                    <path d={c.d} className="match-curve-hit" onClick={() => commit((s) => { delete s.links[c.li]; })} />
                    <circle cx={c.x1} cy={c.y1} r={4} className="match-dot" />
                    <circle cx={c.x2} cy={c.y2} r={4} className="match-dot" />
                  </g>
                ))}
              </svg>
            </div>
          </div>
        )}

        {answerType === "essay" && (
          <div className="space-y-4">
            <details open className="rounded-2xl border border-line bg-canvas p-4">
              <summary className="cursor-pointer text-sm font-semibold text-white">План сочинения и самопроверка ({state.essayRefs.length}/2 примеров)</summary>
              <div className="mt-3 space-y-3">
                <p className="text-xs text-muted">{essayNotice || (state.essayRefs.length ? `Закреплено примеров из текста: ${state.essayRefs.length} из 2.` : "Выделите фрагмент в тексте выше или нажмите значок закладки у номера предложения, чтобы добавить до 2 примеров.")}</p>
                {state.essayRefs.map((ex, i) => (
                  <div key={i} className="flex items-start justify-between gap-3 rounded-xl border-l-2 border-[#88b6ff] bg-white/[0.03] px-3 py-2 text-xs leading-relaxed text-white/85">
                    <blockquote>{ex}</blockquote>
                    <button type="button" aria-label={`Удалить пример ${i + 1}`} className="shrink-0 text-muted hover:text-white" onClick={() => commit((s) => { s.essayRefs.splice(i, 1); })}><X className="size-4" /></button>
                  </div>
                ))}
                <div className="grid gap-2 pt-1 sm:grid-cols-2">
                  {ESSAY_CHECKS.map(([id, label]) => (
                    <label key={id} className="flex cursor-pointer items-center gap-2 text-xs text-white/85">
                      <input type="checkbox" checked={Boolean(state.essayChecklist[id])} onChange={(e) => setState((prev) => ({ ...prev, essayChecklist: { ...prev.essayChecklist, [id]: e.target.checked } }))} className="size-4 accent-[#2f74e6]" />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </details>
            <textarea rows={12} lang="ru" value={state.essay} onChange={(e) => setState((prev) => ({ ...prev, essay: e.target.value, answer: e.target.value }))} placeholder="Пишите сочинение-рассуждение здесь. Рекомендуемый объём — от 150 слов." className="w-full resize-y rounded-2xl border border-line bg-canvas p-4 text-sm leading-relaxed text-white placeholder:text-muted" />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className={essayWordCount < 150 ? "font-semibold text-[#fdd17a]" : "font-semibold text-mint"}>{essayWordCount} {pluralWords(essayWordCount)}</span>
              <span className="text-muted">Менее 150 слов — 0 баллов по всем критериям К1–К10 (максимум 22 балла)</span>
            </div>
            <details className="rounded-2xl border border-line bg-white/[0.02] p-4">
              <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-white">Критерии оценивания К1–К10 (ЕГЭ 2026)</summary>
              <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {russian.essayCriteria.map(([code, title, max]) => (
                  <div key={code} className="flex items-center justify-between gap-2 rounded-lg border border-line/60 bg-canvas px-3 py-1.5 text-xs">
                    <span className="text-white/85"><strong className="font-mono text-[#88b6ff]">{code}</strong> · {title}</span>
                    <span className="shrink-0 font-mono text-muted">до {max}</span>
                  </div>
                ))}
              </div>
            </details>
          </div>
        )}

        <EngineToolDock task={task} active={toolTab} onActiveChange={setToolTab} code={code} onCodeChange={setCode} starter={codeStarter} />

        <form onSubmit={handleCheck} className="rounded-2xl border border-line bg-canvas p-4 sm:p-5">
          <div className="flex flex-wrap items-end gap-3">
            {answerType !== "essay" && (
              <label className="flex min-w-[200px] flex-1 flex-col gap-1.5 text-xs font-medium text-muted">
                <span className="flex items-center justify-between gap-2">
                  <span>Ответ</span>
                  {auto && !state.answerManual && <span className="inline-flex items-center gap-1 text-[11px] text-[#88b6ff]"><Sparkles className="size-3" /> собирается из пометок</span>}
                </span>
                <div className="flex gap-2">
                  <input
                    ref={answerInputRef}
                    value={state.answer}
                    inputMode={answerType === "word" ? "text" : "numeric"}
                    autoComplete="off"
                    placeholder={answerType === "word" ? "Слово или словосочетание" : auto === "sentences" ? "Номера предложений" : "Цифры без пробелов"}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const nextAns = answerType === "word" ? raw : raw.replace(auto === "sentences" ? /[^0-9, ]/g : /[^0-9]/g, "");
                      setState((prev) => ({ ...prev, answer: nextAns, answerManual: Boolean(auto) }));
                    }}
                    className="min-h-11 w-full rounded-2xl border border-line bg-surface px-4 font-mono text-sm text-white placeholder:font-sans placeholder:text-muted"
                  />
                  {auto && state.answerManual && (
                    <button type="button" className="task-chip shrink-0" onClick={() => commit((s) => { s.answerManual = false; })}><RotateCcw className="size-3.5" /> Из пометок</button>
                  )}
                </div>
              </label>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <GlassButton material="tinted" type="submit" disabled={remainingSec === 0}>{answerType === "essay" ? "Зафиксировать черновик" : "Проверить"}</GlassButton>
              <GlassButton type="button" onClick={() => setRevealed((r) => !r)}>{revealed ? "Скрыть разбор" : "Показать разбор"}</GlassButton>
              {onNext && <GlassButton type="button" icon={<ArrowRight className="size-4" />} onClick={onNext}>{nextLabel || "Следующее"}</GlassButton>}
            </div>
          </div>
          {verdict && (
            <div key={`${verdict.score}-${verdict.correct}-${verdict.empty}`} aria-live="polite" className={`verdict-banner ${verdict.correct ? "is-correct" : ""} mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm ${verdict.empty ? "border-line bg-white/[0.03] text-muted" : verdict.manual ? "border-[#88b6ff]/30 bg-[#2f74e6]/12 text-[#a9c7ff]" : verdict.correct ? "border-mint/35 bg-mint/10 text-mint" : verdict.partial ? "border-[#fdd17a]/35 bg-[#fdd17a]/10 text-[#fdd17a]" : "border-[#ff8e9e]/35 bg-[#ff8e9e]/10 text-[#ffb6c2]"}`}>
              <span>
                {verdict.empty ? "Введите ответ или отметьте варианты прямо в тексте задания." : verdict.manual ? "Черновик сочинения сохранён локально. Проверьте работу по критериям К1–К10." : verdict.correct ? `Верно! Получено ${verdict.score} из ${verdict.max} б.` : verdict.partial ? `Частично верно: ${verdict.score} из ${verdict.max} б.` : `Пока неверно (0 из ${verdict.max} б.). Изучите разбор и пометки ниже.`}
              </span>
              {revealed && task.answer && <span className="font-mono text-xs text-white/90">Ответ: <strong className="text-mint">{task.answer.split("|").join(" / ")}</strong></span>}
            </div>
          )}
        </form>

        {revealed && (task.explanation || task.answer || taskRuleKeys.length > 0) && (
          <div className="space-y-3 rounded-2xl border border-line bg-white/[0.025] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-white">Разбор задания</h4>
              {task.answer && <span className="rounded-lg border border-mint/30 bg-mint/10 px-2.5 py-0.5 font-mono text-xs text-mint">Эталон: {task.answer.split("|").join(" или ")}</span>}
            </div>
            {task.explanation ? <MarkdownBlock text={task.explanation} /> : <p className="text-sm text-muted">Сверьтесь с правилом и вердиктами по пропускам и строкам выше.</p>}
            {taskRuleKeys.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="mr-1 text-xs text-muted">Правила:</span>
                {taskRuleKeys.map((rk) => (
                  <button key={rk} type="button" className="task-chip" onClick={() => onOpenRule(rk)}><BookOpen className="size-3.5 text-[#88b6ff]" />{rulesMap[rk].title}</button>
                ))}
              </div>
            )}
          </div>
        )}

        <SolutionTabs solutions={task.solutions} revealed={revealed} onOpenCode={task.tools?.includes("codeEditor") ? openCode : undefined} />
      </div>

      {popover && <div className="task-popover-backdrop" aria-hidden="true" />}
      {renderPopover()}
      <LegendModal open={legendOpen} onClose={() => setLegendOpen(false)} />
    </section>
  );
}
