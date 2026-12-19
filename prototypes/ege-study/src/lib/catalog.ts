import { russian, type RussianTaskMeta } from "@shared/subjects/russian.js";

export type SubjectId = "math" | "russian" | "cs";

export type EngineSolution = {
  method: string;
  title?: string;
  body?: string;
  code?: string;
  answer?: string;
};

export type TaskMatching = {
  leftTitle?: string;
  rightTitle?: string;
  left: string[];
  right: string[];
};

export type CatalogPassage = {
  id: string;
  title: string;
  body: string;
  source?: string;
};

export type CatalogTask = {
  id: string;
  subject: SubjectId;
  n: number;
  sourceId?: string;
  topic: string;
  difficulty?: number;
  instruction: string;
  body: string;
  passage?: string;
  matching?: TaskMatching;
  answer: string;
  answerType: "digits" | "sequence" | "word" | "essay";
  max?: number;
  hints?: string[];
  explanation?: string;
  rules?: string[];
  tools?: string[];
  solutions?: EngineSolution[];
};

export type CatalogVariant = {
  id: string;
  subject: SubjectId;
  title: string;
  description?: string;
  kind?: string;
  tasks: string[];
  timeLimit: number;
};

export type CatalogRule = {
  key: string;
  n: number;
  title: string;
  text: string;
  theory: string;
  anchor: string;
};

export type CatalogTheory = {
  slug: string;
  n: number[];
  subject: string;
  title: string;
  summary?: string;
  body: string;
};

export type SubjectMeta = {
  id: SubjectId;
  name: string;
  sidebar: string;
  shortTitle: string;
  icon: "math" | "letters" | "code";
  symbolIndex: number;
  description: string;
};

export const SUBJECTS: readonly SubjectMeta[] = [
  {
    id: "math",
    name: "Профильная математика",
    sidebar: "Профмат",
    shortTitle: "Математика",
    icon: "math",
    symbolIndex: 0,
    description: "Профильный уровень",
  },
  {
    id: "russian",
    name: "Русский язык",
    sidebar: "Русский язык",
    shortTitle: "Русский язык",
    icon: "letters",
    symbolIndex: 1,
    description: "27 заданий ЕГЭ · интерактивная разметка",
  },
  {
    id: "cs",
    name: "Информатика",
    sidebar: "Информатика",
    shortTitle: "Информатика",
    icon: "code",
    symbolIndex: 2,
    description: "Графы, таблицы, логика и Python",
  },
] as const;

export const FALLBACK_TASKS: CatalogTask[] = [
  {
    id: "math-1",
    subject: "math",
    n: 1,
    sourceId: "MATH-01",
    topic: "Вычисления",
    difficulty: 1,
    instruction: "Найдите значение числового выражения.",
    body: "2³ · 5 − 14",
    answer: "26",
    answerType: "word",
    max: 1,
    explanation: "Сначала возведём в степень: 2³ = 8. Затем выполним умножение и вычитание: 8 · 5 − 14 = 40 − 14 = 26.",
    tools: ["calculator", "miniTable"],
    solutions: [
      {
        method: "analytic",
        title: "Разбор по шагам",
        body: "1. 2³ = 8.\n2. 8 · 5 = 40.\n3. 40 − 14 = 26.",
        answer: "26",
      },
    ],
  },
  {
    id: "math-2",
    subject: "math",
    n: 2,
    sourceId: "MATH-02",
    topic: "Уравнения",
    difficulty: 1,
    instruction: "Решите линейное уравнение и запишите корень.",
    body: "5x − 7 = 18",
    answer: "5",
    answerType: "word",
    max: 1,
    explanation: "Перенесём −7 в правую часть: 5x = 25, откуда x = 25 / 5 = 5.",
    tools: ["calculator"],
    solutions: [
      {
        method: "analytic",
        title: "Аналитический",
        body: "5x = 18 + 7 = 25 ⇒ x = 5.",
        answer: "5",
      },
    ],
  },
  {
    id: "math-3",
    subject: "math",
    n: 3,
    sourceId: "MATH-03",
    topic: "Геометрия",
    difficulty: 1,
    instruction: "Катеты прямоугольного треугольника равны 6 и 8. Найдите гипотенузу.",
    body: "a = 6, b = 8. Найти c = √(a² + b²).",
    answer: "10",
    answerType: "word",
    max: 1,
    explanation: "По теореме Пифагора: c = √(6² + 8²) = √(36 + 64) = √100 = 10.",
    tools: ["calculator", "miniTable"],
    solutions: [
      {
        method: "analytic",
        title: "Теорема Пифагора",
        body: "c² = 36 + 64 = 100 ⇒ c = 10 (египетский треугольник 3–4–5, умноженный на 2).",
        answer: "10",
      },
    ],
  },
  {
    id: "cs-1",
    subject: "cs",
    n: 1,
    sourceId: "CS-01",
    topic: "Системы счисления",
    difficulty: 1,
    instruction: "Переведите двоичное число 10110₂ в десятичную систему счисления.",
    body: "10110₂ = ?₁₀",
    answer: "22",
    answerType: "digits",
    max: 1,
    explanation: "Разложим по степеням двойки: 1·16 + 0·8 + 1·4 + 1·2 + 0·1 = 22.",
    tools: ["codeEditor", "miniTable", "calculator"],
    solutions: [
      {
        method: "analytic",
        title: "Степени двойки",
        body: "1·2⁴ + 0·2³ + 1·2² + 1·2¹ + 0·2⁰ = 16 + 4 + 2 = 22.",
        answer: "22",
      },
      {
        method: "code",
        title: "Python",
        code: 'print(int("10110", 2))',
        answer: "22",
      },
    ],
  },
  {
    id: "cs-2",
    subject: "cs",
    n: 2,
    sourceId: "CS-02",
    topic: "Программирование на Python",
    difficulty: 1,
    instruction: "Определите, какое число выведет программа на языке Python.",
    body: "print(sum(range(1, 5)))",
    answer: "10",
    answerType: "digits",
    max: 1,
    explanation: "Функция range(1, 5) генерирует числа 1, 2, 3, 4 (верхняя граница не включается). Их сумма равна 10.",
    tools: ["codeEditor"],
    solutions: [
      {
        method: "analytic",
        title: "Разбор",
        body: "1 + 2 + 3 + 4 = 10.",
        answer: "10",
      },
      {
        method: "code",
        title: "Python",
        code: "print(sum(range(1, 5)))",
        answer: "10",
      },
    ],
  },
  {
    id: "cs-3",
    subject: "cs",
    n: 3,
    sourceId: "CS-03",
    topic: "Алгебра логики",
    difficulty: 1,
    instruction: "Вычислите значение логического выражения A ∧ ¬B при A = 1 и B = 0. Запишите 0 или 1.",
    body: "A = 1, B = 0\nF = A ∧ ¬B",
    answer: "1",
    answerType: "digits",
    max: 1,
    explanation: "Отрицание ¬B при B = 0 даёт 1. Конъюнкция 1 ∧ 1 равна 1.",
    tools: ["miniTable", "codeEditor"],
    solutions: [
      {
        method: "analytic",
        title: "Таблица истинности",
        body: "¬0 = 1, затем 1 ∧ 1 = 1.",
        answer: "1",
      },
      {
        method: "code",
        title: "Python",
        code: "A, B = 1, 0\nprint(int(A and not B))",
        answer: "1",
      },
    ],
  },
];

