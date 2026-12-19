import type { CatalogTask } from "./catalog";
import type { AttemptRecord, TaskMarkupState } from "./storage";

export function dayStart(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function nextDay(start: number) {
  const date = new Date(start);
  return date.setDate(date.getDate() + 1);
}

export function solvedOnDay(attempts: AttemptRecord[], start: number) {
  const end = nextDay(start);
  const ids = new Set<string>();
  for (const attempt of attempts) {
    if (attempt.correct && attempt.time >= start && attempt.time < end) ids.add(attempt.taskId);
  }
  return ids;
}

export function taskCount(n: number) {
  if (n % 100 >= 11 && n % 100 <= 14) return `${n} заданий`;
  if (n % 10 === 1) return `${n} задание`;
  if (n % 10 >= 2 && n % 10 <= 4) return `${n} задания`;
  return `${n} заданий`;
}

export type EndlessRun = {
  started: number;
  order: string[];
  index: number;
  number: number | null;
  drafts: Map<number, TaskMarkupState>;
};

export function startRun(pool: CatalogTask[], number: number | null, done: Set<string>): EndlessRun {
  const ids = pool.map((task) => task.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  // Shuffle once, then loop in the same order so Back always returns to the same card.
  const order = ids.filter((id) => !done.has(id)).concat(ids.filter((id) => done.has(id)));
  return { started: Date.now(), order, index: 0, number, drafts: new Map() };
}
