import { useMemo, useState } from "react";
import { Calculator, Code2, Network, Plus, RotateCcw, Table2 } from "lucide-react";
import { GlassButton } from "@/components/liquid-glass";
import type { CatalogTask, EngineSolution } from "@/lib/catalog";
import { MarkdownBlock } from "@/lib/markdown";

function parseGraph(body = "") {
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
    const total = (adj.get(node) || []).reduce(
      (sum, next) => sum + visit(next, new Set(seen)),
      0,
    );
    memo.set(node, total);
    return total;
  };
  return visit(start);
}

function GraphTool({ task }: { task: CatalogTask }) {
  const { nodes, edges } = useMemo(() => parseGraph(task.body), [task.body]);
  const paths = useMemo(() => countPaths(nodes, edges), [nodes, edges]);
  const [marked, setMarked] = useState<Set<string>>(() => new Set());

  if (!nodes.length) {
    return <p className="text-sm text-muted">В условии нет графа вида «1→2».</p>;
  }

  const pos = new Map(
    nodes.map((n, i) => [
      n,
      { x: 46 + (i % 4) * 98, y: 54 + Math.floor(i / 4) * 86 },
    ]),
  );
  const edgeKey = (a: number, b: number) => `${a}-${b}`;
  const toggleEdge = (key: string) => {
    setMarked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-xl border border-line bg-canvas p-2">
        <svg viewBox="0 0 420 210" className="block h-auto w-full" role="img" aria-label="Интерактивный граф">
          <defs>
            <marker
              id="ruege-arrow"
              viewBox="0 0 10 10"
              refX="22"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#88b6ff" />
            </marker>
          </defs>
          {edges.map(([a, b]) => {
            const pa = pos.get(a);
            const pb = pos.get(b);
            if (!pa || !pb) return null;
            const key = edgeKey(a, b);
            const active = marked.has(key);
            return (
              <g key={key} className="cursor-pointer" onClick={() => toggleEdge(key)}>
                <line
                  x1={pa.x}
                  y1={pa.y}
                  x2={pb.x}
                  y2={pb.y}
                  stroke="transparent"
                  strokeWidth="16"
                />
                <line
                  x1={pa.x}
                  y1={pa.y}
                  x2={pb.x}
                  y2={pb.y}
                  stroke={active ? "#88b6ff" : "#ffffff45"}
                  strokeWidth={active ? 3 : 2}
                  markerEnd="url(#ruege-arrow)"
                />
              </g>
            );
          })}
          {nodes.map((n) => {
            const p = pos.get(n);
            if (!p) return null;
            return (
              <g key={n}>
                <circle cx={p.x} cy={p.y} r="17" fill="#131419" stroke="#88b6ff" strokeWidth="2" />
                <text
                  x={p.x}
                  y={p.y + 5}
                  textAnchor="middle"
                  fill="#f5f5f5"
                  fontSize="13"
                  fontWeight="600"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {n}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span>
          Путей {nodes[0]} → {nodes[nodes.length - 1]}:{" "}
          <strong className="font-mono text-white">{paths}</strong>
        </span>
        <span className="text-white/20">·</span>
        <span>Нажимайте на рёбра, чтобы помечать маршруты</span>
        <div className="ml-auto flex gap-1.5">
          <button
            type="button"
            className="task-chip"
            onClick={() => setMarked(new Set(edges.map(([a, b]) => edgeKey(a, b))))}
          >
            Выделить все
          </button>
          <button type="button" className="task-chip" onClick={() => setMarked(new Set())}>
            Сбросить
          </button>
        </div>
      </div>
    </div>
  );
}

function MiniTableTool() {
  const [rows, setRows] = useState<string[][]>(() =>
    Array.from({ length: 3 }, () => Array(3).fill("")),
  );
  const setCell = (r: number, c: number, value: string) =>
    setRows((prev) =>
      prev.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? value : cell)) : row)),
    );

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-line bg-canvas">
        <table className="w-full border-collapse">
          <tbody>
            {rows.map((row, r) => (
              <tr key={r} className="border-b border-line last:border-b-0">
                {row.map((cell, c) => (
                  <td key={c} className="border-r border-line p-0 last:border-r-0">
                    <input
                      value={cell}
                      onChange={(e) => setCell(r, c, e.target.value)}
                      aria-label={`Ячейка ${r + 1}:${c + 1}`}
                      placeholder={r === 0 ? `Колонка ${c + 1}` : ""}
                      className="w-full min-w-[76px] bg-transparent px-2.5 py-2 text-center font-mono text-xs text-white placeholder:text-white/25 focus:bg-white/[0.04] focus:outline-none"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="task-chip"
          onClick={() => setRows((p) => [...p, Array(p[0]?.length || 3).fill("")])}
        >
          <Plus className="size-3.5" /> Строка
        </button>
        <button
          type="button"
          className="task-chip"
          onClick={() => setRows((p) => p.map((row) => [...row, ""]))}
        >
          <Plus className="size-3.5" /> Столбец
        </button>
        <button
          type="button"
          className="task-chip ml-auto"
          onClick={() => setRows(Array.from({ length: 3 }, () => Array(3).fill("")))}
        >
          <RotateCcw className="size-3.5" /> Очистить
        </button>
      </div>
    </div>
  );
}

function CalculatorTool() {
  const [expr, setExpr] = useState("");
  const result = useMemo(() => {
    const clean = expr.trim().replace(/,/g, ".").replace(/×/g, "*").replace(/÷/g, "/").replace(/\^/g, "**");
    if (!clean) return "";
    if (!/^[0-9+\-*/().\s]+$/.test(clean)) return "Только числа и + − × ÷ ( )";
    try {
      const val = Function(`"use strict"; return (${clean});`)() as unknown;
      if (typeof val === "number" && Number.isFinite(val)) return String(Number(val.toFixed(6)));
      return "Не вычисляется";
    } catch {
      return "…";
    }
  }, [expr]);

  return (
    <div className="space-y-2.5">
      <input
        value={expr}
        onChange={(e) => setExpr(e.target.value)}
        placeholder="Например: (2**3) * 5 - 14"
        aria-label="Выражение для расчёта"
        className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-muted"
      />
      <div className="flex items-center justify-between text-xs text-muted">
        <span>Поддерживаются + − * / ** и скобки</span>
        {result && <strong className="font-mono text-base text-mint">= {result}</strong>}
      </div>
    </div>
  );
}

const TOOL_LABELS: Record<string, { label: string; icon: typeof Network }> = {
  graphCanvas: { label: "Граф", icon: Network },
  miniTable: { label: "Таблица", icon: Table2 },
  calculator: { label: "Калькулятор", icon: Calculator },
  codeEditor: { label: "Python", icon: Code2 },
};

export function EngineToolDock({
  task,
  onOpenCode,
}: {
  task: CatalogTask;
  onOpenCode?: (starterCode?: string) => void;
}) {
  const tools = (task.tools || []).filter((id) => id in TOOL_LABELS);
  const [active, setActive] = useState<string>(tools[0] || "");
  if (!tools.length) return null;
  const current = tools.includes(active) ? active : tools[0];
  const codeSample = task.solutions?.find((s) => s.code)?.code;

  return (
    <section className="rounded-2xl border border-line bg-white/[0.02] p-4" aria-label="Инструменты задания">
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {tools.map((id) => {
          const meta = TOOL_LABELS[id];
          const Icon = meta.icon;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={current === id}
              className={`task-chip ${current === id ? "is-on" : ""}`}
              onClick={() => setActive(id)}
            >
              <Icon className="size-3.5" />
              {meta.label}
            </button>
          );
        })}
      </div>
      {current === "graphCanvas" && <GraphTool task={task} />}
      {current === "miniTable" && <MiniTableTool />}
      {current === "calculator" && <CalculatorTool />}
      {current === "codeEditor" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-canvas p-3.5">
          <p className="text-sm text-muted">
            Откройте встроенную среду Python 3 (Pyodide), чтобы проверить решение кодом.
          </p>
          <GlassButton
            size="sm"
            material="tinted"
            icon={<Code2 className="size-4" />}
            iconPosition="start"
            onClick={() => onOpenCode?.(codeSample)}
          >
            Открыть Python 3
          </GlassButton>
        </div>
      )}
    </section>
  );
}

const METHOD_LABELS: Record<string, string> = {
  analytic: "Аналитический",
  graph: "Граф",
  code: "Python",
  enumerate: "Перебор",
  visual: "Визуальный",
  table: "Таблица",
};

export function SolutionTabs({
  solutions,
  revealed,
  onOpenCode,
}: {
  solutions?: EngineSolution[];
  revealed: boolean;
  onOpenCode?: (starterCode?: string) => void;
}) {
  const [active, setActive] = useState(0);
  if (!solutions?.length) return null;
  const current = solutions[active] || solutions[0];

  return (
    <section className="rounded-2xl border border-line bg-white/[0.02] p-4" aria-label="Способы решения">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-white">Способы решения</h4>
        {!revealed && <span className="text-xs text-muted">Откроется после проверки или нажатия «Разбор»</span>}
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="tablist">
        {solutions.map((sol, idx) => (
          <button
            key={`${sol.method}-${idx}`}
            type="button"
            role="tab"
            aria-selected={idx === active}
            className={`task-chip ${idx === active ? "is-on" : ""}`}
            onClick={() => setActive(idx)}
          >
            {sol.title || METHOD_LABELS[sol.method] || sol.method}
          </button>
        ))}
      </div>
      {revealed ? (
        <div className="space-y-3">
          {current.body && <MarkdownBlock text={current.body} />}
          {current.code && (
            <div className="space-y-2">
              <pre className="overflow-x-auto rounded-xl border border-line bg-canvas p-3.5 font-mono text-xs leading-6 text-[#dfebe3]">
                <code>{current.code}</code>
              </pre>
              {onOpenCode && (
                <GlassButton size="sm" onClick={() => onOpenCode(current.code)}>
                  Запустить в редакторе Python
                </GlassButton>
              )}
            </div>
          )}
          {current.answer && (
            <p className="text-xs text-muted">
              Ответ способа: <strong className="font-mono text-mint">{current.answer}</strong>
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted">
          Попробуйте решить самостоятельно — затем откроется подробный разбор всеми способами.
        </p>
      )}
    </section>
  );
}
