// ToolDock — панель инструментов задания. Все инструменты рабочие:
//   • ShapeEditor — рисование фигур и графиков на SVG-канве (сетка, оси,
//     привязка, фигуры, undo/redo) — «как на настоящем экзамене».
//   • GraphTool — разбор графа из условия (рёбра 1→2) и подсчёт путей.
//   • TruthTable — таблица истинности с парсером выражений (! & | → −).
//   • NumberBase — конвертер систем счисления (2/8/10/16/20).
//   • Calculator — безопасный вычислитель (+ − * / ^ %, скобки, функции).
//   • StringEditor — анализ строк (длина, символы, сортировка, поиск).
//   • UnitConverter — перевод единиц измерения.
//   • MiniTable / DpTable — редактируемые таблицы.
//   • CodeTool — редактор кода с запуском через /api/run (если песочница
//     подключена) и понятным сообщением, если она недоступна.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { EngineTask, EngineTool } from '../../lib/types';
import { cn } from '../../lib/utils';
import { runCode } from '../../lib/runtime-api';
import { CodeMirrorBox } from './CodeMirrorBox';

// ────────────────────────── общий хелпер ──────────────────────────
function useDraft<T>(key: string, initial: T): [T, (v: T | ((prev: T) => T)) => void] {
  const storeKey = `ruege_tool_${key}`;
  const [value, setValue] = useState<T>(() => {
    try { const raw = localStorage.getItem(storeKey); return raw ? (JSON.parse(raw) as T) : initial; }
    catch { return initial; }
  });
  const update = useCallback((next: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
      try { localStorage.setItem(storeKey, JSON.stringify(resolved)); } catch { /* quota */ }
      return resolved;
    });
  }, [storeKey]);
  return [value, update];
}

// ────────────────────────── 1. Редактор фигур ──────────────────────────
type Shape =
  | { kind: 'pen'; points: number[]; color: string; width: number }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; width: number }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; color: string; width: number }
  | { kind: 'circle'; cx: number; cy: number; r: number; color: string; width: number }
  | { kind: 'arrow'; x1: number; y1: number; x2: number; y2: number; color: string; width: number };

type ShapeToolId = 'pen' | 'line' | 'rect' | 'circle' | 'arrow' | 'erase';

const W = 640;
const H = 360;
const GRID = 20;

