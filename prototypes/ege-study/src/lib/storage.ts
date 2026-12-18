import type { SubjectId } from "./catalog";

export type AttemptRecord = {
  taskId: string;
  subject: SubjectId;
  n: number;
  correct: boolean;
  partial?: boolean;
  score: number;
  max: number;
  answer: string;
  time: number;
};

export type WordAnnotation = {
  pos?: string | null;
  morph?: Record<string, string> | null;
  member?: string | null;
  mark?: "ok" | "bad" | null;
  underline?: boolean;
  stress?: number | null;
  note?: string;
};

export type TextGroup = {
  a: string;
  b: string;
  k: string;
};

export type TaskMarkupState = {
  gaps: Record<string, string>;
  words: Record<string, WordAnnotation>;
  spaces: Record<string, string>;
  slots: Record<string, string>;
  rows: number[];
  nums: string[];
  links: Record<number, string>;
  groups: TextGroup[];
  strokes: string[][];
  essayRefs: string[];
  essayChecklist: Record<string, boolean>;
  answer: string;
  answerManual: boolean;
  essay: string;
};

export function createEmptyTaskState(): TaskMarkupState {
  return {
    gaps: {},
    words: {},
    spaces: {},
    slots: {},
    rows: [],
    nums: [],
    links: {},
    groups: [],
    strokes: [],
    essayRefs: [],
    essayChecklist: {},
    answer: "",
    answerManual: false,
    essay: "",
  };
}

const PREFIX = "ruege-make:v1:";

export function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStored<T>(key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function readTaskState(taskId: string): TaskMarkupState {
  const saved = readStored<Partial<TaskMarkupState> | null>(`state:${taskId}`, null);
  return { ...createEmptyTaskState(), ...(saved || {}) };
}

export function writeTaskState(taskId: string, state: TaskMarkupState): void {
  writeStored(`state:${taskId}`, state);
}
