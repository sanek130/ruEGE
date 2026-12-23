import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Глобальный аннотатор картинок заданий: клик по <img> в контенте задания
// (React и legacy-страницы — слушатель на document) открывает разметку.

const CONTENT_SELECTOR =
  '.prose, .engine-body, .engine-instruction, .engine-explanation, .engine-passage, .theory-body, .content-body, .task-text, .md-body';

type Pt = { x: number; y: number }; // нормализованные координаты 0..1 относительно картинки

type Stroke =
  | { kind: 'pen' | 'line' | 'arrow' | 'rect' | 'highlight'; color: string; w: number; pts: Pt[] }
  | { kind: 'angle'; color: string; w: number; pts: [Pt, Pt, Pt] }
  | { kind: 'text'; color: string; size: number; pt: Pt; text: string };

type ToolId = 'pen' | 'arrow' | 'line' | 'angle' | 'highlight' | 'text' | 'eraser' | 'pan';

const TOOLS: { id: ToolId; label: string; title: string }[] = [
  { id: 'pen', label: '✎', title: 'Карандаш — свободная линия' },
  { id: 'arrow', label: '↗', title: 'Стрелка' },
  { id: 'line', label: '╱', title: 'Линия' },
  { id: 'angle', label: '∠', title: 'Угол — кликните 3 точки: начало, вершина, конец' },
  { id: 'highlight', label: '▭', title: 'Выделение области' },
  { id: 'text', label: 'T', title: 'Подпись — кликните и введите текст' },
  { id: 'eraser', label: '◻', title: 'Ластик — кликните по штриху' },
  { id: 'pan', label: '✋', title: 'Рука — перемещение при зуме' },
];

const COLORS = ['#ff5d5d', '#ffb020', '#3ddc84', '#38bdf8', '#a78bfa', '#f472b6', '#f8fafc', '#0f172a'];
const WIDTHS = [0.003, 0.006, 0.012];

const storeKey = (src: string) => {
  let h = 5381;
  for (let i = 0; i < src.length; i++) h = ((h << 5) + h + src.charCodeAt(i)) >>> 0;
  return `ruege:ann:${h.toString(36)}`;
};