function ShapeEditor({ storageKey }: { storageKey: string }) {
  const [shapes, setShapes] = useDraft<Shape[]>(`shapes_${storageKey}`, []);
  const [tool, setTool] = useState<ShapeToolId>('pen');
  const [color, setColor] = useState('#e5e7eb');
  const [snap, setSnap] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [draft, setDraft] = useState<Shape | null>(null);
  const past = useRef<Shape[][]>([]);
  const future = useRef<Shape[][]>([]);
  const svgRef = useRef<SVGSVGElement>(null);
  const drawing = useRef(false);

  const snapPoint = useCallback((x: number, y: number) => {
    if (!snap) return { x, y };
    return { x: Math.round(x / GRID) * GRID, y: Math.round(y / GRID) * GRID };
  }, [snap]);

  const toLocal = useCallback((e: ReactPointerEvent) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    return { x: Math.max(0, Math.min(W, x)), y: Math.max(0, Math.min(H, y)) };
  }, []);

  const pushHistory = useCallback(() => {
    past.current.push(shapes);
    if (past.current.length > 60) past.current.shift();
    future.current = [];
  }, [shapes]);

  const commit = useCallback((next: Shape[]) => {
    past.current.push(shapes);
    future.current = [];
    setShapes(next);
  }, [shapes, setShapes]);

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(shapes);
    setShapes(prev);
  }, [shapes, setShapes]);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(shapes);
    setShapes(next);
  }, [shapes, setShapes]);

  const onDown = (e: ReactPointerEvent) => {
    const local = toLocal(e);
    const { x, y } = snapPoint(local.x, local.y);
    if (tool === 'erase') {
      const hit = shapes.findIndex((s) => {
        if (s.kind === 'pen') return s.points.some((_, i) => i % 2 === 0 && Math.abs(s.points[i] - x) < 10 && Math.abs(s.points[i + 1] - y) < 10);
        if (s.kind === 'line' || s.kind === 'arrow') return Math.min(Math.abs(s.x1 - x), Math.abs(s.x2 - x)) < 40 && Math.min(Math.abs(s.y1 - y), Math.abs(s.y2 - y)) < 40;
        if (s.kind === 'rect') return x >= s.x - 8 && x <= s.x + s.w + 8 && y >= s.y - 8 && y <= s.y + s.h + 8;
        return Math.hypot(s.cx - x, s.cy - y) < s.r + 8;
      });
      if (hit >= 0) commit(shapes.filter((_, i) => i !== hit));
      return;
    }
    drawing.current = true;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    if (tool === 'pen') setDraft({ kind: 'pen', points: [x, y], color, width: 2 });
    else if (tool === 'line') setDraft({ kind: 'line', x1: x, y1: y, x2: x, y2: y, color, width: 2 });
    else if (tool === 'arrow') setDraft({ kind: 'arrow', x1: x, y1: y, x2: x, y2: y, color, width: 2 });
    else if (tool === 'rect') setDraft({ kind: 'rect', x, y, w: 0, h: 0, color, width: 2 });
    else if (tool === 'circle') setDraft({ kind: 'circle', cx: x, cy: y, r: 0, color, width: 2 });
  };

  const onMove = (e: ReactPointerEvent) => {
    if (!drawing.current || !draft) return;
    const local = toLocal(e);
    const { x, y } = snapPoint(local.x, local.y);
    if (draft.kind === 'pen') setDraft({ ...draft, points: [...draft.points, x, y] });
    else if (draft.kind === 'line' || draft.kind === 'arrow') setDraft({ ...draft, x2: x, y2: y });
    else if (draft.kind === 'rect') setDraft({ ...draft, w: x - draft.x, h: y - draft.y });
    else if (draft.kind === 'circle') setDraft({ ...draft, r: Math.hypot(x - draft.cx, y - draft.cy) });
  };

  const onUp = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (draft) {
      let significant = false;
      switch (draft.kind) {
        case 'pen': significant = draft.points.length >= 4; break;
        case 'line':
        case 'arrow': significant = Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) > 3; break;
        case 'rect': significant = Math.abs(draft.w) > 3 && Math.abs(draft.h) > 3; break;
        case 'circle': significant = draft.r > 3; break;
      }
      if (significant) commit([...shapes, draft]);
    }
    setDraft(null);
  };

  const renderShape = (s: Shape, i: number) => {
    const common = { stroke: s.color, strokeWidth: s.width, fill: 'none' as const };
    if (s.kind === 'pen') return <polyline key={i} points={s.points.join(' ')} {...common} strokeLinejoin="round" strokeLinecap="round" />;
    if (s.kind === 'line') return <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} {...common} />;
    if (s.kind === 'arrow') return <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} {...common} markerEnd="url(#arrowHead)" />;
    if (s.kind === 'rect') return <rect key={i} x={Math.min(s.x, s.x + s.w)} y={Math.min(s.y, s.y + s.h)} width={Math.abs(s.w)} height={Math.abs(s.h)} {...common} />;
    return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} {...common} />;
  };

  const gridLines: ReactNode[] = [];
  if (showGrid) {
    for (let x = 0; x <= W; x += GRID) gridLines.push(<line key={`v${x}`} x1={x} y1={0} x2={x} y2={H} className="shape-grid" />);
    for (let y = 0; y <= H; y += GRID) gridLines.push(<line key={`h${y}`} x1={0} y1={y} x2={W} y2={y} className="shape-grid" />);
  }

  const toolButtons: { id: ShapeToolId; label: string; title: string }[] = [
    { id: 'pen', label: '✎', title: 'Карандаш (свободная линия)' },
    { id: 'line', label: '╱', title: 'Отрезок' },
    { id: 'arrow', label: '→', title: 'Стрелка' },
    { id: 'rect', label: '▭', title: 'Прямоугольник' },
    { id: 'circle', label: '○', title: 'Окружность' },
    { id: 'erase', label: '⌫', title: 'Ластик (клик по фигуре)' },
  ];

  return (
    <div className="shape-tool">
      <div className="shape-toolbar" role="toolbar" aria-label="Инструменты рисования">
        {toolButtons.map((b) => (
          <button key={b.id} type="button" title={b.title} aria-pressed={tool === b.id}
            className={cn('shape-tool-btn', tool === b.id && 'is-active')} onClick={() => setTool(b.id)}>{b.label}</button>
        ))}
        <span className="shape-sep" />
        <button type="button" className="shape-tool-btn" title="Отменить" onClick={undo} disabled={!past.current.length}>↶</button>
        <button type="button" className="shape-tool-btn" title="Вернуть" onClick={redo} disabled={!future.current.length}>↷</button>
        <button type="button" className="shape-tool-btn" title="Очистить всё" onClick={() => commit([])} disabled={!shapes.length && !draft}>🗑</button>
        <span className="shape-sep" />
        {['#D7DAE2', '#8FB6FF', '#FF8A8A', '#5BD99A', '#FFD166'].map((c) => (
          <button key={c} type="button" title={`Цвет ${c}`} className={cn('shape-color', color === c && 'is-active')}
            style={{ background: c }} onClick={() => setColor(c)} aria-label={`Цвет ${c}`} />
        ))}
        <span className="shape-sep" />
        <label className="shape-check"><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> сетка</label>
        <label className="shape-check"><input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} /> видна</label>
        <label className="shape-check"><input type="checkbox" checked={showAxes} onChange={(e) => setShowAxes(e.target.checked)} /> оси</label>
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="shape-canvas" role="img" aria-label="Холст для построений"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp}>
        <defs>
          <marker id="arrowHead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
          </marker>
        </defs>
        {gridLines}
        {showAxes ? (
          <g className="shape-axes">
            <line x1={0} y1={H / 2} x2={W} y2={H / 2} />
            <line x1={W / 2} y1={0} x2={W / 2} y2={H} />
            <text x={W - 14} y={H / 2 - 8}>x</text>
            <text x={W / 2 + 8} y={14}>y</text>
          </g>
        ) : null}
        {shapes.map(renderShape)}
        {draft ? renderShape(draft, -1) : null}
      </svg>
      <p className="muted small shape-hint">Рисуйте прямо на холсте:Pen — свободная линия, отрезки и стрелки притягиваются к сетке. Стрелки удобно строить графы и процессы.</p>
    </div>
  );
}

