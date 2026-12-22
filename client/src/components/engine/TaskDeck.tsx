import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

type Direction = -1 | 0 | 1;

// Elements whose own gestures must win over the card swipe.
const NO_SWIPE = "input, textarea, select, svg, pre, table, [contenteditable='true'], [data-no-swipe], .task-popover";

function isEditable(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable) return true;
  return Boolean(el.closest?.("[role='radio'], [role='radiogroup'], [role='tab'], [role='tablist'], [role='slider']"));
}

export function TaskDeck({
  cardKey,
  title,
  subtitle,
  position,
  total,
  direction,
  onPrev,
  onNext,
  children,
}: {
  cardKey: string;
  title: string;
  subtitle?: string;
  position: number;
  total: number;
  direction: Direction;
  onPrev: () => void;
  onNext: () => void;
  children: ReactNode;
}) {
  const [leaving, setLeaving] = useState<Direction>(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const swipeTimer = useRef<number | undefined>(undefined);
  const drag = useRef<{ x: number; y: number; dx: number; lock: 'x' | 'y' | null } | null>(null);
  const canPrev = position > 0;
  const canNext = position < total - 1;

  useEffect(() => {
    setLeaving(0);
    return () => window.clearTimeout(swipeTimer.current);
  }, [cardKey]);

  const flip = useCallback(
    (dir: Direction) => {
      if (dir === 1 && !canNext) return;
      if (dir === -1 && !canPrev) return;
      if (dir === 1) onNext();
      else onPrev();
    },
    [canNext, canPrev, onNext, onPrev],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (document.querySelector('[role="dialog"], dialog[open]')) return;
      if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !isEditable(e.target)) {
        e.preventDefault();
        flip(e.key === 'ArrowRight' ? 1 : -1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flip]);

  // Swipe gestures write transforms directly so the heavy card does not re-render per frame.
  const setOffset = (dx: number, animate: boolean) => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transition = animate ? '' : 'none';
    el.style.transform = dx ? `translate3d(${dx}px,0,0)` : '';
    el.style.opacity = dx ? String(Math.max(0.55, 1 - Math.abs(dx) / 700)) : '';
  };

  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    if ((e.target as HTMLElement).closest(NO_SWIPE) || window.getSelection()?.toString()) return;
    const t = e.touches[0];
    drag.current = { x: t.clientX, y: t.clientY, dx: 0, lock: null };
  };

  const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const t = e.touches[0];
    const mx = t.clientX - d.x;
    const my = t.clientY - d.y;
    if (!d.lock) {
      if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
      d.lock = Math.abs(mx) > Math.abs(my) * 1.3 ? 'x' : 'y';
    }
    if (d.lock !== 'x') return;
    const blocked = (mx > 0 && !canPrev) || (mx < 0 && !canNext);
    d.dx = blocked ? mx * 0.22 : mx;
    setOffset(d.dx, false);
  };

  const onTouchEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.lock !== 'x') return;
    const width = cardRef.current?.offsetWidth || window.innerWidth;
    const threshold = Math.min(110, width * 0.22);
    const dir: Direction = d.dx <= -threshold && canNext ? 1 : d.dx >= threshold && canPrev ? -1 : 0;
    if (!dir) {
      setOffset(0, true);
      return;
    }
    navigator.vibrate?.(8);
    setOffset(0, true);
    setLeaving(dir);
    swipeTimer.current = window.setTimeout(() => flip(dir), 170);
  };

  const progress = total ? ((position + 1) / total) * 100 : 0;
  const enterClass = direction === 1 ? 'enter-next' : direction === -1 ? 'enter-prev' : 'enter-fade';
  const leaveClass = leaving === 1 ? 'leave-next' : leaving === -1 ? 'leave-prev' : '';

  return (
    <div ref={stageRef} className="deck-stage">
      <div className="deck-inner">
        <div className="deck-head">
          <div className="deck-head-text">
            <p className="deck-title">{title}</p>
            <p className="deck-sub">
              Карточка <strong>{position + 1}</strong>{' '}из {total}
              {subtitle ? <span className="deck-sub-extra"> · {subtitle}</span> : null}
              <span className="deck-kbd"> · ← → листать</span>
            </p>
          </div>
          <div className="deck-controls">
            <button type="button" className="btn btn-ghost deck-btn" aria-label="Предыдущая карточка" disabled={!canPrev} onClick={() => flip(-1)}>←</button>
            <button type="button" className="btn btn-ghost deck-btn" aria-label="Следующая карточка" disabled={!canNext} onClick={() => flip(1)}>→</button>
          </div>
          <div className="deck-progress" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
        </div>

        <div
          className="deck-surface"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onTouchCancel={() => { drag.current = null; setOffset(0, true); }}
        >
          <div key={cardKey} ref={cardRef} className={`deck-card ${enterClass} ${leaveClass}`}>
            {children}
          </div>
        </div>

        <nav className="deck-dock" aria-label="Листать карточки">
          <button type="button" className="btn btn-ghost deck-dock-btn" disabled={!canPrev} onClick={() => flip(-1)}>← Назад</button>
          <span className="deck-dock-count">{position + 1} / {total}</span>
          <button type="button" className="btn btn-ghost deck-dock-btn" disabled={!canNext} onClick={() => flip(1)}>Далее →</button>
        </nav>
      </div>
    </div>
  );
}