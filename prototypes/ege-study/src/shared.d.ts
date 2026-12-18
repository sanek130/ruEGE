declare module "@shared/dsl.js" {
  export const JOIN: Record<string, string>;
  export const PUNCT_CYCLE: string[];
  export type GapDef = {
    id: string;
    kind: "letter" | "nn" | "join";
    label?: string | null;
    options: string[];
    correct?: string | null;
    rule?: string | null;
    note?: string;
    free?: boolean;
    auto?: boolean;
  };
  export type SlotDef = {
    id: string;
    label?: string | null;
    correct?: string | null;
    rule?: string | null;
    note?: string;
    auto?: boolean;
  };
  export type WordSeg = { t: "x"; v: string } | { t: "g"; id: string };
  export type WordItem = { t: "w"; id: string; segs: WordSeg[] };
  export type LineItem =
    | WordItem
    | { t: "s"; id: string }
    | { t: "p"; v: string }
    | { t: "slot"; id: string }
    | { t: "num"; v: string };
  export type ParsedLine = {
    id: string;
    row: number | null;
    heading: boolean;
    empty?: boolean;
    items: LineItem[];
  };
  export type ParsedBody = {
    lines: ParsedLine[];
    gaps: Record<string, GapDef>;
    slots: Record<string, SlotDef>;
  };
  export function parseBody(
    body?: string,
    opts?: {
      n?: number;
      letters?: string[];
      join?: string[];
      answer?: string;
      auto?: string | null;
      prefix?: string;
      nnValue?: string;
    },
  ): ParsedBody;
  export function wordText(
    word: WordItem,
    gaps: Record<string, GapDef>,
    values?: Record<string, string>,
    opts?: { showCorrect?: boolean },
  ): string;
}

declare module "@shared/scoring.js" {
  export function scoreAnswer(
    task: {
      answer: string;
      answerType?: string;
      max?: number;
      n?: number;
      auto?: string | null;
    },
    given: string,
  ): {
    correct: boolean;
    score: number;
    max: number;
    partial?: boolean;
    empty?: boolean;
    manual?: boolean;
  };
}

declare module "@shared/essay.js" {
  export function essayMetrics(text?: string): { words: number; chars: number };
}

declare module "@shared/subjects/russian.js" {
  export type RussianTaskMeta = {
    n: number;
    title: string;
    short: string;
    max: number;
    answer: "digits" | "sequence" | "word" | "essay";
    auto?: "rows" | "nn" | "commas" | "links" | "sentences";
    text?: boolean;
    hintCaps?: boolean;
    letters?: string[];
    join?: string[];
    morph?: boolean;
    punct?: boolean;
    members?: boolean;
    rules?: string[];
  };
  export const russian: {
    slug: string;
    title: string;
    exam: string;
    year: number;
    maxPrimary: number;
    duration: number;
    scale: number[];
    thresholds: { attestat: number; vuz: number };
    tasks: RussianTaskMeta[];
    essayCriteria: Array<[string, string, number]>;
  };
}