// ────────────────────────── 2. Граф из условия ──────────────────────────
function parseGraph(body = '') {
  const edges: Array<[number, number]> = [];
  const re = /(\d+)\s*(?:→|->|⇒|⟶)\s*(\d+)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(body))) edges.push([Number(match[1]), Number(match[2])]);
  const nodes = [...new Set(edges.flat())].sort((a, b) => a - b);
  return { nodes, edges };
}

function countPaths(nodes: number[], edges: Array<[number, number]>) {
  if (!nodes.length) return 0;
  const adj = new Map<number, number[]>();
  for (const [a, b] of edges) adj.set(a, [...(adj.get(a) || []), b]);
  const start = nodes[0];
  const end = nodes[nodes.length - 1];
  const memo = new Map<number, number>();
  const visit = (node: number, seen = new Set<number>()): number => {
    if (node === end) return 1;
    if (memo.has(node)) return memo.get(node) || 0;
    if (seen.has(node)) return 0;
    seen.add(node);
    const total = (adj.get(node) || []).reduce((sum, next) => sum + visit(next, new Set(seen)), 0);
    memo.set(node, total);
    return total;
  };
  return visit(start);
}

function GraphTool({ task }: { task?: EngineTask }) {
  const { nodes, edges } = useMemo(() => parseGraph(task?.body), [task?.body]);
  const paths = useMemo(() => countPaths(nodes, edges), [nodes, edges]);
  const [marked, setMarked] = useState<Set<string>>(new Set());
  if (!nodes.length) {
    return (
      <div className="tool-stack">
        <div className="tool-empty muted">В условии не найден граф вида «1→2» — постройте его вручную на вкладке «Фигуры».</div>
        <ShapeEditor storageKey="graph" />
      </div>
    );
  }
  const pos = new Map(nodes.map((n, i) => [n, { x: 40 + (i % 4) * 90, y: 50 + Math.floor(i / 4) * 80 }]));
  const edgeKey = (a: number, b: number) => `${a}-${b}`;
  return (
    <div className="graph-tool">
      <svg viewBox="0 0 420 220" role="img" aria-label="Граф задания">
        {edges.map(([a, b]) => {
          const pa = pos.get(a); const pb = pos.get(b);
          if (!pa || !pb) return null;
          const key = edgeKey(a, b);
          const active = marked.has(key);
          return <line key={key} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} className={cn('graph-edge', active && 'is-marked')} />;
        })}
        {nodes.map((n) => {
          const p = pos.get(n);
          if (!p) return null;
          return <g key={n}><circle cx={p.x} cy={p.y} r="16" className="graph-node" /><text x={p.x} y={p.y + 4} textAnchor="middle" className="graph-node-text">{n}</text></g>;
        })}
      </svg>
      <div className="tool-actions">
        <span className="muted small">Путей {nodes[0]} → {nodes[nodes.length - 1]}: <b>{paths}</b></span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMarked(new Set(edges.map(([a, b]) => edgeKey(a, b))))}>Подсветить рёбра</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMarked(new Set())}>Сбросить</button>
      </div>
    </div>
  );
}

// ────────────────────────── 3. Таблица истинности ──────────────────────────
// Парсер выражений: переменные A–F, ! (не), & (и), | (или), → (импликация),
// скобки. Приоритет: ! > & > | > →.
function evalExpr(expr: string, vars: Record<string, number>): number {
  let i = 0;
  const peek = () => expr[i];
  const skip = () => { while (expr[i] === ' ') i++; };
  const parsePrimary = (): number => {
    skip();
    const ch = peek();
    if (ch === '(') { i++; const v = parseOr(); skip(); if (peek() === ')') i++; return v; }
    if (ch === '!') { i++; return parsePrimary() ? 0 : 1; }
    if (ch === '-' ) { i++; return parsePrimary() ? 0 : 1; }
    if (ch && /[A-F]/i.test(ch)) { i++; return vars[ch.toUpperCase()] ?? 0; }
    throw new Error(`Неожиданный символ «${ch ?? 'конец'}»`);
  };
  const parseAnd = (): number => {
    let v = parsePrimary();
    for (;;) { skip(); if (peek() === '&') { i++; v = (v & parsePrimary()) ? 1 : 0; } else return v; }
  };
  const parseOr = (): number => {
    let v = parseAnd();
    for (;;) { skip(); if (peek() === '|') { i++; v = (v | parseAnd()) ? 1 : 0; } else return v; }
  };
  const parseImp = (): number => {
    const left = parseOr();
    skip();
    if (peek() === '→' || (peek() === '-' && expr[i + 1] === '>')) {
      i += peek() === '→' ? 1 : 2;
      return (!left || parseImp()) ? 1 : 0;
    }
    return left;
  };
  const result = parseImp();
  skip();
  if (i < expr.length) throw new Error('Лишние символы в выражении');
  return result;
}

