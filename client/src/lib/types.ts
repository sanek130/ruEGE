export type Role = 'student' | 'teacher' | 'admin';

export interface User {
  _id: string;
  email: string;
  name?: string;
  role: Role;
}

export interface TaskTypeMeta {
  key: string;
  title: string;
}

export interface TaskMeta {
  n: number;
  title: string;
  short?: string;
  max: number;
  answer: string;
  text?: boolean;
  auto?: string;
  types: Array<[string, string]>;
  rules?: string[];
}

export interface SubjectMeta {
  slug: string;
  title: string;
  exam?: string;
  year?: number;
  maxPrimary?: number;
  duration?: number;
  scale: number[];
  thresholds?: Record<string, number>;
  tasks: TaskMeta[];
  status?: string;
  taskCount?: number;
  tools?: string[];
  examPolicy?: Record<string, unknown>;
  validators?: Record<string, string>;
  rubrics?: Record<string, unknown>;
}

export interface UpcomingSubject {
  slug: string;
  title: string;
  detail?: string;
  icon: string;
}

export interface RuleMeta {
  key: string;
  n?: number;
  title: string;
  theory?: string;
  anchor?: string;
}

export interface SiteSettings {
  donate?: Array<{ title: string; url: string; note?: string }>;
  telegram?: string;
  email?: string;
  about?: string;
}

export interface Meta {
  subjects: SubjectMeta[];
  planned?: SubjectMeta[];
  upcoming: UpcomingSubject[];
  rules: Record<string, RuleMeta[]>;
  site: SiteSettings;
}

export interface ApiErrorShape {
  error?: string;
}

export interface AttemptItem {
  _id?: string;
  n?: number;
  task?: { _id?: string; n?: number } | string;
  correct?: boolean | null;
  pending?: boolean;
}

export interface Attempt {
  _id: string;
  status?: string;
  items?: AttemptItem[];
  [key: string]: unknown;
}

export interface TaskCountRow {
  n?: number;
  type?: string;
  difficulty?: number;
  count: number;
}

export interface TaskCountsResponse {
  rows: TaskCountRow[];
}

export interface StatByNumber {
  n: number;
  solved: number;
  correct: number;
  percent: number;
}

export interface StatsMe {
  byN?: StatByNumber[];
  days?: Record<string, number>;
  totals?: { attempts?: number; finished?: number; percent?: number; streak?: number };
  user?: { streak?: number | { current?: number; best?: number; lastDay?: string }; targetScore?: number | null };
  [key: string]: unknown;
}

export interface EngineTool {
  id: string;
  label: string;
  icon?: string;
  kind?: string;
  examAllowed?: boolean;
  languages?: string[];
}

export interface EngineSolution {
  method: string;
  title?: string;
  body?: string;
  code?: string;
  answer?: string;
}

export interface EngineExamPolicy {
  timeLimit?: number;
  allowHints?: boolean;
  allowRules?: boolean;
  allowCalculator?: boolean;
  allowTextEditor?: boolean;
  answerForm?: string;
  tools?: string[] | null;
  slug?: string;
}

export interface EngineTask {
  _id: string;
  subject: string;
  n: number;
  type?: string;
  difficulty?: number;
  instruction?: string;
  body?: string;
  passage?: { _id?: string; title?: string; body?: string; source?: string } | null;
  answerType?: string;
  answerStatus?: string;
  max?: number;
  tools?: EngineTool[];
  examPolicy?: EngineExamPolicy;
  solutionMethods?: Array<{ method: string; title?: string }>;
  solutions?: EngineSolution[];
  answer?: string;
  explanation?: string;
  hints?: string[];
  rules?: string[];
  revealed?: boolean;
  missing?: boolean;
  stats?: { attempts?: number; correct?: number };
}

export interface AttemptTaskItem {
  task?: EngineTask | { _id?: string; n?: number; missing?: boolean };
  n?: number;
  answer?: string;
  state?: Record<string, unknown>;
  solutionMethod?: string;
  checked?: boolean;
  pending?: boolean;
  correct?: boolean | null;
  secondsSpent?: number;
  score?: number;
  max?: number;
  hints?: number[];
  rules?: string[];
  essay?: Record<string, number>;
}

export interface AttemptDetail {
  _id: string;
  kind?: string;
  mode?: string;
  title?: string;
  status?: string;
  subject?: string;
  settings?: { timeLimit?: number; allowHints?: boolean; allowRules?: boolean; showAnswers?: boolean };
  items: AttemptTaskItem[];
  primary?: number;
  secondary?: number;
  maxPrimary?: number;
  startedAt?: string;
  finishedAt?: string;
}
