import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  ChartNoAxesColumn,
  Check,
  ChevronRight,
  ChevronsUpDown,
  Clock,
  Code2,
  Files,
  Flag,
  House,
  Infinity as InfinityIcon,
  Keyboard,
  Languages,
  Layers,
  Lightbulb,
  PanelLeft,
  Play,
  RotateCcw,
  Search,
  Shuffle,
  Sigma,
  Target,
  X,
} from "lucide-react";
import { Button as Action } from "@ui-sdk/react/button";
import { russian } from "@shared/subjects/russian.js";
import {
  GlassButton,
  GlassDropdownMenu,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
  GlassDropdownMenuTrigger,
  GlassSearch,
  GlassTabs,
} from "@/components/liquid-glass";
import { InteractiveTaskCard } from "@/components/InteractiveTaskCard";
import { RuleModal } from "@/components/RuleModal";
import { TaskDeck, useStudyFocus } from "@/components/TaskDeck";
import { DailyGoal, EndlessDialog, GoalButton, GoalDialog } from "@/components/StudyControls";
import {
  FALLBACK_TASKS,
  SUBJECTS,
  loadCatalog,
  loadTheory,
  toRussianSecondary,
  type CatalogPassage,
  type CatalogRule,
  type CatalogTask,
  type CatalogTheory,
  type CatalogVariant,
  type SubjectId,
  type SubjectMeta,
} from "@/lib/catalog";
import { MarkdownBlock } from "@/lib/markdown";
import { dayStart, nextDay, solvedOnDay, startRun, type EndlessRun } from "@/lib/practice";
import { readStored, writeStored, type AttemptRecord } from "@/lib/storage";

const Title = "h1";
const Heading = "h2";

type Page =
  | "home"
  | "subjects"
  | "overview"
  | "practice"
  | "bank"
  | "variants"
  | "notes"
  | "theory"
  | "progress"
  | "mistakes";

const NAV_LINKS = [
  ["home", "Главная", House],
  ["practice", "Тренажёр", Target],
  ["bank", "Банк заданий", Layers],
  ["variants", "Варианты", Files],
  ["notes", "Конспекты", BookOpen],
  ["theory", "Теория ЕГЭ", Lightbulb],
  ["progress", "Статистика", ChartNoAxesColumn],
  ["mistakes", "Ошибки", RotateCcw],
] as const;

function SubjectCard({
  subject,
  solved,
  total,
  onClick,
  className,
}: {
  subject: SubjectMeta;
  solved: number;
  total: number;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Action
      className={`subject-card ${subject.id}${className ? ` ${className}` : ""}`}
      onClick={onClick}
    >
      <span className="flex items-start justify-between">
        <img alt="" src={`${import.meta.env.BASE_URL}symbol-${subject.symbolIndex}.webp`} />
        <span className="open-arrow">
          <ArrowUpRight />
        </span>
      </span>
      <span className="subject-name">{subject.shortTitle}</span>
      <span className="subject-sub">
        {solved ? `Решено ${solved} из ${total}` : subject.description}
      </span>
    </Action>
  );
}

function Landing({
  onStart,
  onEndless,
}: {
  onStart: () => void;
  onEndless: () => void;
}) {
  const fallbackBook = `${import.meta.env.BASE_URL}book.webp`;
  return (
    <section className="hero">
      <img
        className="book"
        src={`${import.meta.env.BASE_URL}imports/ege3books-2.png`}
        onError={(event) => {
          if (event.currentTarget.getAttribute("src") !== fallbackBook) {
            event.currentTarget.src = fallbackBook;
          }
        }}
        alt=""
        fetchPriority="high"
      />
      <div className="hero-copy">
        <Title className="border-0 border-none text-white! shadow-none backdrop-filter-none">
          Подготовка
          <br />к <span>ЕГЭ</span>
        </Title>
        <div className="hero-actions flex flex-wrap gap-3">
          <GlassButton className="control primary bg-[#2f74e6] text-white" size="lg" material="tinted" icon={<ArrowRight />} onClick={onStart}>
            Начать тренировку
          </GlassButton>
          <GlassButton className="control" size="lg" material="clear" icon={<InfinityIcon />} iconPosition="start" onClick={onEndless}>
            Решать без конца
          </GlassButton>
        </div>
      </div>
    </section>
  );
}

function SubjectTabs({
  subject,
  onChange,
}: {
  subject: SubjectMeta;
  onChange: (item: SubjectMeta) => void;
}) {
  return (
    <div className="tabs">
      <GlassTabs
        aria-label="Предметы"
        value={subject.id}
        options={SUBJECTS.map((s) => ({ value: s.id, label: s.sidebar }))}
        onValueChange={(id) => {
          const found = SUBJECTS.find((s) => s.id === id);
          if (found) onChange(found);
        }}
      />
    </div>
  );
}

