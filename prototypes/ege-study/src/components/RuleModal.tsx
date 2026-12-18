import { useEffect } from "react";
import { BookOpen, X } from "lucide-react";
import { GlassButton } from "@/components/liquid-glass";
import type { CatalogRule } from "@/lib/catalog";
import { MarkdownBlock } from "@/lib/markdown";

export function RuleModal({
  rule,
  onClose,
  onOpenTheory,
}: {
  rule: CatalogRule | null;
  onClose: () => void;
  onOpenTheory: (slug: string, n: number) => void;
}) {
  useEffect(() => {
    if (!rule) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rule, onClose]);

  if (!rule) return null;
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={rule.title}
      onClick={onClose}
    >
      <div
        className="panel w-full max-w-lg p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[#88b6ff]">ПРАВИЛО · ЗАДАНИЕ {rule.n}</p>
            <h3 className="mt-1 text-xl font-semibold text-white">{rule.title}</h3>
          </div>
          <GlassButton
            icon={<X />}
            className="w-10 shrink-0 !px-0"
            aria-label="Закрыть"
            onClick={onClose}
          />
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <MarkdownBlock text={rule.text} />
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <GlassButton
            material="tinted"
            icon={<BookOpen className="size-4" />}
            iconPosition="start"
            onClick={() => {
              onClose();
              onOpenTheory(rule.theory, rule.n);
            }}
          >
            Открыть теорию к заданию {rule.n}
          </GlassButton>
        </div>
      </div>
    </div>
  );
}

const MEMBER_LEGEND = [
  ["podl", "Подлежащее", "сплошная линия"],
  ["skaz", "Сказуемое", "двойная линия"],
  ["opred", "Определение", "волнистая линия"],
  ["dop", "Дополнение", "пунктир"],
  ["obst", "Обстоятельство", "точка-тире"],
] as const;

export function LegendModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Как размечать задание"
      onClick={onClose}
    >
      <div
        className="panel w-full max-w-xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[#88b6ff]">СПРАВКА ПО РАЗМЕТКЕ</p>
            <h3 className="mt-1 text-xl font-semibold text-white">Интерактивные карточки заданий</h3>
          </div>
          <GlassButton
            icon={<X />}
            className="w-10 shrink-0 !px-0"
            aria-label="Закрыть"
            onClick={onClose}
          />
        </div>
        <div className="mt-4 space-y-3 text-sm leading-relaxed text-white/85">
          <p>
            Нажимайте на пропуски <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono">..</code>,{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono">(1)</code> или{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono">(НЕ)</code>, чтобы выбрать букву,
            Н/НН, слитно/раздельно или запятую — буквы можно также печатать с клавиатуры.
          </p>
          <p>
            Нажмите на любое слово, чтобы отметить часть речи, спряжение, ударение, заметку или член
            предложения. Правая кнопка по слову открывает правило. Выделите мышью несколько слов или
            включите «Маркер», чтобы отметить оборот, вводное слово или части сложного предложения.
          </p>
          <div className="grid grid-cols-1 gap-2 rounded-xl border border-line bg-canvas p-3.5 sm:grid-cols-2">
            {MEMBER_LEGEND.map(([key, name, how]) => (
              <div key={key} className="flex items-center justify-between gap-2 text-sm">
                <span className={`rw m-${key}`}>
                  <span className="rw-text">{name.toLowerCase()}</span>
                </span>
                <span className="text-xs text-muted">{how}</span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-1 text-xs text-muted">
            <span><kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-white/80">Ctrl Z</kbd> Отменить</span>
            <span><kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-white/80">Ctrl Y</kbd> Повторить</span>
            <span><kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-white/80">Alt B</kbd> Маркер</span>
            <span><kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-white/80">Alt D</kbd> Черновик</span>
            <span><kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-white/80">Alt U</kbd> Ударение (№4)</span>
            <span><kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-white/80">Alt X</kbd> Очистить</span>
          </div>
        </div>
      </div>
    </div>
  );
}
