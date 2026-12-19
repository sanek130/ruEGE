import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, CircleCheck, Goal, Infinity, Minus, Pencil, Plus, X } from "lucide-react";
import { SUBJECTS, getRussianTaskMeta, type CatalogTask, type SubjectMeta } from "@/lib/catalog";
import { taskCount } from "@/lib/practice";

type GoalProps = {
  target: number;
  done: number;
  onEdit: () => void;
};

export function DailyGoal({ target, done, onEdit, custom }: GoalProps & { custom: boolean }) {
  const left = Math.max(target - done, 0);
  const Icon = left ? Goal : CircleCheck;
  return (
    <section className={`daily-goal ${!left ? "is-complete" : ""}`} aria-label="Цель на сегодня">
      <div className="goal-summary">
        <span className="goal-icon"><Icon /></span>
        <div>
          <h2>{left ? "Цель на сегодня" : "Цель выполнена"}</h2>
          <p>{left ? `Осталось ${taskCount(left)}` : `Сегодня решено ${taskCount(done)}`}</p>
        </div>
      </div>
      <div className="goal-meter">
        <div className="goal-track" role="progressbar" aria-label="Решено сегодня" aria-valuenow={Math.min(done, target)} aria-valuemax={target}>
          <div style={{ width: `${Math.min(done / target, 1) * 100}%` }} />
        </div>
        <span><strong>{done}</strong> / {target}</span>
      </div>
      <button className="goal-set" onClick={onEdit}>
        {custom ? <Pencil /> : <Plus />}
        {custom ? "Изменить цель" : "Поставить цель"}
      </button>
    </section>
  );
}

export function GoalButton({ target, done, onEdit }: GoalProps) {
  const left = Math.max(target - done, 0);
  return (
    <button
      type="button"
      className={`goal-mini ${!left ? "is-complete" : ""}`}
      onClick={onEdit}
      aria-label={`Цель на сегодня: ${done} из ${target}. Осталось ${taskCount(left)}. Изменить цель`}
      title="Изменить дневную цель"
    >
      {left ? <Goal /> : <CircleCheck />}
      <span aria-live="polite">
        {left ? <><span className="goal-mini-count">{done} / {target} · </span>Ещё {left}</> : "Цель выполнена"}
      </span>
    </button>
  );
}

function StudyDialog({ title, children, onClose }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="help study-dialog"
      aria-labelledby="study-title"
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}
    >
      <div className="study-dialog-body">
        <div className="flex items-center justify-between gap-2">
          <h2 id="study-title">{title}</h2>
          <button type="button" className="task-icon-btn" aria-label="Закрыть" onClick={() => dialog.current?.close()}>
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function GoalDialog({ target, done, onSave, onClose }: {
  target: number;
  done: number;
  onSave: (value: number) => void;
  onClose: () => void;
}) {
  const [input, setInput] = useState(String(target));
  const value = Number(input);
  const valid = Number.isInteger(value) && value >= 1 && value <= 100;
  return (
    <StudyDialog title="Ежедневная цель" onClose={onClose}>
      <form
        className="study-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSave(value);
        }}
      >
        <label htmlFor="daily-amount">Сколько заданий решать в день?</label>
        <div className="goal-stepper">
          <button type="button" aria-label="Уменьшить" disabled={value <= 1} onClick={() => setInput(String(Math.min(100, value - 1)))}>
            <Minus />
          </button>
          <input
            id="daily-amount"
            value={input}
            inputMode="numeric"
            maxLength={3}
            aria-invalid={!valid}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setInput(e.target.value.replace(/\D/g, ""))}
          />
          <button type="button" aria-label="Увеличить" disabled={value >= 100} onClick={() => setInput(String(value + 1))}>
            <Plus />
          </button>
        </div>
        <div className="study-options" aria-label="Быстрый выбор">
          {[5, 10, 15, 20, 30].map((n) => (
            <button type="button" key={n} onClick={() => setInput(String(n))} aria-pressed={n === value}>{n}</button>
          ))}
        </div>
        <div className="study-feedback" aria-live="polite">
          {!valid ? "Введите число от 1 до 100" : done >= value ? "На сегодня цель выполнена" : `Осталось ${taskCount(value - done)}`}
        </div>
        <p>Засчитываются верно решённые задания по всем предметам. Каждое — один раз в день. В полночь счётчик обнуляется.</p>
        <button className="study-submit" disabled={!valid} type="submit"><Check /> Сохранить цель</button>
      </form>
    </StudyDialog>
  );
}

export function EndlessDialog({ initialSubject, tasks, onStart, onClose }: {
  initialSubject: SubjectMeta;
  tasks: CatalogTask[];
  onStart: (subject: SubjectMeta, pool: CatalogTask[], number: number | null, focus: boolean) => void;
  onClose: () => void;
}) {
  const [subject, setSubject] = useState(initialSubject);
  const [number, setNumber] = useState<number | null>(null);
  const [focus, setFocus] = useState(true);
  const available = tasks.filter((t) => t.subject === subject.id && t.answerType !== "essay" && t.answer);
  const numbers = [...new Set(available.map((t) => t.n))].sort((a, b) => a - b);
  const pool = number === null ? available : available.filter((t) => t.n === number);
  return (
    <StudyDialog title="Решать без конца" onClose={onClose}>
      <div className="study-form">
        <div className="study-options" aria-label="Предмет">
          {SUBJECTS.map((item) => (
            <button
              type="button"
              key={item.id}
              aria-pressed={subject.id === item.id}
              onClick={() => { setSubject(item); setNumber(null); }}
            >
              {item.sidebar}
            </button>
          ))}
        </div>
        {subject.id === "russian" && (
          <div className="study-options endless-numbers" aria-label="Номер задания">
            <button type="button" aria-pressed={number === null} onClick={() => setNumber(null)}>Все</button>
            {numbers.map((n) => (
              <button
                type="button"
                key={n}
                title={getRussianTaskMeta(n)?.title}
                aria-pressed={n === number}
                onClick={() => setNumber(n)}
              >
                {n}
              </button>
            ))}
          </div>
        )}
        <div className="study-feedback">
          <Infinity />
          {number ? `№${number} · ${getRussianTaskMeta(number)?.title}` : "Все номера вперемешку"}
        </div>
        <p>{pool.length ? `${taskCount(pool.length)} с автопроверкой. Сначала те, которые вы ещё не решили сегодня, затем — повторение.` : "Нет доступных заданий с автопроверкой."}</p>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={focus} onChange={(e) => setFocus(e.target.checked)} className="size-5 accent-[#2f74e6]" />
          На весь экран
        </label>
        <button type="button" className="study-submit" disabled={!pool.length} onClick={() => onStart(subject, pool, number, focus)}>
          Начать тренировку <ArrowRight />
        </button>
      </div>
    </StudyDialog>
  );
}
