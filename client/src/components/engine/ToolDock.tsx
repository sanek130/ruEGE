import { useMemo, useState } from 'react';
import type { EngineTask, EngineTool } from '../../lib/types';
import { cn } from '../../lib/utils';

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
  if (!nodes.length) return <div className="tool-empty muted">В условии не найден граф вида «1→2».</div>;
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

function CodeTool({ task }: { task?: EngineTask }) {
  const [code, setCode] = useState(task?.solutions?.find((s) => s.code)?.code || '');
  const [lang] = useState('python');
  return (
    <div className="code-tool">
      <div className="tool-actions"><span className="tag">{lang}</span><span className="muted small">Песочница исполнения будет подключена отдельным сервисом</span></div>
      <textarea className="code-editor" value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} placeholder="# ваш код" />
      <div className="tool-actions"><button type="button" className="btn btn-ghost btn-sm" disabled title="Исполнение кода появится после подключения sandbox">Запустить</button></div>
    </div>
  );
}

function MiniTableTool() {
  const [rows, setRows] = useState<string[][]>(Array.from({ length: 3 }, () => Array(3).fill('')));
  const setCell = (r: number, c: number, value: string) => setRows((prev) => prev.map((row, ri) => ri === r ? row.map((cell, ci) => ci === c ? value : cell) : row));
  return (
    <div className="mini-table-tool">
      <table className="mini-table">
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>{row.map((cell, c) => <td key={c}><input value={cell} onChange={(e) => setCell(r, c, e.target.value)} aria-label={`Ячейка ${r + 1}:${c + 1}`} /></td>)}</tr>
          ))}
        </tbody>
      </table>
      <div className="tool-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows((p) => [...p, Array(p[0]?.length || 3).fill('')])}>+ строка</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows((p) => p.map((row) => [...row, '']))}>+ столбец</button>
      </div>
    </div>
  );
}

function ToolPanel({ tool, task }: { tool: EngineTool; task?: EngineTask }) {
  if (tool.id === 'graphCanvas' || tool.kind === 'graph') return <GraphTool task={task} />;
  if (tool.id === 'codeEditor' || tool.kind === 'code') return <CodeTool task={task} />;
  if (tool.id === 'miniTable' || tool.kind === 'table') return <MiniTableTool />;
  return <div className="tool-empty muted">Инструмент «{tool.label}» подключён к реестру движка. Специализированный интерфейс появится в следующем проходе.</div>;
}

export function ToolDock({ tools, task }: { tools?: EngineTool[]; task?: EngineTask }) {
  const list = tools?.length ? tools : [];
  const [active, setActive] = useState<string>(list[0]?.id || '');
  if (!list.length) return null;
  const current = list.find((tool) => tool.id === active) || list[0];
  return (
    <aside className="tool-dock" aria-label="Инструменты задания">
      <div className="tool-dock-tabs">
        {list.map((tool) => (
          <button key={tool.id} type="button" className={cn('tool-tab', current.id === tool.id && 'is-active')} onClick={() => setActive(tool.id)} title={tool.label}>
            <span className="tool-tab-icon">{tool.icon || '•'}</span><span className="tool-tab-label">{tool.label}</span>
          </button>
        ))}
      </div>
      <div className="tool-dock-panel"><ToolPanel tool={current} task={task} /></div>
    </aside>
  );
}