function TaskBank({
  subject,
  tasks,
  solved,
  mistakes,
  bookmarks,
  onlyMistakes,
  query,
  setQuery,
  onSelect,
}: {
  subject: SubjectMeta;
  tasks: CatalogTask[];
  solved: string[];
  mistakes: string[];
  bookmarks: string[];
  onlyMistakes: boolean;
  query: string;
  setQuery: (value: string) => void;
  onSelect: (task: CatalogTask) => void;
}) {
  const [filter, setFilter] = useState("all");
  const [selectedNum, setSelectedNum] = useState<number | null>(null);
  const [compact, setCompact] = useState(false);
  const [limit, setLimit] = useState(24);

  useEffect(() => {
    setSelectedNum(null);
    setLimit(24);
  }, [subject.id, onlyMistakes]);

  const subjectTasks = useMemo(
    () => tasks.filter((t) => t.subject === subject.id),
    [tasks, subject.id],
  );

  const numbers = useMemo(() => {
    const counts = new Map<number, { n: number; label: string; count: number }>();
    for (const t of subjectTasks) {
      const cur = counts.get(t.n);
      if (cur) cur.count++;
      else {
        const ruMeta = subject.id === "russian" ? russian.tasks[t.n - 1] : null;
        counts.set(t.n, {
          n: t.n,
          label: ruMeta ? `№${t.n} · ${ruMeta.short}` : `№${t.n} · ${t.topic}`,
          count: 1,
        });
      }
    }
    return [...counts.values()].sort((a, b) => a.n - b.n);
  }, [subjectTasks, subject.id]);

  const search = query.trim().toLocaleLowerCase("ru");
  const visible = useMemo(
    () =>
      subjectTasks.filter(
        (task) =>
          (!onlyMistakes || mistakes.includes(task.id)) &&
          (filter !== "new" || !solved.includes(task.id)) &&
          (filter !== "wrong" || mistakes.includes(task.id)) &&
          (filter !== "saved" || bookmarks.includes(task.id)) &&
          (selectedNum === null || task.n === selectedNum) &&
          (!search ||
            `${task.n} ${task.sourceId || ""} ${task.topic} ${task.instruction} ${task.body}`
              .toLocaleLowerCase("ru")
              .includes(search)),
      ),
    [subjectTasks, onlyMistakes, mistakes, filter, solved, bookmarks, selectedNum, search],
  );

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="panel max-h-[70vh] overflow-y-auto p-3.5">
        <Heading className="px-2 text-sm font-semibold text-white">Номера и темы</Heading>
        <div className="mt-2 space-y-0.5">
          <Action
            type="button"
            aria-pressed={selectedNum === null}
            className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-xl px-2.5 text-left text-xs ${selectedNum === null ? "bg-[#407eff24] text-[#88b6ff]" : "text-muted hover:bg-white/5 hover:text-white"}`}
            onClick={() => setSelectedNum(null)}
          >
            <span>Все задания</span>
            <span className="font-mono opacity-70">{subjectTasks.length}</span>
          </Action>
          {numbers.map((item) => (
            <Action
              type="button"
              key={item.n}
              aria-pressed={selectedNum === item.n}
              className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-xl px-2.5 text-left text-xs ${selectedNum === item.n ? "bg-[#407eff24] text-[#88b6ff]" : "text-muted hover:bg-white/5 hover:text-white"}`}
              onClick={() => {
                setSelectedNum(item.n);
                setLimit(24);
              }}
            >
              <span className="truncate">{item.label}</span>
              <span className="shrink-0 font-mono opacity-70">{item.count}</span>
            </Action>
          ))}
        </div>
      </aside>

      <div className="min-w-0 space-y-4">
        <label className="panel flex min-h-12 items-center gap-3 px-4">
          <Search className="size-4 shrink-0 text-muted" />
          <input
            aria-label="Поиск по заданиям"
            placeholder="Код задания, номер, тема или фрагмент текста…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-h-10 min-w-0 flex-1 rounded bg-transparent text-sm text-white placeholder:text-muted focus:outline-none"
          />
          {query && (
            <button type="button" className="text-muted hover:text-white" onClick={() => setQuery("")}>
              <X className="size-4" />
            </button>
          )}
        </label>

        <div className="flex flex-wrap items-center gap-2">
          {!onlyMistakes && (
            <div className="tabs">
              <GlassTabs
                aria-label="Статус"
                value={filter}
                onValueChange={setFilter}
                options={[
                  { value: "all", label: "Все" },
                  { value: "new", label: "Нерешённые" },
                  { value: "wrong", label: "С ошибками" },
                  { value: "saved", label: "Отложенные" },
                ]}
              />
            </div>
          )}
          <GlassButton
            className="lg:ml-auto"
            aria-pressed={compact}
            onClick={() => setCompact(!compact)}
          >
            {compact ? "Показать условия" : "Компактный вид"}
          </GlassButton>
        </div>

        <p className="text-xs text-muted">
          Найдено заданий: <strong className="font-mono text-white">{visible.length}</strong>
        </p>

        {!visible.length && (
          <div className="panel p-6 text-sm text-muted">
            {onlyMistakes && !mistakes.length
              ? "Ошибок на разбор пока нет — отличная работа!"
              : "Нет заданий по выбранным фильтрам."}
          </div>
        )}

        <div className="space-y-3">
          {visible.slice(0, limit).map((task) => {
            const isSolved = solved.includes(task.id);
            const isMistake = mistakes.includes(task.id);
            const isSaved = bookmarks.includes(task.id);
            const preview = (task.body || task.instruction || "")
              .replace(/\{([^{}:|]+)(?:\|[^{}:]*)?(?::[^{}]*)?\}/g, "..")
              .replace(/\s+/g, " ")
              .slice(0, 180);
            return (
              <article
                key={task.id}
                className="panel flex flex-wrap items-center justify-between gap-4 p-5 transition-colors hover:border-white/25"
              >
                <div className="min-w-0 flex-1 basis-60">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted">
                    <span className="text-[#88b6ff]">
                      ЗАДАНИЕ {String(task.n).padStart(2, "0")}
                    </span>
                    {task.sourceId && <span>#{task.sourceId}</span>}
                    {isMistake && <span className="text-[#ffb6c2]">· НА РАЗБОР</span>}
                    {!isMistake && isSolved && <span className="text-mint">· РЕШЕНО</span>}
                    {isSaved && (
                      <span className="inline-flex items-center gap-1 text-[#88b6ff]">
                        · <Bookmark className="size-3" /> ОТЛОЖЕНО
                      </span>
                    )}
                  </div>
                  <Heading className="mt-1 text-lg font-medium text-white">{task.topic}</Heading>
                  {!compact && preview && (
                    <p className="mt-1.5 line-clamp-2 text-sm text-muted">{preview}</p>
                  )}
                </div>
                <GlassButton onClick={() => onSelect(task)} icon={<ArrowRight />}>
                  Решить
                </GlassButton>
              </article>
            );
          })}
        </div>

        {visible.length > limit && (
          <div className="flex justify-center pt-2">
            <GlassButton onClick={() => setLimit((l) => l + 30)}>
              Показать ещё ({visible.length - limit} осталось)
            </GlassButton>
          </div>
        )}
      </div>
    </div>
  );
}