function loadStrokes(src: string): Stroke[] {
  try {
    const raw = localStorage.getItem(storeKey(src));
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveStrokes(src: string, strokes: Stroke[]) {
  try {
    localStorage.setItem(storeKey(src), JSON.stringify(strokes));
  } catch { /* quota */ }
}

// ---- геометрия ----

function dist(a: Pt, b: Pt) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointSegDist(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function strokeHit(stroke: Stroke, p: Pt, tol: number): boolean {
  if (stroke.kind === 'text') return dist(stroke.pt, p) < Math.max(tol, stroke.size * 0.6);
  if (stroke.kind === 'angle') {
    const [a, b, c] = stroke.pts;
    return pointSegDist(p, a, b) < tol || pointSegDist(p, b, c) < tol || dist(p, b) < tol * 2;
  }
  const pts = stroke.pts;
  if (pts.length === 1) return dist(pts[0], p) < tol;
  for (let i = 0; i < pts.length - 1; i++) {
    if (pointSegDist(p, pts[i], pts[i + 1]) < tol) return true;
  }
  return dist(pts[pts.length - 1], p) < tol;
}

function angleOf(a: Pt, b: Pt, c: Pt) {
  // угол ABC в градусах
  const bax = a.x - b.x;
  const bay = a.y - b.y;
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;
  const dot = bax * bcx + bay * bcy;
  const la = Math.hypot(bax, bay);
  const lc = Math.hypot(bcx, bcy);
  if (!la || !lc) return 0;
  return (Math.acos(Math.max(-1, Math.min(1, dot / (la * lc)))) * 180) / Math.PI;
}

// ---- отрисовка ----

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, W: number, H: number) {
  const X = (p: Pt) => p.x * W;
  const Y = (p: Pt) => p.y * H;
  const px = (w: number) => Math.max(1.5, w * W);
  ctx.save();
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = px(s.kind === 'text' ? 0 : s.w);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (s.kind === 'pen' || s.kind === 'line') {
    ctx.beginPath();
    s.pts.forEach((p, i) => (i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))));
    if (s.kind === 'pen' && s.pts.length === 1) {
      ctx.lineTo(X(s.pts[0]) + 0.1, Y(s.pts[0]));
    }
    ctx.stroke();
  } else if (s.kind === 'arrow') {
    const [a, b] = s.pts;
    const x1 = X(a);
    const y1 = Y(a);
    const x2 = X(b);
    const y2 = Y(b);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const head = Math.max(10, px(s.w) * 4);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(ang) * head * 0.6, y2 - Math.sin(ang) * head * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  } else if (s.kind === 'rect' || s.kind === 'highlight') {
    const [a, b] = s.pts;
    const x = Math.min(X(a), X(b));
    const y = Math.min(Y(a), Y(b));
    const w = Math.abs(X(b) - X(a));
    const h = Math.abs(Y(b) - Y(a));
    if (s.kind === 'highlight') {
      ctx.globalAlpha = 0.28;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
    }
    ctx.strokeRect(x, y, w, h);
  } else if (s.kind === 'angle') {
    const [a, b, c] = s.pts;
    const bx = X(b);
    const by = Y(b);
    const ax = X(a);
    const ay = Y(a);
    const cx = X(c);
    const cy = Y(c);
    const r = Math.max(14, Math.min(Math.hypot(ax - bx, ay - by), Math.hypot(cx - bx, cy - by)) * 0.3);
    const a1 = Math.atan2(ay - by, ax - bx);
    const a2 = Math.atan2(cy - by, cx - bx);
    let d = a2 - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    ctx.beginPath();
    ctx.arc(bx, by, r, a1, a1 + d, d < 0);
    ctx.stroke();
    const mid = a1 + d / 2;
    const lx = bx + Math.cos(mid) * (r + 14);
    const ly = by + Math.sin(mid) * (r + 14);
    const deg = Math.round(angleOf(a, b, c));
    ctx.font = `600 ${Math.max(13, H * 0.022)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${deg}°`, lx, ly);
  } else if (s.kind === 'text') {
    ctx.font = `600 ${Math.max(12, s.size * H)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.text, X(s.pt), Y(s.pt));
  }
  ctx.restore();
}

function redraw(
  canvas: HTMLCanvasElement,
  strokes: Stroke[],
  draft: Stroke | null,
  W: number,
  H: number,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  for (const s of strokes) drawStroke(ctx, s, W, H);
  if (draft) drawStroke(ctx, draft, W, H);
}

// ---- компонент ----

function ImageAnnotator({ src, onClose }: { src: string; onClose: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [tool, setTool] = useState<ToolId>('pen');
  const [color, setColor] = useState(COLORS[3]);
  const [widthIdx, setWidthIdx] = useState(1);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [draft, setDraft] = useState<Stroke | null>(null);
  const [anglePts, setAnglePts] = useState<Pt[]>([]);
  const [view, setView] = useState({ z: 1, tx: 0, ty: 0 });
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [hist, setHist] = useState<{ past: Stroke[][]; future: Stroke[][] }>({ past: [], future: [] });
  const [textInput, setTextInput] = useState<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const [textValue, setTextValue] = useState('');

  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panRef = useRef<{ sx: number; sy: number; tx: number; ty: number } | null>(null);
  const drawRef = useRef<{ pts: Pt[] } | null>(null);
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;
  const histRef = useRef(hist);
  histRef.current = hist;

  // загрузка картинки + восстановление разметки
  useEffect(() => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => {
      setImg(el);
      setStrokes(loadStrokes(src));
    };
    el.onerror = () => setLoadError(true);
    el.src = src;
  }, [src]);

  // размеры сцены: вписать картинку в вьюпорт
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || !img) return;
    const fitStage = () => {
      const pad = 24;
      const aw = vp.clientWidth - pad;
      const ah = vp.clientHeight - pad;
      const fit = Math.min(aw / img.naturalWidth, ah / img.naturalHeight, 1.6);
      const w = img.naturalWidth * fit;
      const h = img.naturalHeight * fit;
      setStage({ w, h });
      setView({ z: 1, tx: (vp.clientWidth - w) / 2, ty: (vp.clientHeight - h) / 2 });
    };
    fitStage();
    const ro = new ResizeObserver(fitStage);
    ro.observe(vp);
    return () => ro.disconnect();
  }, [img]);

  // перерисовка канваса
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas && stage.w) redraw(canvas, strokes, draft, stage.w, stage.h);
  }, [strokes, draft, stage]);

  const toNorm = useCallback(
    (clientX: number, clientY: number): Pt | null => {
      const canvas = canvasRef.current;
      if (!canvas || !stage.w) return null;
      const r = canvas.getBoundingClientRect();
      return {
        x: Math.min(1, Math.max(0, (clientX - r.left) / r.width)),
        y: Math.min(1, Math.max(0, (clientY - r.top) / r.height)),
      };
    },
    [stage],
  );

  const applyStrokes = useCallback((next: Stroke[]) => {
    setStrokes(next);
    saveStrokes(src, next);
  }, [src]);

  // commitStrokes сам кладёт текущее состояние в past — вызывать только при реальном изменении
  const commitStrokes = useCallback(
    (next: Stroke[]) => {
      const h = histRef.current;
      setHist({ past: [...h.past.slice(-59), strokesRef.current], future: [] });
      applyStrokes(next);
    },
    [applyStrokes],
  );

  const undo = useCallback(() => {
    const h = histRef.current;
    if (!h.past.length) return;
    const prev = h.past[h.past.length - 1];
    setHist({ past: h.past.slice(0, -1), future: [strokesRef.current, ...h.future].slice(0, 60) });
    applyStrokes(prev);
  }, [applyStrokes]);

  const redo = useCallback(() => {
    const h = histRef.current;
    if (!h.future.length) return;
    const nxt = h.future[0];
    setHist({ past: [...h.past.slice(-59), strokesRef.current], future: h.future.slice(1) });
    applyStrokes(nxt);
  }, [applyStrokes]);

  // zoom к курсору
  const zoomAt = useCallback(
    (clientX: number, clientY: number, factor: number) => {
      const vp = viewportRef.current;
      if (!vp) return;
      setView((v) => {
        const z2 = Math.min(8, Math.max(1, v.z * factor));
        if (z2 === v.z) return v;
        const vr = vp.getBoundingClientRect();
        const cx = clientX - vr.left;
        const cy = clientY - vr.top;
        // точка сцены под курсором: sx=(cx-tx)/z
        const sx = (cx - v.tx) / v.z;
        const sy = (cy - v.ty) / v.z;
        return { z: z2, tx: cx - sx * z2, ty: cy - sy * z2 };
      });
    },
    [],
  );

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.15 : 1 / 1.15);
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  // pointer interactions
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button === 2) return;
    const p = toNorm(e.clientX, e.clientY);
    if (!p) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);

    if (tool === 'pan' || e.button === 1) {
      panRef.current = { sx: e.clientX, sy: e.clientY, tx: view.tx, ty: view.ty };
      return;
    }
    if (tool === 'eraser') {
      const tol = 14 / stage.w;
      const idx = [...strokesRef.current].reverse().findIndex((s) => strokeHit(s, p, tol));
      if (idx >= 0) {
        const real = strokesRef.current.length - 1 - idx;
        commitStrokes(strokesRef.current.filter((_, i) => i !== real));
      }
      return;
    }
    if (tool === 'text') {
      const vr = viewportRef.current?.getBoundingClientRect();
      setTextInput({
        x: e.clientX - (vr?.left || 0),
        y: e.clientY - (vr?.top || 0),
        vx: p.x,
        vy: p.y,
      });
      setTextValue('');
      return;
    }
    if (tool === 'angle') {
      const next = [...anglePts, p];
      if (next.length === 3) {
        commitStrokes([...strokesRef.current, { kind: 'angle', color, w: WIDTHS[widthIdx], pts: [next[0], next[1], next[2]] }]);
        setAnglePts([]);
      } else {
        setAnglePts(next);
      }
      return;
    }
    // рисующие инструменты
    const base = { color, w: WIDTHS[widthIdx] };
    if (tool === 'pen') {
      drawRef.current = { pts: [p] };
      setDraft({ kind: 'pen', ...base, pts: [p] });
    } else {
      drawRef.current = { pts: [p] };
      setDraft({ kind: tool === 'arrow' ? 'arrow' : tool === 'line' ? 'line' : 'highlight', ...base, pts: [p, p] } as Stroke);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (panRef.current) {
      setView((v) => ({ ...v, tx: panRef.current!.tx + (e.clientX - panRef.current!.sx), ty: panRef.current!.ty + (e.clientY - panRef.current!.sy) }));
      return;
    }
    const p = toNorm(e.clientX, e.clientY);
    if (!p) return;
    if (drawRef.current && draft && draft.kind !== 'angle' && draft.kind !== 'text') {
      if (draft.kind === 'pen') {
        const last = drawRef.current.pts[drawRef.current.pts.length - 1];
        // отсекаем микро-сдвиги — иначе каждая точка pointermove перерисовывает весь canvas
        if (last && Math.hypot(p.x - last.x, p.y - last.y) < 0.0015) return;
        const pts = [...drawRef.current.pts, p];
        drawRef.current.pts = pts;
        setDraft({ ...draft, pts });
      } else {
        const pts = [drawRef.current.pts[0], p];
        drawRef.current.pts = pts;
        setDraft({ ...draft, pts });
      }
    }
  };

  const onPointerUp = () => {
    if (panRef.current) {
      panRef.current = null;
      return;
    }
    if (draft && drawRef.current) {
      const pts = drawRef.current.pts;
      if (pts.length > 1 || draft.kind === 'pen') {
        const stroke: Stroke = { ...draft, pts: draft.kind === 'pen' ? pts : [pts[0], pts[pts.length - 1]] } as Stroke;
        commitStrokes([...strokesRef.current, stroke]);
      }
    }
    drawRef.current = null;
    setDraft(null);
  };

  const commitText = () => {
    const text = textValue.trim();
    if (textInput && text) {
      commitStrokes([...strokesRef.current, { kind: 'text', color, size: 0.028, pt: { x: textInput.vx, y: textInput.vy }, text }]);
    }
    setTextInput(null);
    setTextValue('');
  };

  // хоткеи: Ctrl+Z / Ctrl+Y, Delete — удалить последний штрих
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea')) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
        e.preventDefault();
        redo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        commitStrokes(strokesRef.current.slice(0, -1));
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [undo, redo, commitStrokes]);

  const exportPng = () => {
    if (!img) return;
    const maxW = 1800;
    const scale = Math.min(1, maxW / img.naturalWidth);
    const W = Math.round(img.naturalWidth * scale);
    const H = Math.round(img.naturalHeight * scale);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    try {
      ctx.drawImage(img, 0, 0, W, H);
    } catch {
      return; // canvas испорчен CORS — экспорт недоступен
    }
    for (const s of strokesRef.current) drawStroke(ctx, s, W, H);
    try {
      c.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'zadacha-razmetka.png';
        a.click();
        URL.revokeObjectURL(a.href);
      }, 'image/png');
    } catch { /* canvas испорчен CORS */ }
  };

  const accent = (() => {
    try {
      const el = document.querySelector('[class*="subj-"]');
      const v = el ? getComputedStyle(el).getPropertyValue('--subj').trim() : '';
      return v || '#38bdf8';
    } catch {
      return '#38bdf8';
    }
  })();

  return createPortal(
    <div className="ann-root" role="dialog" aria-modal="true" aria-label="Разметка картинки">
      <div className="ann-panel">
        <div className="ann-toolbar">
          <div className="ann-tools" role="toolbar" aria-label="Инструменты разметки">
            {TOOLS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`ann-tool${tool === t.id ? ' is-active' : ''}`}
                title={t.title}
                aria-label={t.title}
                aria-pressed={tool === t.id}
                onClick={() => {
                  setTool(t.id);
                  setAnglePts([]);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="ann-colors" role="radiogroup" aria-label="Цвет">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`ann-color${color === c ? ' is-active' : ''}`}
                style={{ background: c, boxShadow: c === accent ? `0 0 0 2px #fff, 0 0 10px ${c}` : undefined }}
                aria-label={`Цвет ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
          <div className="ann-widths" role="radiogroup" aria-label="Толщина">
            {WIDTHS.map((w, i) => (
              <button
                key={w}
                type="button"
                className={`ann-width${widthIdx === i ? ' is-active' : ''}`}
                aria-label={`Толщина ${i + 1}`}
                aria-pressed={widthIdx === i}
                onClick={() => setWidthIdx(i)}
              >
                <span style={{ height: 2 + i * 2 }} />
              </button>
            ))}
          </div>
          <div className="ann-actions">
            <button type="button" className="ann-btn" onClick={undo} disabled={!hist.past.length} title="Отменить (Ctrl+Z)">↶</button>
            <button type="button" className="ann-btn" onClick={redo} disabled={!hist.future.length} title="Вернуть (Ctrl+Y)">↷</button>
            <button
              type="button"
              className="ann-btn"
              onClick={() => {
                commitStrokes([]);
                setAnglePts([]);
              }}
              disabled={!strokes.length}
              title="Очистить разметку"
            >
              ⌫
            </button>
            <button type="button" className="ann-btn ann-btn-zoom" onClick={() => { const r = viewportRef.current?.getBoundingClientRect(); if (r) zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.25); }} title="Приблизить">＋</button>
            <button type="button" className="ann-btn ann-btn-zoom" onClick={() => { const r = viewportRef.current?.getBoundingClientRect(); if (r) zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / 1.25); }} title="Отдалить">－</button>
            <button type="button" className="ann-btn ann-btn-zoom" onClick={() => { if (img && viewportRef.current) { const vp = viewportRef.current; const fit = Math.min((vp.clientWidth - 24) / img.naturalWidth, (vp.clientHeight - 24) / img.naturalHeight, 1.6); const w = img.naturalWidth * fit; const h = img.naturalHeight * fit; setStage({ w, h }); setView({ z: 1, tx: (vp.clientWidth - w) / 2, ty: (vp.clientHeight - h) / 2 }); } }} title="Сбросить вид">⤾</button>
            <button type="button" className="ann-btn ann-btn-save" onClick={exportPng} disabled={!strokes.length} title="Скачать PNG с разметкой">PNG ↓</button>
            <button type="button" className="ann-btn ann-btn-close" onClick={onClose} title="Закрыть (Esc)">✕</button>
          </div>
        </div>
        {tool === 'angle' && anglePts.length > 0 ? (
          <div className="ann-hint">Угол: поставлено точек {anglePts.length}/3 — кликните следующую точку дуги</div>
        ) : null}
        <div
          ref={viewportRef}
          className="ann-viewport"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onContextMenu={(e) => e.preventDefault()}
        >
          {loadError ? <div className="ann-error">Не удалось загрузить картинку</div> : null}
          {img && stage.w ? (
            <div
              className="ann-stage"
              style={{ width: stage.w, height: stage.h, transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.z})` }}
            >
              <img src={src} alt="Задание" draggable={false} />
              <canvas ref={canvasRef} />
              {anglePts.map((p, i) => (
                <span
                  key={i}
                  className="ann-angle-dot"
                  style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
                />
              ))}
            </div>
          ) : (
            <div className="ann-loading">Загрузка картинки…</div>
          )}
          {textInput ? (
            <input
              className="ann-text-input"
              style={{ left: textInput.x, top: textInput.y }}
              value={textValue}
              autoFocus
              placeholder="Текст…"
              onChange={(e) => setTextValue(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') commitText();
                if (e.key === 'Escape') {
                  setTextInput(null);
                  setTextValue('');
                }
              }}
              onBlur={commitText}
            />
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Host: ловит клики по картинкам в контенте заданий и монтирует аннотатор.
export function ImageAnnotatorHost() {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      const img = t?.closest?.('img');
      if (!img || img.closest('.ann-root')) return;
      if (!img.closest(CONTENT_SELECTOR)) return;
      const url = img.currentSrc || img.src;
      if (!url || url.startsWith('data:image/svg') && (img as HTMLImageElement).width < 300) return;
      e.preventDefault();
      e.stopPropagation();
      setSrc(url);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSrc(null);
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return src ? <ImageAnnotator src={src} onClose={() => setSrc(null)} /> : null;
}
