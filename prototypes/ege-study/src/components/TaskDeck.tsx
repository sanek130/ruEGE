import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight, Infinity, Layers, Maximize2, Minimize2 } from "lucide-react";

type Direction = -1 | 0 | 1;

// Elements whose own gestures must win over the card swipe.
const NO_SWIPE =
  "input, textarea, select, svg, pre, table, [contenteditable='true'], [data-no-swipe], .task-popover, .is-brush";

function isEditable(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable) return true;
  // Tabs and radio groups use arrow keys for their own navigation.
  return Boolean(el.closest?.("[role='radio'], [role='radiogroup'], [role='tab'], [role='tablist'], [role='slider']"));
}

function overlayOpen() {
  return Boolean(document.querySelector("[data-task-popover], [role='dialog'], dialog[open]"));
}

// Request native fullscreen directly in the initiating click/key gesture, even
// when the action opens a new practice session and the deck isn't mounted yet.
export function useStudyFocus(inPractice: boolean) {
  const [fullscreen, setFullscreen] = useState(false);
  const ownsFullscreen = useRef(false);
  const exit = useCallback(() => {
    setFullscreen(false);
    if (ownsFullscreen.current && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    ownsFullscreen.current = false;
  }, []);

  const enter = useCallback(async () => {
    setFullscreen(true);
    if (document.fullscreenElement || !document.fullscreenEnabled) return;
    ownsFullscreen.current = true;
    try {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      if (!ownsFullscreen.current && document.fullscreenElement) await document.exitFullscreen();
    } catch {
      // The CSS focus layout still fills the viewport in restricted embeds.
      ownsFullscreen.current = false;
    }
  }, []);

  useEffect(() => {
    if (!inPractice) exit();
  }, [inPractice, exit]);

  useEffect(() => {
    const onChange = () => {
      if (ownsFullscreen.current && !document.fullscreenElement) exit();
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [exit]);

  return { fullscreen, enter, exit };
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
  focus,
  goal,
  endless,
  aside,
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
  focus: ReturnType<typeof useStudyFocus>;
  goal: ReactNode;
  endless: boolean;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const { fullscreen, enter, exit } = focus;
  const [leaving, setLeaving] = useState<Direction>(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const swipeTimer = useRef<number | undefined>(undefined);
  const drag = useRef<{ x: number; y: number; dx: number; lock: "x" | "y" | null } | null>(null);
  const canPrev = position > 0;
  const canNext = endless || position < total - 1;

  useLayoutEffect(() => {
    setLeaving(0);
    const stage = stageRef.current;
    const workspace = stage?.closest(".workspace");
    if (fullscreen) surfaceRef.current?.scrollTo(0, 0);
    else if (stage && workspace && stage.getBoundingClientRect().top < workspace.getBoundingClientRect().top) {
      stage.scrollIntoView({ block: "start" });
    }
    return () => window.clearTimeout(swipeTimer.current);
  }, [cardKey, fullscreen]);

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
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || overlayOpen()) return;
      if (e.key === "F11") {
        e.preventDefault();
        if (!e.repeat) fullscreen ? exit() : void enter();
      } else if (e.key === "Escape" && fullscreen) {
        exit();
      } else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !isEditable(e.target)) {
        e.preventDefault();
        flip(e.key === "ArrowRight" ? 1 : -1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flip, fullscreen, enter, exit]);

  // Swipe gestures write transforms directly so the heavy card does not re-render per frame.
  const setOffset = (dx: number, animate: boolean) => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transition = animate ? "" : "none";
    el.style.transform = dx ? `translate3d(${dx}px,0,0) rotate(${dx / 60}deg)` : "";
    el.style.opacity = dx ? String(Math.max(0.55, 1 - Math.abs(dx) / 700)) : "";
  };

  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    if ((e.target as HTMLElement).closest(NO_SWIPE) || window.getSelection()?.toString()) return;
    const t = e.touches[0];
    drag.current = { x: t.clientX, y: t.clientY, dx: 0, lock: null };
  };

  const onTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const t = e.touches[0];
    const mx = t.clientX - d.x;
    const my = t.clientY - d.y;
    if (!d.lock) {
      if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
      d.lock = Math.abs(mx) > Math.abs(my) * 1.3 ? "x" : "y";
    }
    if (d.lock !== "x") return;
    const blocked = (mx > 0 && !canPrev) || (mx < 0 && !canNext);
    d.dx = blocked ? mx * 0.22 : mx;
    setOffset(d.dx, false);
  };

  const onTouchEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.lock !== "x") return;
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
  const enterClass = direction === 1 ? "enter-next" : direction === -1 ? "enter-prev" : "enter-fade";
  const leaveClass = leaving === 1 ? "leave-next" : leaving === -1 ? "leave-prev" : "";

  return (
    <div ref={stageRef} className={`deck-stage ${fullscreen ? "is-fullscreen" : ""}`}>
      <div className="deck-inner">
        <div className="deck-head">
          {fullscreen ? (
            <div className="focus-counter">
              {endless ? <Infinity /> : <Layers />}
              <span>{endless ? "Без конца" : "Карточка"}</span>
              <strong>{position + 1}</strong>{!endless && ` / ${total}`}
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <p className="deck-title">{title}</p>
              <p className="deck-sub">
                Карточка <strong>{position + 1}</strong>{!endless && ` из ${total}`}
                {subtitle ? <span className="deck-sub-extra"> · {subtitle}</span> : null}
                <span className="deck-kbd"> · ← → листать</span>
              </p>
            </div>
          )}
          {goal}
          <div className="deck-controls">
            <button type="button" className="deck-btn" aria-label="Предыдущая карточка" disabled={!canPrev} onClick={() => flip(-1)}>
              <ChevronLeft className="size-4" />
            </button>
            <button type="button" className="deck-btn" aria-label="Следующая карточка" disabled={!canNext} onClick={() => flip(1)}>
              <ChevronRight className="size-4" />
            </button>
            <button
              type="button"
              className="deck-btn is-accent"
              aria-pressed={fullscreen}
              aria-label={fullscreen ? "Выйти из полноэкранного режима" : "Открыть карточку на весь экран"}
              aria-keyshortcuts="F11"
              title={fullscreen ? "Выйти из фокуса (Esc)" : "На весь экран (F11)"}
              onClick={fullscreen ? exit : enter}
            >
              {fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              <span className="deck-btn-label">{fullscreen ? "Выйти" : "На весь экран"}</span>
              <kbd className="deck-kbd">{fullscreen ? "Esc" : "F11"}</kbd>
            </button>
          </div>
          {!endless && !fullscreen && <div className="deck-progress" aria-hidden="true">
            <span style={{ width: `${progress}%` }} />
          </div>}
        </div>

        {!fullscreen && aside}

        <div ref={surfaceRef} className="deck-surface" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={() => { drag.current = null; setOffset(0, true); }}>
          <div key={cardKey} ref={cardRef} className={`deck-card ${enterClass} ${leaveClass}`}>
            {children}
          </div>
        </div>

        <nav className="deck-dock" aria-label="Листать карточки">
          <button type="button" className="deck-dock-btn" disabled={!canPrev} onClick={() => flip(-1)}>
            <ChevronLeft className="size-5" /> Назад
          </button>
          <span className="deck-dock-count">
            {position + 1} / {endless ? "∞" : total}
          </span>
          <button type="button" className="deck-dock-btn" disabled={!canNext} onClick={() => flip(1)}>
            Далее <ChevronRight className="size-5" />
          </button>
        </nav>
      </div>

      {fullscreen && (
        <>
          <button type="button" className="deck-edge is-left" aria-label="Предыдущая карточка" disabled={!canPrev} onClick={() => flip(-1)}>
            <ChevronLeft className="size-6" />
          </button>
          <button type="button" className="deck-edge is-right" aria-label="Следующая карточка" disabled={!canNext} onClick={() => flip(1)}>
            <ChevronRight className="size-6" />
          </button>
        </>
      )}
    </div>
  );
}