function ProgressView({
  tasks,
  solved,
  attempts,
  mistakes,
  bookmarks,
  onPracticeNumber,
}: {
  tasks: CatalogTask[];
  solved: string[];
  attempts: AttemptRecord[];
  mistakes: string[];
  bookmarks: string[];
  onPracticeNumber: (n: number) => void;
}) {
  const correct = attempts.filter((item) => item.correct).length;
  const today = new Date();
  const activity = Array.from({ length: 84 }, (_, i) => {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 83 + i);
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
    return {
      date: day,
      count: attempts.filter((attempt) => attempt.time >= +day && attempt.time < +next).length,
    };
  });

  const ruMastery = useMemo(() => {
    const map = new Map<number, { total: number; ok: number }>();
    for (const a of attempts) {
      if (a.subject !== "russian") continue;
      const cur = map.get(a.n) || { total: 0, ok: 0 };
      cur.total++;
      if (a.correct) cur.ok++;
      map.set(a.n, cur);
    }
    return map;
  }, [attempts]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: "Решено заданий", value: solved.length },
          {
            label: "Точность",
            value: attempts.length ? `${Math.round((correct / attempts.length) * 100)}%` : "—",
          },
          { label: "Попыток", value: attempts.length },
          { label: "Ошибок / Отложено", value: `${mistakes.length} / ${bookmarks.length}` },
        ].map((metric) => (
          <article key={metric.label} className="panel p-5">
            <p className="text-sm text-muted">{metric.label}</p>
            <p className="mt-2 text-3xl font-semibold tabular-nums">{metric.value}</p>
          </article>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-5 sm:p-6">
          <Heading className="mb-4 text-lg font-medium">По предметам</Heading>
          <div className="space-y-4">
            {SUBJECTS.map((subj) => {
              const subjTasks = tasks.filter((t) => t.subject === subj.id);
              const subjIds = new Set(subjTasks.map((t) => t.id));
              const count = solved.filter((id) => subjIds.has(id)).length;
              const total = Math.max(1, subjTasks.length);
              return (
                <div key={subj.id}>
                  <div className="mb-2 flex justify-between gap-3 text-sm">
                    <span>{subj.name}</span>
                    <span className="font-mono text-muted">
                      {count} / {subjTasks.length}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={subj.name}
                    aria-valuenow={count}
                    aria-valuemin={0}
                    aria-valuemax={total}
                    className="h-1.5 overflow-hidden rounded-full bg-line"
                  >
                    <div
                      className="h-full rounded-full bg-mint transition-[width]"
                      style={{ width: `${Math.min(100, (100 * count) / total)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel p-5 sm:p-6">
          <Heading className="text-lg font-medium">Активность за 12 недель</Heading>
          <div
            aria-label={`Активность: ${attempts.length} попыток`}
            role="img"
            className="mt-5 grid max-w-74 grid-flow-col grid-cols-12 grid-rows-7 gap-1.5"
          >
            {activity.map(({ date, count }) => (
              <span
                key={+date}
                title={`${date.toLocaleDateString("ru-RU")}: ${count}`}
                className={`aspect-square rounded-sm ${count > 2 ? "bg-mint" : count ? "bg-mint/40" : "bg-white/10"}`}
              />
            ))}
          </div>
        </section>
      </div>

      <section className="panel p-5 sm:p-6">
        <Heading className="mb-3 text-lg font-medium">Русский язык · прогресс по номерам (1–27)</Heading>
        <p className="mb-4 text-xs text-muted">Нажмите на любой номер, чтобы сразу открыть тренажёр по нему.</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 md:grid-cols-9">
          {russian.tasks.map((m) => {
            const st = ruMastery.get(m.n);
            const pct = st ? Math.round((st.ok / st.total) * 100) : null;
            return (
              <button
                key={m.n}
                type="button"
                onClick={() => onPracticeNumber(m.n)}
                className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors hover:border-[#88b6ff] ${
                  pct == null
                    ? "border-line bg-canvas"
                    : pct >= 75
                      ? "border-mint/40 bg-mint/10"
                      : "border-[#fdd17a]/35 bg-[#fdd17a]/10"
                }`}
              >
                <span className="font-mono text-xs font-semibold text-white">№{m.n}</span>
                <span className="mt-0.5 truncate text-[11px] text-muted w-full">{m.short}</span>
                <span className="mt-1 font-mono text-[10px] text-white/75">
                  {pct == null ? "—" : `${pct}% (${st!.ok}/${st!.total})`}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function TheoryView({
  subject,
  articles,
  selectedSlug,
  onSelectSlug,
  onPracticeNumber,
}: {
  subject: SubjectMeta;
  articles: CatalogTheory[];
  selectedSlug: string | null;
  onSelectSlug: (slug: string | null) => void;
  onPracticeNumber: (n: number) => void;
}) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("ru");
    return articles.filter(
      (a) =>
        !s ||
        `${a.title} ${a.summary || ""} ${a.n.join(" ")}`.toLocaleLowerCase("ru").includes(s),
    );
  }, [articles, q]);

  const activeArticle = selectedSlug
    ? articles.find((a) => a.slug === selectedSlug) || null
    : null;

  if (subject.id !== "russian") {
    return (
      <div className="panel space-y-3 p-6">
        <Heading className="text-lg font-semibold text-white">Справочник · {subject.name}</Heading>
        <p className="text-sm text-muted">
          Полный курс из 28 статей ЕГЭ сейчас загружен для предмета «Русский язык». Для «{subject.name}»
          доступны встроенные разборы с формулами, графами и кодом Python прямо в карточках тренажёра.
        </p>
        <GlassButton material="tinted" onClick={() => onPracticeNumber(1)}>
          Открыть тренажёр
        </GlassButton>
      </div>
    );
  }

  if (activeArticle) {
    return (
      <article className="panel space-y-5 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <GlassButton
            size="sm"
            icon={<ArrowLeft className="size-4" />}
            iconPosition="start"
            onClick={() => onSelectSlug(null)}
          >
            Ко всем темам
          </GlassButton>
          {activeArticle.n[0] && (
            <GlassButton
              size="sm"
              material="tinted"
              icon={<ArrowRight className="size-4" />}
              onClick={() => onPracticeNumber(activeArticle.n[0])}
            >
              Тренировать задание №{activeArticle.n[0]}
            </GlassButton>
          )}
        </div>
        <div>
          <h2 className="text-2xl font-semibold text-white">{activeArticle.title}</h2>
          {activeArticle.summary && (
            <p className="mt-2 text-sm text-muted">{activeArticle.summary}</p>
          )}
        </div>
        <MarkdownBlock text={activeArticle.body} />
      </article>
    );
  }

  return (
    <div className="space-y-4">
      <label className="panel flex min-h-12 items-center gap-3 px-4">
        <Search className="size-4 shrink-0 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Поиск по 28 конспектам ЕГЭ по русскому языку…"
          className="min-h-10 min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-muted focus:outline-none"
        />
      </label>
      {!articles.length ? (
        <p className="panel p-5 text-sm text-muted">Загрузка теории…</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((a) => (
            <article
              key={a.slug}
              className="panel flex flex-col justify-between gap-3 p-5 transition-colors hover:border-white/25"
            >
              <div>
                {a.n.length > 0 && (
                  <span className="font-mono text-xs text-[#88b6ff]">
                    ЗАДАНИЕ {String(a.n[0]).padStart(2, "0")}
                  </span>
                )}
                <h3 className="mt-1 text-base font-semibold text-white">{a.title}</h3>
                {a.summary && <p className="mt-1.5 text-xs text-muted">{a.summary}</p>}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <GlassButton size="sm" onClick={() => onSelectSlug(a.slug)}>
                  Читать конспект
                </GlassButton>
                {a.n[0] && (
                  <GlassButton
                    size="sm"
                    material="tinted"
                    onClick={() => onPracticeNumber(a.n[0])}
                  >
                    Решать №{a.n[0]}
                  </GlassButton>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [subject, setSubject] = useState<SubjectMeta>(SUBJECTS[1]); // Русский язык (с полным банком из 2073 заданий)
  const [tasks, setTasks] = useState<CatalogTask[]>(FALLBACK_TASKS);
  const [passages, setPassages] = useState<Record<string, CatalogPassage>>({});
  const [variants, setVariants] = useState<CatalogVariant[]>([]);
  const [rulesMap, setRulesMap] = useState<Record<string, CatalogRule>>({});
  const [theoryArticles, setTheoryArticles] = useState<CatalogTheory[]>([]);
  const [selectedTheorySlug, setSelectedTheorySlug] = useState<string | null>(null);
  const [activeRuleKey, setActiveRuleKey] = useState<string | null>(null);

  const [solved, setSolved] = useState<string[]>(() => readStored("solved", []));
  const [attempts, setAttempts] = useState<AttemptRecord[]>(() => readStored("attempts", []));
  const [mistakes, setMistakes] = useState<string[]>(() => readStored("mistakes", []));
  const [bookmarks, setBookmarks] = useState<string[]>(() => readStored("bookmarks", []));
  const [notes, setNotes] = useState<Partial<Record<SubjectId, string>>>(() =>
    readStored("notes", {}),
  );

  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [activeVariant, setActiveVariant] = useState<{
    variant: CatalogVariant;
    index: number;
    flags: string[];
    scores: Record<string, { score: number; max: number; correct: boolean }>;
  } | null>(null);

  const [query, setQuery] = useState("");
  const [deadline, setDeadline] = useState<number | null>(null);
  const [deckDir, setDeckDir] = useState<-1 | 0 | 1>(0);
  const [endless, setEndless] = useState<EndlessRun | null>(null);
  const [setup, setSetup] = useState<"goal" | "endless" | null>(null);
  const [dailyTarget, setDailyTarget] = useState<number | null>(() => readStored("daily-goal", null));
  const [day, setDay] = useState(dayStart);
  const doneToday = useMemo(() => solvedOnDay(attempts, day), [attempts, day]);
  const goal = { target: dailyTarget ?? 10, done: doneToday.size, onEdit: () => setSetup("goal") };
  const focus = useStudyFocus(page === "practice");
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [help, setHelp] = useState(false);

  const content = useRef<HTMLElement>(null);
  const searchBox = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  // Load offline ruEGE catalog on mount (no server needed)
  useEffect(() => {
    let alive = true;
    loadCatalog()
      .then((cat) => {
        if (!alive) return;
        setTasks(cat.tasks);
        setPassages(cat.passages);
        setVariants(cat.variants);
        setRulesMap(cat.rules);
      })
      .catch(() => {
        // keep fallback tasks
      });
    return () => {
      alive = false;
    };
  }, []);

  // Lazy-load full 28 theory articles when opening Theory
  useEffect(() => {
    if (page !== "theory" || theoryArticles.length) return;
    loadTheory()
      .then(setTheoryArticles)
      .catch(() => {});
  }, [page, theoryArticles.length]);

  // Persist user progress in localStorage
  useEffect(() => writeStored("solved", solved), [solved]);
  useEffect(() => writeStored("attempts", attempts), [attempts]);
  useEffect(() => writeStored("mistakes", mistakes), [mistakes]);
  useEffect(() => writeStored("bookmarks", bookmarks), [bookmarks]);
  useEffect(() => writeStored("notes", notes), [notes]);

  useEffect(() => {
    const refreshDay = () => setDay(dayStart());
    const timer = window.setTimeout(refreshDay, nextDay(day) - Date.now() + 50);
    document.addEventListener("visibilitychange", refreshDay);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refreshDay);
    };
  }, [day]);

  useEffect(() => {
    if (help) dialog.current?.showModal();
  }, [help]);

  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (focus.fullscreen || document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") setMenu(false);
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
        e.preventDefault();
        setMenu(false);
        searchBox.current?.querySelector("input")?.focus();
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [focus.fullscreen]);

  const taskById = useMemo(() => {
    const map = new Map<string, CatalogTask>();
    for (const t of tasks) map.set(t.id, t);
    return map;
  }, [tasks]);

  const subjectTasks = useMemo(
    () => tasks.filter((t) => t.subject === subject.id),
    [tasks, subject.id],
  );

  // Current active task in Practice
  const activeTask = useMemo(() => {
    if (endless) return taskById.get(endless.order[endless.index % endless.order.length]);
    if (activeVariant) {
      const id = activeVariant.variant.tasks[activeVariant.index];
      return (id && taskById.get(id)) || subjectTasks[0] || tasks[0];
    }
    if (activeTaskId && taskById.has(activeTaskId)) {
      const found = taskById.get(activeTaskId)!;
      if (found.subject === subject.id) return found;
    }
    return subjectTasks[0] || tasks[0];
  }, [endless, activeVariant, activeTaskId, taskById, subject.id, subjectTasks, tasks]);

  // Cards are ordered by exam number, so flipping walks through one number and then the next.
  const deck = useMemo(
    () =>
      endless ? endless.order : activeVariant
        ? activeVariant.variant.tasks
        : [...subjectTasks].sort((a, b) => a.n - b.n).map((t) => t.id),
    [endless, activeVariant, subjectTasks],
  );
  const deckPos = endless?.index ?? activeVariant?.index ?? (activeTask ? Math.max(0, deck.indexOf(activeTask.id)) : 0);
  const numberPool = useMemo(
    () => (activeTask && !endless && !activeVariant ? deck.filter((id) => taskById.get(id)?.n === activeTask.n) : []),
    [deck, activeTask, taskById, endless, activeVariant],
  );

  const flipDeck = useCallback(
    (dir: -1 | 1) => {
      const nextIdx = deckPos + dir;
      if (nextIdx < 0 || (!endless && nextIdx >= deck.length)) return;
      setDeckDir(dir);
      if (endless) setEndless({ ...endless, index: nextIdx });
      else if (activeVariant) setActiveVariant((cur) => (cur ? { ...cur, index: nextIdx } : null));
      else setActiveTaskId(deck[nextIdx]);
    },
    [deckPos, deck, activeVariant, endless],
  );

  const go = useCallback(
    (next: Page, selectedSubject?: SubjectMeta) => {
      if (selectedSubject) setSubject(selectedSubject);
      setEndless(null);
      if (next !== "practice") {
        setDeadline(null);
        setActiveVariant(null);
      }
      if (next !== "bank" && next !== "mistakes") setQuery("");
      setPage(next);
      setMenu(false);
      requestAnimationFrame(() => {
        content.current?.scrollTo(0, 0);
        content.current?.focus({ preventScroll: true });
      });
    },
    [],
  );

  const openTask = useCallback(
    (task: CatalogTask, minutes?: number) => {
      const subj = SUBJECTS.find((s) => s.id === task.subject) || subject;
      setSubject(subj);
      setEndless(null);
      setActiveVariant(null);
      setActiveTaskId(task.id);
      setDeckDir(0);
      setDeadline(minutes ? Date.now() + minutes * 60000 : null);
      setPage("practice");
      setMenu(false);
      requestAnimationFrame(() => content.current?.scrollTo(0, 0));
    },
    [subject],
  );

  const openNumber = useCallback(
    (n: number, subjId: SubjectId = subject.id, preferDifferentFrom?: string) => {
      const subj = SUBJECTS.find((s) => s.id === subjId) || subject;
      const pool = tasks.filter((t) => t.subject === subj.id && t.n === n);
      if (!pool.length) {
        go("practice", subj);
        return;
      }
      let pick = pool.find((t) => t.id !== preferDifferentFrom && !solved.includes(t.id));
      if (!pick) pick = pool.find((t) => t.id !== preferDifferentFrom) || pool[0];
      openTask(pick);
    },
    [subject, tasks, solved, openTask, go],
  );

  const startVariant = useCallback(
    (variant: CatalogVariant) => {
      const subj = SUBJECTS.find((s) => s.id === variant.subject) || subject;
      const validIds = variant.tasks.filter((id) => taskById.has(id));
      if (!validIds.length) return;
      setSubject(subj);
      setEndless(null);
      setActiveVariant({
        variant: { ...variant, tasks: validIds },
        index: 0,
        flags: [],
        scores: {},
      });
      setActiveTaskId(validIds[0]);
      setDeadline(variant.timeLimit ? Date.now() + variant.timeLimit * 60000 : null);
      setPage("practice");
      setMenu(false);
      requestAnimationFrame(() => content.current?.scrollTo(0, 0));
    },
    [subject, taskById],
  );

  const startQuickSprint = useCallback(
    (minutes: number) => {
      const pool = tasks.filter((t) => t.subject === subject.id && t.answerType !== "essay");
      const chosen = pool.slice(0, 5);
      if (!chosen.length) return;
      startVariant({
        id: `sprint-${subject.id}-${minutes}`,
        subject: subject.id,
        title: `Короткая тренировка · ${minutes} мин`,
        kind: "training",
        tasks: chosen.map((t) => t.id),
        timeLimit: minutes,
      });
    },
    [tasks, subject.id, startVariant],
  );

  const handleAttempt = useCallback(
    (
      task: CatalogTask,
      res: { correct: boolean; partial?: boolean; score: number; max: number; answer: string },
    ) => {
      setAttempts((prev) => [
        ...prev,
        {
          taskId: task.id,
          subject: task.subject,
          n: task.n,
          correct: res.correct,
          partial: res.partial,
          score: res.score,
          max: res.max,
          answer: res.answer,
          time: Date.now(),
        },
      ]);
      if (res.correct) {
        setSolved((prev) => (prev.includes(task.id) ? prev : [...prev, task.id]));
        setMistakes((prev) => prev.filter((id) => id !== task.id));
      } else {
        setMistakes((prev) => (prev.includes(task.id) ? prev : [...prev, task.id]));
      }
      if (activeVariant) {
        setActiveVariant((cur) =>
          cur
            ? {
                ...cur,
                scores: {
                  ...cur.scores,
                  [task.id]: { score: res.score, max: res.max, correct: res.correct },
                },
              }
            : null,
        );
      }
    },
    [activeVariant],
  );

  const toggleBookmark = useCallback((taskId: string) => {
    setBookmarks((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId],
    );
  }, []);

  const searchLayers = useMemo(
    () =>
      SUBJECTS.map((s) => {
        const icon =
          s.id === "math" ? (
            <Sigma className="size-4" />
          ) : s.id === "russian" ? (
            <Languages className="size-4" />
          ) : (
            <Code2 className="size-4" />
          );
        if (s.id === "russian") {
          return {
            value: s.id,
            label: s.sidebar,
            icon,
            items: russian.tasks.map((m) => ({
              value: `n:${m.n}`,
              label: `№${m.n} · ${m.title}`,
              description: m.short,
              keywords: [String(m.n), m.title, m.short, "русский"],
            })),
          };
        }
        const list = tasks.filter((t) => t.subject === s.id);
        return {
          value: s.id,
          label: s.sidebar,
          icon,
          items: list.map((t) => ({
            value: `id:${t.id}`,
            label: t.topic,
            description: s.name,
            keywords: [t.instruction, t.body, s.name, String(t.n)],
          })),
        };
      }),
    [tasks],
  );

  const title =
    page === "overview"
      ? subject.name
      : page === "subjects"
        ? "Предметы"
        : NAV_LINKS.find(([id]) => id === page)?.[1];

  const renderLinks = (items: readonly (typeof NAV_LINKS)[number][]) =>
    items.map(([id, label, Glyph]) => (
      <Action
        key={id}
        aria-label={label}
        title={label}
        aria-current={
          page === id || (id === "home" && (page === "subjects" || page === "overview"))
            ? "page"
            : undefined
        }
        onClick={() => go(id)}
      >
        <Glyph />
        <span>{label}</span>
      </Action>
    ));

  const variantSummary = useMemo(() => {
    if (!activeVariant) return null;
    const vals = Object.values(activeVariant.scores);
    const primary = vals.reduce((s, x) => s + x.score, 0);
    const maxPrimary = activeVariant.variant.tasks.reduce(
      (s, id) => s + (taskById.get(id)?.max ?? 1),
      0,
    );
    const secondary =
      activeVariant.variant.subject === "russian" ? toRussianSecondary(primary) : null;
    return { checked: vals.length, primary, maxPrimary, secondary };
  }, [activeVariant, taskById]);

  const subjectVariants = useMemo(
    () => variants.filter((v) => v.subject === subject.id),
    [variants, subject.id],
  );

  return (
    <div className={`shell ${collapsed ? "small" : ""} ${menu ? "expanded" : ""} ${focus.fullscreen ? "in-focus" : ""}`}>
      {menu && <div className="veil" onClick={() => setMenu(false)} />}
      <aside className="rail">
        <Action className="brand" aria-label="ruEGE — главная" onClick={() => go("home")}>
          <svg viewBox="0 0 36 36" aria-hidden="true">
            <path fill="#2961d1" d="M2 22 18 30 34 22v5L18 35 2 27Z" />
            <path fill="#538cff" d="M2 14 18 22 34 14v5L18 27 2 19Z" />
            <path fill="#91bcff" d="m1 10 17-9 17 9-17 9Z" />
          </svg>
          <span style={{ fontFamily: '"Phudu"', fontStyle: "normal", fontWeight: 700 }}>ruEGE</span>
        </Action>
        <nav aria-label="Навигация">
          {renderLinks(NAV_LINKS.slice(0, 1))}
          <p>Подготовка</p>
          {renderLinks(NAV_LINKS.slice(1, 6))}
          <p>Результаты</p>
          {renderLinks(NAV_LINKS.slice(6))}
        </nav>
        <div className="rail-end">
          <Action
            aria-label="Горячие клавиши"
            onClick={() => {
              setMenu(false);
              setHelp(true);
            }}
          >
            <Keyboard />
            <span>Горячие клавиши</span>
          </Action>
          <GlassDropdownMenu tempo="quick">
            <GlassDropdownMenuTrigger aria-label="Мой профиль" className="account">
              <span
                style={{
                  backgroundImage: "linear-gradient(130deg, rgb(125, 203, 245), rgb(0, 10, 0))",
                }}
                className="avatar"
              >
                А
              </span>
              <span>Автономный режим</span>
              <ChevronsUpDown />
            </GlassDropdownMenuTrigger>
            <GlassDropdownMenuContent side="top" align="start">
              <GlassDropdownMenuItem onSelect={() => go("progress")}>
                Моя статистика
              </GlassDropdownMenuItem>
              <GlassDropdownMenuItem onSelect={() => go("mistakes")}>
                Разбор ошибок ({mistakes.length})
              </GlassDropdownMenuItem>
              <GlassDropdownMenuItem onSelect={() => go("subjects")}>
                Все предметы
              </GlassDropdownMenuItem>
            </GlassDropdownMenuContent>
          </GlassDropdownMenu>
        </div>
      </aside>

      <header className="topbar">
        <div className="flex items-center gap-3">
          <Action
            className="sidebar-toggle"
            aria-label="Переключить меню"
            onClick={() =>
              matchMedia("(max-width: 800px)").matches ? setMenu(!menu) : setCollapsed(!collapsed)
            }
          >
            <PanelLeft />
          </Action>
          <strong className="desktop-title">{title}</strong>
          <strong className="mobile-title">ruEGE</strong>
        </div>
        <div className="searchbox" ref={searchBox}>
          <GlassSearch
            label="Найти тему или номер"
            placeholder="Найти тему или № задания"
            layers={searchLayers}
            material="tinted"
            tempo="quick"
            className="w-full"
            empty="Ничего не найдено"
            onAction={(item, layer) => {
              const subjId = layer.value as SubjectId;
              if (item.value.startsWith("n:")) {
                openNumber(Number(item.value.slice(2)), subjId);
              } else if (item.value.startsWith("id:")) {
                const found = taskById.get(item.value.slice(3));
                if (found) openTask(found);
              }
            }}
          />
          <kbd>Ctrl K</kbd>
        </div>
      </header>

      <dialog ref={dialog} onClose={() => setHelp(false)} className="help">
        <div className="flex items-center justify-between gap-4">
          <Heading>Горячие клавиши</Heading>
          <GlassButton
            icon={<X />}
            className="w-10 !px-0"
            aria-label="Закрыть"
            onClick={() => dialog.current?.close()}
          />
        </div>
        <p>Поиск темы <kbd>Ctrl / ⌘ K</kbd></p>
        <p>Режим фокуса <kbd>F11 / Esc</kbd></p>
        <p>Листать карточки <kbd>← / →</kbd></p>
        <p>Отменить / повторить разметку <kbd>Ctrl Z / Y</kbd></p>
        <p>Маркер / Черновик / Ударение <kbd>Alt B / D / U</kbd></p>
        <p>Справка по разметке <kbd>F1</kbd></p>
        <p>Запустить Python <kbd>Ctrl / ⌘ Enter</kbd></p>
      </dialog>

      {setup === "goal" && (
        <GoalDialog
          target={goal.target}
          done={goal.done}
          onClose={() => setSetup(null)}
          onSave={(value) => {
            setDailyTarget(value);
            writeStored("daily-goal", value);
            setSetup(null);
          }}
        />
      )}
      {setup === "endless" && (
        <EndlessDialog
          initialSubject={subject}
          tasks={tasks}
          onClose={() => setSetup(null)}
          onStart={(next, pool, number, expand) => {
            setSetup(null);
            setSubject(next);
            setDeckDir(0);
            setActiveVariant(null);
            setDeadline(null);
            setEndless(startRun(pool, number, doneToday));
            setPage("practice");
            if (expand) void focus.enter();
            requestAnimationFrame(() => content.current?.scrollTo(0, 0));
          }}
        />
      )}

      <main ref={content} tabIndex={-1} className="workspace">
        <div key={page} className="page animate-arrive">
          {page === "home" ? (
            <>
              <Landing onStart={() => go("practice", subject)} onEndless={() => setSetup("endless")} />
              <DailyGoal {...goal} custom={dailyTarget !== null} />
            </>
          ) : (
            <div className="page-top">
              <Title>{title}</Title>
              {page === "progress" && (
                <span className="text-sm text-muted">Сохраняется локально в браузере</span>
              )}
            </div>
          )}

          {(page === "home" || page === "subjects") && (
            <section className="catalog">
              {page === "home" && <Heading>Предметы</Heading>}
              <div className="subject-grid">
                {SUBJECTS.map((item) => {
                  const list = tasks.filter((t) => t.subject === item.id);
                  const ids = new Set(list.map((t) => t.id));
                  return (
                    <SubjectCard
                      key={item.id}
                      subject={item}
                      solved={solved.filter((id) => ids.has(id)).length}
                      total={list.length}
                      onClick={() => go("overview", item)}
                    />
                  );
                })}
              </div>
            </section>
          )}

          {page === "home" && (
            <section className="quick">
              <Heading>Быстрый старт</Heading>
              <div className="shortcuts">
                {(
                  [
                    ["bank", "Банк заданий", Layers],
                    ["variants", "Пробные варианты ЕГЭ", Files],
                    ["mistakes", "Работа над ошибками", RotateCcw],
                  ] as const
                ).map(([id, label, Glyph]) => (
                  <Action key={id} onClick={() => go(id, SUBJECTS[1])}>
                    <Glyph />
                    {label}
                    <ChevronRight />
                  </Action>
                ))}
              </div>
            </section>
          )}

          {(["overview", "bank", "variants", "notes", "theory", "mistakes", "practice"] as Page[]).includes(
            page,
          ) && (
            <SubjectTabs
              subject={subject}
              onChange={(next) => {
                setSubject(next);
                setEndless(null);
                setActiveVariant(null);
                setActiveTaskId(null);
                setDeadline(null);
              }}
            />
          )}

          {page === "overview" && (
            <div className="space-y-4">
              <section className="panel p-5 sm:p-6">
                <Heading className="mb-4 flex items-center gap-2 text-xl font-medium">
                  <Target className="size-5 text-[#88b6ff]" /> Тренировка
                </Heading>
                <div className="flex flex-wrap gap-2">
                  <GlassButton
                    material="tinted"
                    onClick={() => go("practice")}
                    icon={<Play />}
                    iconPosition="start"
                  >
                    {attempts.length ? "Продолжить решение" : "Начать тренировку"}
                  </GlassButton>
                  <GlassButton onClick={() => setSetup("endless")} icon={<InfinityIcon />} iconPosition="start">
                    Решать без конца
                  </GlassButton>
                  <GlassButton
                    onClick={() => startQuickSprint(5)}
                    icon={<Clock className="size-4" />}
                    iconPosition="start"
                  >
                    5 минут
                  </GlassButton>
                  <GlassButton
                    onClick={() => startQuickSprint(15)}
                    icon={<Clock className="size-4" />}
                    iconPosition="start"
                  >
                    15 минут
                  </GlassButton>
                  <GlassButton onClick={() => go("bank")}>Банк заданий ({subjectTasks.length})</GlassButton>
                </div>
              </section>

              <section className="panel p-5 sm:p-6">
                <Heading className="mb-4 flex items-center gap-2 text-xl font-medium">
                  <Layers className="size-5 text-[#88b6ff]" /> Разделы
                </Heading>
                <div className="flex flex-wrap gap-2">
                  <GlassButton onClick={() => go("variants")}>
                    Варианты ({subjectVariants.length})
                  </GlassButton>
                  <GlassButton onClick={() => go("theory")}>Теория ЕГЭ</GlassButton>
                  <GlassButton onClick={() => go("mistakes")}>
                    Ошибки ({mistakes.length})
                  </GlassButton>
                </div>
              </section>

              <section className="panel p-5 sm:p-6">
                <Heading className="mb-4 text-xl font-medium">По номерам заданий</Heading>
                <div className="flex flex-wrap gap-2">
                  {subject.id === "russian"
                    ? russian.tasks.map((m) => (
                        <GlassButton key={m.n} size="sm" onClick={() => openNumber(m.n, "russian")}>
                          <span className="font-mono text-xs text-[#88b6ff]">
                            {String(m.n).padStart(2, "0")}
                          </span>
                          {m.short}
                        </GlassButton>
                      ))
                    : subjectTasks.map((t) => (
                        <GlassButton key={t.id} size="sm" onClick={() => openTask(t)}>
                          <span className="font-mono text-xs text-[#88b6ff]">
                            {String(t.n).padStart(2, "0")}
                          </span>
                          {t.topic}
                        </GlassButton>
                      ))}
                </div>
              </section>
            </div>
          )}

          {(page === "bank" || page === "mistakes") && (
            <TaskBank
              key={`${page}-${subject.id}`}
              subject={subject}
              tasks={tasks}
              solved={solved}
              mistakes={mistakes}
              bookmarks={bookmarks}
              onlyMistakes={page === "mistakes"}
              query={query}
              setQuery={setQuery}
              onSelect={(task) => openTask(task)}
            />
          )}

          {page === "variants" && (
            <div className="space-y-4">
              <section className="panel flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
                <div>
                  <Heading className="text-xl font-medium">Экспресс-тренировка</Heading>
                  <p className="mt-1 text-sm text-muted">
                    5 коротких заданий без сочинения · 10 минут
                  </p>
                </div>
                <GlassButton material="tinted" onClick={() => startQuickSprint(10)} icon={<Play />}>
                  Старт 10 мин
                </GlassButton>
              </section>

              <div className="grid gap-3 md:grid-cols-2">
                {subjectVariants.slice(0, 24).map((v) => (
                  <article
                    key={v.id}
                    className="panel flex flex-wrap items-center justify-between gap-4 p-5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs text-[#88b6ff]">
                        {v.kind === "exam" ? "ПОЛНЫЙ ВАРИАНТ ЕГЭ" : "ТРЕНИРОВОЧНЫЙ НАБОР"} ·{" "}
                        {v.tasks.length} заданий · {v.timeLimit} мин
                      </p>
                      <Heading className="mt-1 text-lg font-medium text-white">{v.title}</Heading>
                      {v.description && (
                        <p className="mt-1 text-xs text-muted">{v.description}</p>
                      )}
                    </div>
                    <GlassButton
                      material="tinted"
                      icon={<ArrowRight />}
                      onClick={() => startVariant(v)}
                    >
                      Решать
                    </GlassButton>
                  </article>
                ))}
              </div>
            </div>
          )}

          {page === "notes" && (
            <section className="panel p-5 sm:p-6">
              <label className="block text-lg font-medium">
                Личные заметки · {subject.name}
                <textarea
                  placeholder="Запишите правила, исключения или сложные случаи…"
                  value={notes[subject.id] ?? ""}
                  onChange={(event) =>
                    setNotes((previous) => ({ ...previous, [subject.id]: event.target.value }))
                  }
                  className="mt-3 block min-h-56 w-full rounded-xl border border-line bg-canvas p-4 text-sm font-normal text-white placeholder:text-muted"
                />
              </label>
              <p className="mt-3 text-xs text-muted">
                Автоматически сохраняется в браузере (localStorage).
              </p>
            </section>
          )}

          {page === "theory" && (
            <TheoryView
              subject={subject}
              articles={theoryArticles}
              selectedSlug={selectedTheorySlug}
              onSelectSlug={setSelectedTheorySlug}
              onPracticeNumber={(n) => openNumber(n, subject.id)}
            />
          )}

          {page === "practice" && activeTask && (
            <TaskDeck
              cardKey={endless ? `${endless.started}:${deckPos}` : activeTask.id}
              focus={focus}
              goal={<GoalButton {...goal} />}
              endless={Boolean(endless)}
              title={endless
                ? `Без конца · ${subject.shortTitle}${endless.number ? ` · №${endless.number}` : ""}`
                : activeVariant
                  ? activeVariant.variant.title
                  : subject.id === "russian"
                    ? `№${activeTask.n} · ${russian.tasks[activeTask.n - 1]?.title ?? activeTask.topic}`
                    : `${subject.name} · ${activeTask.topic}`}
              subtitle={
                !activeVariant && numberPool.length > 1
                  ? `${numberPool.indexOf(activeTask.id) + 1} из ${numberPool.length} в №${activeTask.n}`
                  : undefined
              }
              position={deckPos}
              total={deck.length}
              direction={deckDir}
              onPrev={() => flipDeck(-1)}
              onNext={() => flipDeck(1)}
              aside={endless ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button type="button" className="task-chip" onClick={() => setSetup("endless")}>
                    <Shuffle className="size-4" /> Изменить подборку
                  </button>
                  <button type="button" className="task-chip" onClick={() => go("home")}>
                    Завершить тренировку
                  </button>
                </div>
              ) : (
                <>
              {/* Variant mode strip OR Russian 1-27 number switcher */}
              {activeVariant ? (
                <section className="panel deck-aside space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs text-[#88b6ff]">РЕЖИМ ВАРИАНТА</p>
                      <h3 className="text-base font-semibold text-white">
                        {activeVariant.variant.title}
                      </h3>
                    </div>
                    {variantSummary && (
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-muted">
                          Проверено: <strong className="font-mono text-white">{variantSummary.checked}/{activeVariant.variant.tasks.length}</strong>
                        </span>
                        <span className="text-muted">
                          Первичный: <strong className="font-mono text-mint">{variantSummary.primary}/{variantSummary.maxPrimary}</strong>
                        </span>
                        {variantSummary.secondary != null && (
                          <span className="rounded-lg border border-[#88b6ff]/40 bg-[#407eff20] px-2.5 py-1 font-mono text-[#88b6ff]">
                            ЕГЭ: {variantSummary.secondary} / 100
                          </span>
                        )}
                        <button
                          type="button"
                          className="task-chip"
                          onClick={() => {
                            setActiveVariant(null);
                            setDeadline(null);
                          }}
                        >
                          Выйти из варианта
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="deck-strip" data-no-swipe aria-label="Навигация по заданиям варианта">
                    {activeVariant.variant.tasks.map((tid, idx) => {
                      const sc = activeVariant.scores[tid];
                      const isFlagged = activeVariant.flags.includes(tid);
                      const isCur = idx === activeVariant.index;
                      return (
                        <button
                          key={tid}
                          type="button"
                          aria-pressed={isCur}
                          onClick={() => {
                            setDeckDir(idx > activeVariant.index ? 1 : idx < activeVariant.index ? -1 : 0);
                            setActiveVariant((cur) => (cur ? { ...cur, index: idx } : null));
                          }}
                          className={`relative grid size-9 place-items-center rounded-xl border font-mono text-xs transition-colors ${
                            isCur
                              ? "border-[#88b6ff] bg-[#407eff30] text-white"
                              : sc?.correct
                                ? "border-mint/40 bg-mint/15 text-mint"
                                : sc
                                  ? "border-[#ff8e9e]/40 bg-[#ff8e9e]/15 text-[#ffb6c2]"
                                  : "border-line bg-canvas text-muted hover:text-white"
                          }`}
                        >
                          {sc?.correct ? <Check className="size-3.5" /> : idx + 1}
                          {isFlagged && (
                            <Flag className="absolute -top-1 -right-1 size-3 text-[#fdd17a]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              ) : (
                <section className="panel deck-aside space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted">
                      {subject.id === "russian"
                        ? `Выберите номер ЕГЭ (1–27) · сейчас №${activeTask.n}`
                        : `Задания · ${subject.name}`}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        className="task-chip"
                        onClick={() => openNumber(activeTask.n, subject.id, activeTask.id)}
                      >
                        <Shuffle className="size-3.5" /> Другой вариант №{activeTask.n}
                      </button>
                      <button
                        type="button"
                        className="task-chip"
                        onClick={() => go("bank")}
                      >
                        Все в банке
                      </button>
                    </div>
                  </div>
                  <div className="deck-strip" data-no-swipe>
                    {subject.id === "russian"
                      ? russian.tasks.map((m) => (
                          <button
                            key={m.n}
                            type="button"
                            title={`Задание ${m.n}: ${m.title}`}
                            aria-pressed={activeTask.n === m.n}
                            onClick={() => openNumber(m.n, "russian")}
                            className={`grid size-9 place-items-center rounded-xl border font-mono text-xs transition-colors ${
                              activeTask.n === m.n
                                ? "border-[#88b6ff] bg-[#407eff30] text-white"
                                : "border-line bg-canvas text-muted hover:border-white/30 hover:text-white"
                            }`}
                          >
                            {m.n}
                          </button>
                        ))
                      : subjectTasks.map((t, idx) => (
                          <button
                            key={t.id}
                            type="button"
                            aria-pressed={activeTask.id === t.id}
                            onClick={() => openTask(t)}
                            className={`task-chip ${activeTask.id === t.id ? "is-on" : ""}`}
                          >
                            {solved.includes(t.id) && <Check className="size-3.5 text-mint" />}
                            {idx + 1}. {t.topic}
                          </button>
                        ))}
                  </div>
                </section>
              )}
                </>
              )}
            >
                <InteractiveTaskCard
                  key={activeTask.id}
                  task={activeTask}
                  run={endless}
                  passage={activeTask.passage ? passages[activeTask.passage] : null}
                  rulesMap={rulesMap}
                  bookmarked={bookmarks.includes(activeTask.id)}
                  showFlag={Boolean(activeVariant)}
                  flagged={Boolean(activeVariant?.flags.includes(activeTask.id))}
                  deadline={deadline}
                  onToggleBookmark={() => toggleBookmark(activeTask.id)}
                  onToggleFlag={
                    activeVariant
                      ? () =>
                          setActiveVariant((cur) =>
                            cur
                              ? {
                                  ...cur,
                                  flags: cur.flags.includes(activeTask.id)
                                    ? cur.flags.filter((id) => id !== activeTask.id)
                                    : [...cur.flags, activeTask.id],
                                }
                              : null,
                          )
                      : undefined
                  }
                  onAttempt={(res) => handleAttempt(activeTask, res)}
                  onOpenRule={(rk) => setActiveRuleKey(rk)}
                  nextLabel={activeVariant ? `Задание ${deckPos + 2}` : "Следующая карточка"}
                  onNext={endless || deckPos < deck.length - 1 ? () => flipDeck(1) : undefined}
                />
            </TaskDeck>
          )}

          {page === "progress" && (
            <DailyGoal {...goal} custom={dailyTarget !== null} />
          )}
          {page === "progress" && (
            <ProgressView
              tasks={tasks}
              solved={solved}
              attempts={attempts}
              mistakes={mistakes}
              bookmarks={bookmarks}
              onPracticeNumber={(n) => openNumber(n, "russian")}
            />
          )}
        </div>
      </main>

      <RuleModal
        rule={activeRuleKey ? rulesMap[activeRuleKey] || null : null}
        onClose={() => setActiveRuleKey(null)}
        onOpenTheory={(slug) => {
          setSelectedTheorySlug(slug);
          go("theory", SUBJECTS[1]);
          if (!theoryArticles.length) loadTheory().then(setTheoryArticles).catch(() => {});
        }}
      />
    </div>
  );
}