export type LoadedCatalog = {
  tasks: CatalogTask[];
  passages: Record<string, CatalogPassage>;
  variants: CatalogVariant[];
  rules: Record<string, CatalogRule>;
  rulesList: CatalogRule[];
};

export function getRussianTaskMeta(n: number): RussianTaskMeta | null {
  return russian.tasks.find((item) => item.n === Number(n)) ?? null;
}

export function toRussianSecondary(primary: number): number {
  const idx = Math.max(0, Math.min(russian.scale.length - 1, Math.round(primary)));
  return russian.scale[idx];
}

export async function loadCatalog(): Promise<LoadedCatalog> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/catalog.json`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const raw = (await response.json()) as {
    tasks: CatalogTask[];
    passages: Record<string, CatalogPassage>;
    variants: CatalogVariant[];
    engineTasks: CatalogTask[];
    rules: CatalogRule[];
  };

  const extraEngine = raw.engineTasks.filter(
    (t) => t.subject === "math" || t.subject === "cs",
  );

  // Informatics tasks always carry their own Python workspace.
  const withCode = (t: CatalogTask): CatalogTask =>
    t.subject === "cs" && !t.tools?.includes("codeEditor")
      ? { ...t, tools: [...(t.tools || []), "codeEditor"] }
      : t;

  const combinedTasks: CatalogTask[] = [
    ...raw.tasks,
    ...extraEngine,
    ...FALLBACK_TASKS,
  ].map(withCode);

  const mathIds = combinedTasks.filter((t) => t.subject === "math").map((t) => t.id);
  const csIds = combinedTasks.filter((t) => t.subject === "cs").map((t) => t.id);

  const extraVariants: CatalogVariant[] = [
    {
      id: "v-math-starter",
      subject: "math",
      title: "Тренировочный набор · Профильная математика",
      description: "Вычисления, уравнения, геометрия и касание графиков",
      kind: "training",
      tasks: mathIds,
      timeLimit: 25,
    },
    {
      id: "v-cs-starter",
      subject: "cs",
      title: "Тренировочный набор · Информатика",
      description: "Графы и пути, системы счисления, Python и логика",
      kind: "training",
      tasks: csIds,
      timeLimit: 25,
    },
  ];

  const rulesMap: Record<string, CatalogRule> = {};
  for (const r of raw.rules) rulesMap[r.key] = r;

  return {
    tasks: combinedTasks,
    passages: raw.passages,
    variants: [...raw.variants, ...extraVariants],
    rules: rulesMap,
    rulesList: raw.rules,
  };
}

let theoryCache: CatalogTheory[] | null = null;
export async function loadTheory(): Promise<CatalogTheory[]> {
  if (theoryCache) return theoryCache;
  const response = await fetch(`${import.meta.env.BASE_URL}data/theory.json`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  theoryCache = (await response.json()) as CatalogTheory[];
  return theoryCache;
}