function TruthTableTool() {
  const [varCount, setVarCount] = useState(2);
  const [expr, setExpr] = useDraft('truth_expr', 'A→B');
  const names = useMemo(() => ['A', 'B', 'C', 'D', 'F'].slice(0, varCount), [varCount]);
  const rows = useMemo(() => {
    const out: Record<string, number>[] = [];
    for (let mask = 0; mask < 2 ** varCount; mask++) {
      const row: Record<string, number> = {};
      names.forEach((name, idx) => { row[name] = (mask >> (varCount - 1 - idx)) & 1; });
      out.push(row);
    }
    return out;
  }, [varCount, names]);
  const [error, setError] = useState('');
  const computed = useMemo(() => {
    try {
      return { values: rows.map((row) => evalExpr(expr.replace(/[^A-Fa-f0-9!&|()→\- >]/g, ''), row)), error: '' };
    } catch (e) {
      return { values: [], error: e instanceof Error ? e.message : 'Ошибка разбора' };
    }
  }, [expr, rows]);
  const shown = error || computed.error;
  return (
    <div className="truth-tool">
      <div className="tool-actions">
        <label className="shape-check">Переменных:
          <select className="input input-sm" value={varCount} onChange={(e) => { setVarCount(Number(e.target.value)); setError(''); }}>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <input className="input truth-expr" value={expr} onChange={(e) => { setExpr(e.target.value); setError(''); }}
          placeholder="Выражение, напр. A→B или !(A&B)|C" aria-label="Логическое выражение" />
      </div>
      {shown ? <div className="form-error">{shown}</div> : null}
      <div className="truth-scroll">
        <table className="mini-table truth-table">
          <thead>
            <tr>
              {names.map((n) => <th key={n}>{n}</th>)}
              <th>{expr || 'F'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri}>
                {names.map((n) => <td key={n} className="truth-fixed">{row[n]}</td>)}
                <td className={cn('truth-cell', computed.values[ri] ? 'is-true' : 'is-false')}>{computed.values[ri] ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Операторы: ! — не, &amp; — и, | — или, → — импликация. Скобки поддерживаются.</p>
    </div>
  );
}

// ────────────────────────── 4. Системы счисления ──────────────────────────
function NumberBaseTool() {
  const [input, setInput] = useState('');
  const [from, setFrom] = useState(10);
  const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'.slice(0, from);
  const value = useMemo(() => {
    const cleaned = input.trim().toUpperCase();
    if (!cleaned) return null;
    let ok = true;
    for (const ch of cleaned) if (digits.indexOf(ch) < 0 || digits.indexOf(ch) >= from) { ok = false; break; }
    if (!ok || !/^[0-9A-Z]+$/.test(cleaned)) return null;
    const n = parseInt(cleaned, from);
    return Number.isFinite(n) ? n : null;
  }, [input, from, digits]);
  const bases = [2, 8, 10, 16, 20];
  return (
    <div className="numbase-tool">
      <div className="tool-actions">
        <input className="input" inputMode="numeric" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Число" aria-label="Исходное число" />
        <select className="input input-sm" value={from} onChange={(e) => { setFrom(Number(e.target.value)); setInput(''); }} aria-label="Исходная система">
          {bases.map((b) => <option key={b} value={b}>{b}-я</option>)}
        </select>
      </div>
      {value != null ? (
        <table className="mini-table numbase-table">
          <tbody>
            {bases.map((b) => (
              <tr key={b}><td className="truth-fixed">{b}</td><td className="numbase-value">{value.toString(b).toUpperCase()}</td></tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="tool-empty muted">{input.trim() ? 'Число не принадлежит выбранной системе счисления.' : 'Введите число — перевод сразу появится во всех системах.'}</div>
      )}
      <p className="muted small">Степени двойки: {Array.from({ length: 11 }, (_, i) => 2 ** i).join(', ')}…</p>
    </div>
  );
}

// ────────────────────────── 5. Калькулятор ──────────────────────────
function calcEval(expr: string): number {
  let i = 0;
  const skip = () => { while (' \t'.includes(expr[i] || '')) i++; };
  const number = (): number => {
    skip();
    const start = i;
    while (/[0-9._]/.test(expr[i] || '')) i++;
    if (start === i) throw new Error('Ожидалось число');
    const raw = expr.slice(start, i).replace(/_/g, '');
    const n = Number(raw.replace(',', '.'));
    if (!Number.isFinite(n)) throw new Error('Некорректное число');
    return n;
  };
  const factor = (): number => {
    skip();
    if (expr[i] === '(') { i++; const v = add(); skip(); if (expr[i] !== ')') throw new Error('Не закрыта скобка'); i++; return v; }
    if (expr[i] === '-') { i++; return -factor(); }
    if (expr[i] === '+') { i++; return factor(); }
    // функции
    const m = /^(sqrt|sin|cos|tan|log|ln)\(/i.exec(expr.slice(i));
    if (m) {
      i += m[0].length;
      const arg = add();
      skip();
      if (expr[i] !== ')') throw new Error('Не закрыта скобка функции');
      i++;
      const name = m[1].toLowerCase();
      if (name === 'sqrt') return Math.sqrt(arg);
      if (name === 'sin') return Math.sin(arg);
      if (name === 'cos') return Math.cos(arg);
      if (name === 'tan') return Math.tan(arg);
      if (name === 'log') return Math.log10(arg);
      return Math.log(arg);
    }
    return number();
  };
  const power = (): number => {
    let base = factor();
    skip();
    if (expr[i] === '^') { i++; base = base ** power(); }
    return base;
  };
  const mul = (): number => {
    let v = power();
    for (;;) {
      skip();
      if (expr[i] === '*' || expr[i] === '×') { i++; v *= power(); }
      else if (expr[i] === '/' || expr[i] === '÷') { i++; const d = power(); if (d === 0) throw new Error('Деление на ноль'); v /= d; }
      else return v;
    }
  };
  const add = (): number => {
    let v = mul();
    for (;;) {
      skip();
      if (expr[i] === '+') { i++; v += mul(); }
      else if (expr[i] === '-') { i++; v -= mul(); }
      else return v;
    }
  };
  const result = add();
  skip();
  if (i < expr.length) throw new Error('Лишние символы');
  if (!Number.isFinite(result)) throw new Error('Результат не определён');
  return result;
}

function CalculatorTool() {
  const [expr, setExpr] = useDraft('calc_expr', '');
  const [result, setResult] = useState<{ value?: string; error?: string } | null>(null);
  const compute = useCallback(() => {
    try { setResult({ value: String(calcEval(expr)) }); }
    catch (e) { setResult({ error: e instanceof Error ? e.message : 'Ошибка вычисления' }); }
  }, [expr]);
  const buttons = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '(', ')', '+', '^', 'C'];
  const press = (ch: string) => {
    if (ch === 'C') { setExpr(''); setResult(null); return; }
    const mapped = ch === '÷' ? '/' : ch === '×' ? '*' : ch === '−' ? '-' : ch;
    setExpr((prev) => prev + mapped);
  };
  return (
    <div className="calc-tool">
      <input className="input calc-display" value={expr} onChange={(e) => setExpr(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') compute(); }} placeholder="Например: (120+80)*3/4" aria-label="Выражение" />
      <div className="calc-keys">
        {buttons.map((ch) => (
          <button key={ch} type="button" className={cn('calc-key', ch === 'C' && 'is-clear')} onClick={() => press(ch)}>{ch}</button>
        ))}
        <button type="button" className="calc-key calc-eq" onClick={compute}>=</button>
      </div>
      {result?.error ? <div className="form-error">{result.error}</div> : null}
      {result?.value != null ? <div className="calc-result">= {result.value}</div> : null}
      <p className="muted small">Поддерживаются: + − × ÷ ^, скобки, sqrt sin cos tan log ln. Enter — вычислить.</p>
    </div>
  );
}

// ────────────────────────── 6. Редактор строк ──────────────────────────
function StringEditorTool() {
  const [text, setText] = useDraft('string_text', '');
  const stats = useMemo(() => {
    const chars = [...text];
    const freq = new Map<string, number>();
    for (const ch of chars) freq.set(ch, (freq.get(ch) || 0) + 1);
    const sorted = [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru')).slice(0, 10);
    return { length: chars.length, unique: freq.size, sorted, reversed: [...chars].reverse().join('') };
  }, [text]);
  return (
    <div className="string-tool">
      <textarea className="code-editor string-input" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Введите строку для анализа…" aria-label="Строка" />
      <div className="string-stats">
        <span className="tag">Длина: {stats.length}</span>
        <span className="tag">Уникальных: {stats.unique}</span>
      </div>
      {stats.sorted.length ? (
        <table className="mini-table">
          <tbody>
            {stats.sorted.map(([ch, count]) => (
              <tr key={ch}><td className="truth-fixed">{ch === ' ' ? '␣' : ch}</td><td>{count}</td></tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {text ? <div className="tool-actions"><span className="muted small">Наоборот: <code>{stats.reversed.slice(0, 40)}{stats.reversed.length > 40 ? '…' : ''}</code></span></div> : null}
    </div>
  );
}

// ────────────────────────── 7. Единицы измерения ──────────────────────────
const UNIT_GROUPS: Record<string, { units: Record<string, number> }> = {
  Длина: { units: { мм: 0.001, см: 0.01, дм: 0.1, м: 1, км: 1000 } },
  Масса: { units: { мг: 1e-6, г: 0.001, кг: 1, т: 1000 } },
  Время: { units: { сек: 1, мин: 60, час: 3600, сут: 86400 } },
  Скорость: { units: { 'м/с': 1, 'км/ч': 1 / 3.6 } },
  Объём: { units: { мл: 0.001, л: 1, 'м³': 1000 } },
};

function UnitConverterTool() {
  const [group, setGroup] = useState('Длина');
  const [amount, setAmount] = useState('1');
  const [fromUnit, setFromUnit] = useState('м');
  const [toUnit, setToUnit] = useState('км');
  const units = Object.keys(UNIT_GROUPS[group].units);
  const factors = UNIT_GROUPS[group].units;
  const value = Number(amount.replace(',', '.'));
  const valid = Number.isFinite(value) && value !== 0 ? true : amount.trim() === '0';
  const result = valid && factors[fromUnit] != null && factors[toUnit] != null
    ? (value * factors[fromUnit]) / factors[toUnit]
    : null;
  return (
    <div className="units-tool">
      <div className="tool-actions">
        <select className="input input-sm" value={group} onChange={(e) => { setGroup(e.target.value); const u = Object.keys(UNIT_GROUPS[e.target.value].units); setFromUnit(u[0]); setToUnit(u[u.length - 1]); }} aria-label="Величина">
          {Object.keys(UNIT_GROUPS).map((g) => <option key={g}>{g}</option>)}
        </select>
        <input className="input input-sm" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Значение" />
        <select className="input input-sm" value={fromUnit} onChange={(e) => setFromUnit(e.target.value)} aria-label="Из">
          {units.map((u) => <option key={u}>{u}</option>)}
        </select>
        <span className="muted">→</span>
        <select className="input input-sm" value={toUnit} onChange={(e) => setToUnit(e.target.value)} aria-label="В">
          {units.map((u) => <option key={u}>{u}</option>)}
        </select>
      </div>
      {result != null ? <div className="calc-result">{amount} {fromUnit} = {Number(result.toFixed(6))} {toUnit}</div> : <div className="tool-empty muted">Введите значение — перевод появится сразу.</div>}
    </div>
  );
}

// ────────────────────────── 8. Таблицы ──────────────────────────
function MiniTableTool({ rows: initialRows = 3, cols = 3, title }: { rows?: number; cols?: number; title?: string }) {
  const [rows, setRows] = useState<string[][]>(Array.from({ length: initialRows }, () => Array(cols).fill('')));
  const setCell = (r: number, c: number, value: string) => setRows((prev) => prev.map((row, ri) => ri === r ? row.map((cell, ci) => ci === c ? value : cell) : row));
  return (
    <div className="mini-table-tool">
      {title ? <b className="small">{title}</b> : null}
      <table className="mini-table">
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>{row.map((cell, c) => <td key={c}><input value={cell} onChange={(e) => setCell(r, c, e.target.value)} aria-label={`Ячейка ${r + 1}:${c + 1}`} /></td>)}</tr>
          ))}
        </tbody>
      </table>
      <div className="tool-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows((p) => [...p, Array(p[0]?.length || cols).fill('')])}>+ строка</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows((p) => p.map((row) => [...row, '']))}>+ столбец</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows(Array.from({ length: initialRows }, () => Array(cols).fill('')))}>Сбросить</button>
      </div>
    </div>
  );
}

// ────────────────────────── 9. Код ──────────────────────────
function CodeTool({ task }: { task?: EngineTask }) {
  const taskId = task?._id ? String(task._id) : `task_${task?.n ?? 'unknown'}`;
  const [code, setCode] = useDraft(`code_${taskId}`, task?.solutions?.find((s) => s.code)?.code || '');
  const [stdin, setStdin] = useState('');
  const [output, setOutput] = useState<{ text: string; error?: string } | null>(null);
  const [running, setRunning] = useState(false);

  async function run() {
    setRunning(true);
    setOutput(null);
    try {
      const result = await runCode({ taskId, lang: 'python', code, stdin, tests: [] });
      const text = [result.stdout, result.stderr].filter(Boolean).join('\n') || '(пустой вывод)';
      setOutput({ text });
    } catch (e) {
      setOutput({ text: '', error: e instanceof Error ? e.message : 'Песочница недоступна' });
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="code-tool">
      <div className="tool-actions">
        <span className="tag">python</span>
        <button type="button" className="btn btn-primary btn-sm" disabled={running} onClick={run}>
          {running ? 'Запускаем…' : '▶ Запустить'}
        </button>
        <span className="muted small">Запуск идёт через изолированную песочницу сервера.</span>
      </div>
      <CodeMirrorBox value={code} onChange={setCode} onRun={run} placeholder="# ваш код" ariaLabel="Код" minHeight={220} />
      <details className="code-stdin">
        <summary className="muted small">stdin (входные данные)</summary>
        <textarea className="code-editor" rows={2} value={stdin} onChange={(e) => setStdin(e.target.value)} spellCheck={false} aria-label="stdin" />
      </details>
      {output ? (
        <pre className={cn('code-block', output.error && 'is-error')}>
          {output.error ? `⚠ ${output.error}` : output.text}
        </pre>
      ) : null}
    </div>
  );
}

// ────────────────────────── 8.5 График функции ──────────────────────────
// Построение y=f(x) на canvas: сетка, оси, автоподбор Y, зум по X.
function GraphPlotTool() {
  const [expr, setExpr] = useDraft('graph_fn', 'x^2/10-2');
  const [xRange, setXRange] = useState<[number, number]>([-10, 10]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const samples = useMemo(() => {
    const [x0, x1] = xRange;
    const W = 600;
    const pts: { px: number; y: number }[] = [];
    let ymin = Infinity;
    let ymax = -Infinity;
    for (let px = 0; px <= W; px++) {
      const x = x0 + ((x1 - x0) * px) / W;
      let y = NaN;
      try {
        y = calcEval(expr.replace(/x/gi, `(${x})`));
      } catch { /* точка не определена — разрыв графика */ }
      pts.push({ px, y });
      if (Number.isFinite(y) && Math.abs(y) < 1e6) {
        ymin = Math.min(ymin, y);
        ymax = Math.max(ymax, y);
      }
    }
    if (!Number.isFinite(ymin)) { ymin = -10; ymax = 10; }
    const pad = Math.max((ymax - ymin) * 0.12, 0.5);
    return { pts, ymin: ymin - pad, ymax: ymax + pad, W };
  }, [expr, xRange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = window.devicePixelRatio || 1;
    const w = wrap.clientWidth;
    const h = 320;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const { pts, ymin, ymax, W: SW } = samples;
    const [x0, x1] = xRange;
    const sx = (px: number) => (px / SW) * w;
    const sy = (y: number) => h - ((y - ymin) / (ymax - ymin)) * h;
    const mx = (x: number) => ((x - x0) / (x1 - x0)) * w;

    // сетка и подписи
    ctx.font = '10px ui-monospace, monospace';
    ctx.textBaseline = 'top';
    const step = niceStep((x1 - x0) / 8);
    ctx.strokeStyle = 'rgba(148,163,184,0.14)';
    ctx.fillStyle = '#64748b';
    ctx.lineWidth = 1;
    for (let gx = Math.ceil(x0 / step) * step; gx <= x1; gx += step) {
      const px = mx(gx);
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
      ctx.fillText(fmtNum(gx), px + 3, h - 14);
    }
    const ystep = niceStep((ymax - ymin) / 6);
    for (let gy = Math.ceil(ymin / ystep) * ystep; gy <= ymax; gy += ystep) {
      const py = sy(gy);
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke();
      ctx.fillText(fmtNum(gy), 4, py + 2);
    }
    // оси
    ctx.strokeStyle = 'rgba(226,232,240,0.35)';
    ctx.lineWidth = 1.2;
    if (ymin < 0 && ymax > 0) { ctx.beginPath(); ctx.moveTo(0, sy(0)); ctx.lineTo(w, sy(0)); ctx.stroke(); }
    if (x0 < 0 && x1 > 0) { ctx.beginPath(); ctx.moveTo(mx(0), 0); ctx.lineTo(mx(0), h); ctx.stroke(); }

    // график
    ctx.strokeStyle = '#8FB6FF';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(143,182,255,0.45)';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    let pen = false;
    for (const p of pts) {
      const x = x0 + ((x1 - x0) * p.px) / SW;
      const ok = Number.isFinite(p.y) && p.y >= ymin - (ymax - ymin) && p.y <= ymax + (ymax - ymin);
      if (!ok) { pen = false; continue; }
      const px = sx(p.px);
      const py = sy(p.y);
      if (!pen) { ctx.moveTo(px, py); pen = true; }
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }, [samples, xRange]);

  const zoomX = (f: number) => {
    setXRange(([a, b]) => {
      const c = (a + b) / 2;
      const half = ((b - a) / 2) / f;
      return [c - half, c + half];
    });
  };

  return (
    <div className="graph-plot-tool">
      <div className="tool-actions">
        <input className="input input-sm graph-fn" value={expr} onChange={(e) => setExpr(e.target.value)}
          placeholder="f(x), напр. sin(x)+x^2/10" aria-label="Функция" spellCheck={false} />
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => zoomX(1.4)} title="Приблизить">＋</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => zoomX(1 / 1.4)} title="Отдалить">－</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setXRange([-10, 10])}>Сбросить вид</button>
      </div>
      <div className="graph-plot-wrap" ref={wrapRef}>
        <canvas ref={canvasRef} aria-label="График функции" role="img" />
      </div>
      <p className="muted small">
        Поддерживается: x, числа, + − * / ^, скобки, sqrt, sin, cos, tan, log, ln.
        Пример: <code>x^2/10-2</code>, <code>sin(x)</code>, <code>1/x</code>.
      </p>
      {(() => { try { calcEval(expr.replace(/x/gi, '(1)')); return null; } catch { return <div className="form-error">Проверьте выражение — например, sin(x) или x^2-4</div>; } })()}
    </div>
  );
}

function niceStep(raw: number): number {
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * pow;
}

function fmtNum(v: number): string {
  return Math.abs(v) >= 1000 || (Math.abs(v) < 0.001 && v !== 0)
    ? v.toExponential(1)
    : String(Math.round(v * 1000) / 1000);
}

// ────────────────────────── Роутер инструментов ──────────────────────────
function ToolPanel({ tool, task }: { tool: EngineTool; task?: EngineTask }) {
  const id = tool.id;
  const kind = tool.kind;
  // Редактор фигур — «как на настоящем экзамене»
  if (id === 'graphPlot' || kind === 'plot') return <GraphPlotTool />;
  if (id === 'drawing' || id === 'brush' || id === 'pencil' || id === 'turtle'
    || kind === 'drawing' || kind === 'geometry' || kind === 'canvas') {
    return <ShapeEditor storageKey={id} />;
  }
  if (id === 'graphCanvas' || id === 'processGraph' || id === 'recursionTree' || id === 'gameTree' || kind === 'graph' || kind === 'tree' || kind === 'game') {
    return <GraphTool task={task} />;
  }
  if (id === 'truthTable' || kind === 'logic') return <TruthTableTool />;
  if (id === 'numberBase' || kind === 'numeric') return <NumberBaseTool />;
  if (id === 'calculator' || kind === 'calculator') return <CalculatorTool />;
  if (id === 'stringEditor' || kind === 'text') return <StringEditorTool />;
  if (id === 'unitConverter' || kind === 'units') return <UnitConverterTool />;
  if (id === 'codeEditor' || kind === 'code') return <CodeTool task={task} />;
  if (id === 'dpTable' || kind === 'table') return <MiniTableTool rows={id === 'dpTable' ? 5 : 3} cols={id === 'dpTable' ? 8 : 3} title={id === 'dpTable' ? 'Таблица динамического программирования' : undefined} />;
  if (id === 'matching' || kind === 'matching') return <MatchingTool />;
  return (
    <div className="tool-empty">
      <b>{tool.label}</b>
      <p className="muted small">Этот инструмент появится позже. Решение можно записать в поле ответа ниже —
      черновик сохраняется автоматически, а текст задания остаётся выделяемым.</p>
    </div>
  );
}

// Соотнесение: кликабельная карточка-переключатель
function MatchingTool() {
  const pairs = useMemo(() => [
    ['А', '1'], ['Б', '2'], ['В', '3'],
  ], []);
  const [left, setLeft] = useDraft<Record<string, string>>('matching_left', {});
  const options = ['1', '2', '3', '4', '5'];
  return (
    <div className="matching-tool">
      {pairs.map(([l]) => (
        <div className="tool-actions" key={l}>
          <b>{l}</b>
          <div className="matching-options">
            {options.map((o) => (
              <button key={o} type="button" className={cn('matching-opt', left[l] === o && 'is-active')} onClick={() => setLeft({ ...left, [l]: o })}>{o}</button>
            ))}
          </div>
        </div>
      ))}
      <div className="tool-actions"><button type="button" className="btn btn-ghost btn-sm" onClick={() => setLeft({})}>Сбросить</button></div>
    </div>
  );
}

export function ToolDock({ tools, task }: { tools?: EngineTool[]; task?: EngineTask }) {
  const list = tools?.length ? tools : [];
  const [active, setActive] = useState<string>(list[0]?.id || '');
  if (!list.length) return null;
  const current = list.find((tool) => tool.id === active) || list[0];
  return (
    <aside className="tool-dock" aria-label="Инструменты задания">
      <div className="tool-dock-tabs" role="tablist">
        {list.map((tool) => (
          <button key={tool.id} type="button" role="tab" aria-selected={current.id === tool.id}
            className={cn('tool-tab', current.id === tool.id && 'is-active')} onClick={() => setActive(tool.id)} title={tool.label}>
            <span className="tool-tab-icon">{tool.icon || '•'}</span><span className="tool-tab-label">{tool.label}</span>
          </button>
        ))}
      </div>
      <div className="tool-dock-panel"><ToolPanel tool={current} task={task} /></div>
    </aside>
  );
}