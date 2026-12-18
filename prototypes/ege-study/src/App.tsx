import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  House,
  Target,
  Files,
  Layers,
  BookOpen,
  Lightbulb,
  SquareTerminal,
  ChartNoAxesColumn,
  RotateCcw,
  Keyboard,
  ChevronsUpDown,
  PanelLeft,
  ChevronRight,
  X,
  ArrowRight,
  ArrowUpRight,
  Play,
  Square,
} from "lucide-react";
import { Button as Action } from "@ui-sdk/react/button";
import {
  GlassButton,
  GlassTabs,
  GlassSearch,
  GlassDropdownMenu,
  GlassDropdownMenuTrigger,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
} from "@/components/liquid-glass";

const Title = "h1",
  Heading = "h2";
const paths = {
  bolt: "m13 2-9 12h7l-1 8 10-12h-7l1-8Z",
  home: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  book: "M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 1 0 0 4h13M8 7h7M8 11h5",
  code: "m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18",
  chart: "M4 20h16M7 16v-4m5 4V7m5 9V4",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  diagonal: "M6 18 18 6M8 6h10v10",
  math: "M4 13h3l3 6 4-14h6M15 12l5 5m0-5-5 5",
  letters: "m2 19 6-14 6 14M4 15h8m5 4 3-8 3 8m-5-2h4",
  terminal: "m5 6 5 6-5 6m8 0h6",
  play: "m8 5 12 7-12 7z",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "m5 5 14 14M19 5 5 19",
  check: "m4 12 5 5L20 6",
  reset: "M4 11a8 8 0 1 1 2 6M4 5v6h6",
  chevron: "m9 5 7 7-7 7",
  file: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Zm0 0v6h6",
  layers: "m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5",
  target: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-5 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z",
  search: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.7 4.3L21 21",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2",
  bulb: "M9 18h6m-5 4h4m-2-20a6 6 0 0 0-4 10.5c1 .9 1 1.5 1 2.5h6c0-1 0-1.6 1-2.5A6 6 0 0 0 12 2Z",
} as const;

type IconName = keyof typeof paths;
function Icon({
  name,
  size = 20,
  className = "",
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === "bolt" || name === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

const subjects = [
  {
    id: "math",
    name: "Профильная математика",
    sidebar: "Профмат",
    icon: "math",
    description: "Профильный уровень",
    tasks: [
      {
        title: "Вычисления",
        prompt: "Найдите значение выражения 2³ · 5 − 14.",
        answer: "26",
        solution: "2³ = 8, затем 8 · 5 − 14 = 26.",
      },
      {
        title: "Уравнения",
        prompt: "Решите уравнение 5x − 7 = 18.",
        answer: "5",
        solution: "Перенесите −7 вправо: 5x = 25, откуда x = 5.",
      },
      {
        title: "Геометрия",
        prompt: "Катеты прямоугольного треугольника равны 6 и 8. Найдите гипотенузу.",
        answer: "10",
        solution: "По теореме Пифагора: √(36 + 64) = 10.",
      },
    ],
  },
  {
    id: "russian",
    name: "Русский язык",
    sidebar: "Русский язык",
    icon: "letters",
    description: "Орфография и пунктуация",
    tasks: [
      {
        title: "Орфоэпия",
        prompt:
          "В каком слове ударение падает на последний слог: звонит, торты, шарфы? Запишите слово.",
        answer: "звонит",
        solution: "Верно: звонИт, тОрты, шАрфы.",
      },
      {
        title: "Правописание",
        prompt: "Вставьте пропущенную букву: пр..красный.",
        answer: "е",
        solution: "Приставка пре- здесь близка по значению к слову «очень».",
      },
      {
        title: "Пунктуация",
        prompt: "Сколько запятых нужно поставить: «Когда стемнело мы вернулись домой»?",
        answer: "1",
        solution:
          "Запятая разделяет придаточное и главное предложения: «Когда стемнело, мы вернулись домой».",
      },
    ],
  },
  {
    id: "cs",
    name: "Информатика",
    sidebar: "Информатика",
    icon: "code",
    description: "Логика и Python",
    tasks: [
      {
        title: "Системы счисления",
        prompt: "Переведите двоичное число 10110 в десятичную систему.",
        answer: "22",
        solution: "16 + 4 + 2 = 22.",
      },
      {
        title: "Программирование",
        prompt: "Что выведет выражение print(sum(range(1, 5)))?",
        answer: "10",
        solution: "Верхняя граница range не включается: 1 + 2 + 3 + 4 = 10.",
      },
      {
        title: "Логика",
        prompt: "Каково значение A ∧ ¬B при A = 1 и B = 0? Запишите 0 или 1.",
        answer: "1",
        solution: "¬B = 1, поэтому A ∧ ¬B = 1.",
      },
    ],
  },
] as const;
type Subject = (typeof subjects)[number];
type Page =
  | "home"
  | "subjects"
  | "overview"
  | "practice"
  | "bank"
  | "variants"
  | "notes"
  | "theory"
  | "code"
  | "progress"
  | "mistakes";
const panel = "panel";
const totalTasks = subjects.reduce((total, subject) => total + subject.tasks.length, 0);
const starter =
  "# Сумма чисел от 1 до 10\nnumbers = range(1, 11)\nresult = sum(numbers)\nprint(result)";

function SubjectBadge({ subject }: { subject: Subject }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-control text-white">
      <Icon name={subject.icon} size={18} />
    </span>
  );
}

function SubjectCard({
  subject,
  solved,
  onClick,
  className,
}: {
  subject: Subject;
  solved: number;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Action className={`subject-card ${subject.id}${className ? ` ${className}` : ""}`} onClick={onClick}>
      <span className="flex items-start justify-between">
        <img alt="" src={`${import.meta.env.BASE_URL}symbol-${subjects.indexOf(subject)}.webp`} />
        <span className="open-arrow">
          <ArrowUpRight />
        </span>
      </span>
      <span className="subject-name">{subject.id === "math" ? "Математика" : subject.name}</span>
      <span className="subject-sub">
        {solved ? `Решено ${solved} из ${subject.tasks.length}` : subject.description}
      </span>
    </Action>
  );
}

function Landing({ onStart, onBank }: { onStart: () => void; onBank: () => void }) {
  const fallbackBook = `${import.meta.env.BASE_URL}book.webp`;
  return (
    <section className="hero">
      <img
        className="book"
        src={`${import.meta.env.BASE_URL}imports/ege3books-2.png`}
        style={{
          width: 786,
          maxWidth: "calc(100% - 20px)",
          margin: "40px 10px",
          boxShadow: "none",
          filter: "blur(2px)",
        }}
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
        <div className="hero-actions flex flex-wrap gap-2">
          <GlassButton size="lg" material="tinted" icon={<ArrowRight />} onClick={onStart}>
            Начать тренировку
          </GlassButton>
          <GlassButton size="lg" material="clear" onClick={onBank}>
            Банк заданий
          </GlassButton>
        </div>
      </div>
    </section>
  );
}

function SubjectTabs({ subject, change }: { subject: Subject; change: (item: Subject) => void }) {
  return (
    <div className="tabs">
      <GlassTabs
        aria-label="Предметы"
        value={subject.id}
        options={subjects.map((s) => ({ value: s.id, label: s.sidebar }))}
        onValueChange={(id) => change(subjects.find((s) => s.id === id)!)}
      />
    </div>
  );
}

const links = [
  ["home", "Главная", House],
  ["practice", "Тренажёр", Target],
  ["bank", "Банк заданий", Layers],
  ["variants", "Варианты", Files],
  ["notes", "Конспекты", BookOpen],
  ["theory", "Тренинг теории", Lightbulb],
  ["code", "Редактор кода", SquareTerminal],
  ["progress", "Статистика", ChartNoAxesColumn],
  ["mistakes", "Ошибки", RotateCcw],
] as const;
const searchLayers = subjects.map((s) => ({
  value: s.id,
  label: s.sidebar,
  icon: <Icon name={s.icon} />,
  items: s.tasks.map((task, i) => ({
    value: String(i),
    label: task.title,
    description: s.name,
    keywords: [task.prompt, s.name, String(i + 1)],
  })),
}));
type Attempt = { key: string; correct: boolean; time: number };
function TaskBank({
  subject,
  solved,
  mistakes,
  onlyMistakes,
  query,
  setQuery,
  onSelect,
}: {
  subject: Subject;
  solved: string[];
  mistakes: string[];
  onlyMistakes: boolean;
  query: string;
  setQuery: (value: string) => void;
  onSelect: (index: number) => void;
}) {
  const [filter, setFilter] = useState("all");
  const [topic, setTopic] = useState("");
  const [compact, setCompact] = useState(false);
  const tasks = subject.tasks.map((task, index) => ({
    ...task,
    index,
    key: `${subject.id}-${index}`,
  }));
  const search = query.trim().toLocaleLowerCase("ru");
  const visible = tasks.filter(
    (task) =>
      (!onlyMistakes || mistakes.includes(task.key)) &&
      (filter !== "new" || !solved.includes(task.key)) &&
      (filter !== "wrong" || mistakes.includes(task.key)) &&
      (!topic || task.title === topic) &&
      (!search ||
        `${task.index + 1} ${task.title} ${task.prompt}`.toLocaleLowerCase("ru").includes(search)),
  );
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[auto_minmax(0,1fr)]">
      <aside className={`${panel} p-4 lg:w-52`}>
        <Heading className="font-semibold">Темы</Heading>
        <div className="mt-2">
          {[{ title: "Все темы" }, ...tasks].map((task, i) => (
            <Action
              type="button"
              key={task.title}
              aria-pressed={topic === (i ? task.title : "")}
              className={`block min-h-10 w-full rounded-xl px-2 text-left text-sm ${topic === (i ? task.title : "") ? "bg-white/10" : "text-muted hover:bg-white/5"}`}
              onClick={() => setTopic(i ? task.title : "")}
            >
              {task.title}
            </Action>
          ))}
        </div>
      </aside>
      <div className="min-w-0 space-y-4">
        <label className={`flex min-h-12 items-center gap-3 px-4 ${panel}`}>
          <Icon name="search" size={17} className="text-muted" />
          <input
            aria-label="Поиск по заданиям"
            placeholder="Тема, номер или фрагмент условия"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-h-10 min-w-0 flex-1 rounded bg-transparent text-sm placeholder:text-muted"
          />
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
        <p className="text-sm text-muted">Найдено: {visible.length}</p>
        {!visible.length && (
          <p className={`${panel} p-5 text-sm text-muted`}>
            {onlyMistakes && !mistakes.length
              ? "Нет ошибок на разбор."
              : "Нет заданий по этим фильтрам."}
          </p>
        )}
        {visible.map((task) => (
          <article
            key={task.key}
            className={`${panel} flex flex-wrap items-center justify-between gap-3 p-5`}
          >
            <div className="min-w-0 flex-1 basis-52">
              <p className="font-mono text-xs text-muted">
                ЗАДАНИЕ {String(task.index + 1).padStart(2, "0")}
                {mistakes.includes(task.key)
                  ? " · НА РАЗБОР"
                  : solved.includes(task.key)
                    ? " · РЕШЕНО"
                    : ""}
              </p>
              <Heading className="mt-1 text-xl font-medium">{task.title}</Heading>
              {!compact && <p className="mt-2 text-sm text-muted">{task.prompt}</p>}
            </div>
            <GlassButton onClick={() => onSelect(task.index)} icon={<ArrowRight />}>
              Решить
            </GlassButton>
          </article>
        ))}
      </div>
    </div>
  );
}

function Progress({
  solved,
  attempts,
  mistakes,
}: {
  solved: string[];
  attempts: Attempt[];
  mistakes: string[];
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
          { label: "Ошибок на разбор", value: mistakes.length },
        ].map((metric) => (
          <article key={metric.label} className={`${panel} p-5`}>
            <p className="text-sm text-muted">{metric.label}</p>
            <p className="mt-2 text-3xl font-semibold tabular-nums">{metric.value}</p>
          </article>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={`${panel} p-5 sm:p-6`}>
          <Heading className="mb-4 text-lg font-medium">По предметам</Heading>
          <div className="mb-6 flex items-baseline gap-2">
            <strong className="text-4xl font-semibold">
              {solved.length}
              <span className="text-2xl text-muted"> / {totalTasks}</span>
            </strong>
            <span className="text-sm text-muted">решено</span>
          </div>
          <div className="space-y-4">
            {subjects.map((subject) => {
              const count = solved.filter((key) => key.startsWith(`${subject.id}-`)).length;
              return (
                <div key={subject.id}>
                  <div className="mb-2 flex justify-between gap-3 text-sm">
                    <span>{subject.name}</span>
                    <span className="text-muted">
                      {count} / {subject.tasks.length}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={subject.name}
                    aria-valuenow={count}
                    aria-valuemin={0}
                    aria-valuemax={subject.tasks.length}
                    className="h-1.5 overflow-hidden rounded-full bg-line"
                  >
                    <div
                      className="h-full rounded-full bg-mint transition-[width]"
                      style={{ width: `${(100 * count) / subject.tasks.length}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        <section className={`${panel} p-5 sm:p-6`}>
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
    </div>
  );
}

const pythonWorker = `
let runtime;
self.onmessage = async ({data}) => {
  try {
    if (!runtime) {
      importScripts('https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js');
      runtime = await loadPyodide();
    }
    const output = [];
    const inputs = data.input ? data.input.split(/\\r?\\n/) : [];
    runtime.setStdin({stdin: () => inputs.shift() ?? null});
    runtime.setStdout({batched: line => { if (output.length < 500) output.push(line.slice(0, 2000)); }});
    runtime.setStderr({batched: line => { if (output.length < 500) output.push(line.slice(0, 2000)); }});
    const globals = runtime.toPy({});
    try {
      await runtime.runPythonAsync(data.code, {globals, filename: 'main.py'});
      self.postMessage({output: output.join('\\n') || 'Программа завершилась без вывода.'});
    } catch (error) {
      self.postMessage({output: [...output, String(error)].join('\\n'), error: true});
    } finally { globals.destroy(); }
  } catch {
    self.postMessage({output: 'Не удалось загрузить Python. Проверьте подключение к интернету и повторите запуск.', error: true});
  }
};`;
const runnerFrame = `<script>
const url = URL.createObjectURL(new Blob([${JSON.stringify(pythonWorker)}], {type:'text/javascript'}));
let worker;
function stop(){ worker?.terminate(); worker = undefined; }
window.addEventListener('message', ({source,data}) => {
  if (source !== parent || !data || data.channel !== 'ege-python') return;
  if (data.stop) {stop(); return;}
  const id = data.id;
  if (!worker) worker = new Worker(url);
  worker.onmessage = ({data}) => parent.postMessage({...data, channel:'ege-python',id}, '*');
  worker.onerror = () => { stop(); parent.postMessage({channel:'ege-python',id,error:true,output:'Не удалось запустить Python в этом браузере.'}, '*'); };
  worker.postMessage({code:data.code,input:data.input});
});
parent.postMessage({channel:'ege-python',ready:true}, '*');
</script>`;

function CodeEditor({ code, setCode }: { code: string; setCode: (value: string) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const lineNumbers = useRef<HTMLDivElement>(null);
  const request = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState("");
  const [error, setError] = useState(false);
  const [input, setInput] = useState("");
  const [consoleTab, setConsoleTab] = useState<"output" | "input">("output");
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || event.data?.channel !== "ege-python")
        return;
      if (event.data.ready) {
        setReady(true);
        return;
      }
      if (event.data.id !== request.current) return;
      window.clearTimeout(timer.current);
      setRunning(false);
      setOutput(event.data.output);
      setError(Boolean(event.data.error));
    }
    window.addEventListener("message", receive);
    return () => {
      window.removeEventListener("message", receive);
      window.clearTimeout(timer.current);
    };
  }, []);
  function stop(message = "Выполнение остановлено.") {
    request.current++;
    frame.current?.contentWindow?.postMessage({ channel: "ege-python", stop: true }, "*");
    window.clearTimeout(timer.current);
    setRunning(false);
    setOutput(message);
  }
  function run() {
    if (!code.trim()) return;
    setConsoleTab("output");
    setRunning(true);
    setError(false);
    setOutput("Запуск Python…");
    frame.current?.contentWindow?.postMessage(
      { channel: "ege-python", id: ++request.current, code, input },
      "*",
    );
    timer.current = window.setTimeout(() => stop("Превышено время ожидания (30 секунд)."), 30000);
  }
  return (
    <section aria-label="Рабочая область Python" className={`${panel} min-w-0`}>
      <iframe
        className="hidden"
        aria-hidden="true"
        title="Изолированная среда Python"
        sandbox="allow-scripts"
        ref={frame}
        srcDoc={runnerFrame}
        onLoad={() => setReady(true)}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line px-3 py-2.5 sm:px-4">
        <span className="flex min-h-10 items-center gap-2 px-2 font-mono text-sm text-[#dedede]">
          <Icon name="file" size={16} className="text-muted" /> main.py
        </span>
        <div className="flex items-center gap-2">
          <GlassButton
            aria-label="Вернуть пример кода"
            icon={<RotateCcw />}
            className="w-10 !px-0"
            onClick={() => {
              setCode(starter);
              if (running) stop("");
              else setOutput("");
            }}
          />
          <GlassButton
            material="tinted"
            className="w-10 !px-0"
            aria-label={running ? "Остановить" : "Запустить"}
            icon={running ? <Square /> : <Play />}
            disabled={!running && (!ready || !code.trim())}
            onClick={running ? () => stop() : run}
          />
        </div>
      </div>
      <div className="grid md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className={`relative flex min-w-0 bg-canvas h-80`}>
          <div
            ref={lineNumbers}
            aria-hidden="true"
            className="w-11 shrink-0 overflow-hidden border-r border-white/[.045] py-4 text-right font-mono text-xs leading-6 text-muted"
          >
            {code.split("\n").map((_, i) => (
              <div className="pr-3" key={i}>
                {i + 1}
              </div>
            ))}
          </div>
          <textarea
            aria-label="Код Python"
            wrap="off"
            spellCheck={false}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onScroll={(event) => {
              if (lineNumbers.current)
                lineNumbers.current.scrollTop = event.currentTarget.scrollTop;
            }}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && ready && !running) {
                event.preventDefault();
                run();
              }
            }}
            className="h-full min-w-0 flex-1 resize-none overflow-auto px-4 py-4 font-mono text-sm leading-6 text-[#dfebe3] focus-visible:outline-offset-[-3px]"
          />
        </div>
        <div className="min-w-0 border-t border-line md:border-t-0 md:border-l">
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-4">
            {(
              [
                { id: "output", label: "Вывод" },
                { id: "input", label: "Входные данные" },
              ] as const
            ).map((tab) => (
              <Action
                key={tab.id}
                onClick={() => setConsoleTab(tab.id)}
                aria-pressed={consoleTab === tab.id}
                className={`min-h-10 border-b px-1 text-sm ${consoleTab === tab.id ? "border-[#d5d5d5] text-white" : "border-transparent text-muted hover:text-white"}`}
              >
                {tab.label}
              </Action>
            ))}
          </div>
          {consoleTab === "input" ? (
            <div className="p-3">
              <textarea
                rows={6}
                className="block w-full resize-y rounded-lg border border-line bg-canvas p-2.5 font-mono text-sm text-white placeholder:text-muted"
                aria-label="Входные данные, по одному значению на строку"
                placeholder="Одно значение на строку"
                value={input}
                onChange={(event) => setInput(event.target.value)}
              />
            </div>
          ) : (
            <div aria-live="polite" className="min-h-18 px-4 pt-3 pb-4">
              {output ? (
                <pre
                  className={`max-h-52 overflow-auto whitespace-pre-wrap break-words font-mono text-sm ${error ? "text-[#ffb7c2]" : "text-mint"}`}
                >
                  {output}
                </pre>
              ) : (
                <p className="text-sm text-muted">Результат появится после запуска.</p>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-xs text-muted">
        <span className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-mint" /> Python 3
        </span>
        <kbd className="rounded border border-line px-1.5 py-0.5 font-mono">Ctrl / ⌘ + Enter</kbd>
      </div>
    </section>
  );
}

function Practice({
  subject,
  index,
  setIndex,
  onSubject,
  solved,
  onAttempt,
  onCode,
  deadline,
}: {
  subject: Subject;
  index: number;
  setIndex: (value: number) => void;
  onSubject: (value: Subject) => void;
  solved: string[];
  onAttempt: (key: string, correct: boolean) => void;
  onCode: () => void;
  deadline: number | null;
}) {
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<"correct" | "incorrect" | "solution" | "">("");
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);
  const seconds = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;
  const task = subject.tasks[index];
  const key = `${subject.id}-${index}`;
  function check(event: FormEvent) {
    event.preventDefault();
    if (deadline && Date.now() >= deadline) return;
    const correct = answer.trim().toLowerCase() === task.answer;
    onAttempt(key, correct);
    setFeedback(correct ? "correct" : "incorrect");
  }
  function choose(num: number) {
    setIndex(num);
    setAnswer("");
    setFeedback("");
  }
  return (
    <div className="space-y-5">
      <SubjectTabs subject={subject} change={onSubject} />
      <section className={`${panel} p-5 sm:p-7`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SubjectBadge subject={subject} />
            <Heading className="text-xl font-semibold">{subject.name}</Heading>
          </div>
          <div className="flex gap-2" aria-label="Номера заданий">
            {subject.tasks.map((item, num) => (
              <Action
                key={item.title}
                aria-label={`Задание ${num + 1}${solved.includes(`${subject.id}-${num}`) ? ", решено" : ""}`}
                aria-pressed={index === num}
                onClick={() => choose(num)}
                className={`grid size-10 place-items-center rounded-xl border text-sm ${index === num ? "border-white/40 bg-control" : "border-line text-muted hover:bg-white/8"}`}
              >
                {solved.includes(`${subject.id}-${num}`) ? (
                  <Icon name="check" size={17} className="text-mint" />
                ) : (
                  num + 1
                )}
              </Action>
            ))}
          </div>
        </div>
        <div className="mt-6 rounded-2xl border border-line bg-canvas p-5 sm:p-6">
          <div className="flex flex-wrap justify-between gap-2 text-sm text-muted">
            <p>
              Задание {index + 1} из {subject.tasks.length}
            </p>
            {seconds !== null && (
              <span className="flex items-center gap-2 font-mono">
                <Icon name="clock" size={15} />
                {seconds === 0
                  ? "Время вышло"
                  : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`}
              </span>
            )}
          </div>
          <h3 className="mt-2 text-2xl font-semibold">{task.title}</h3>
          <p className="mt-3 leading-relaxed text-muted">{task.prompt}</p>
          <form onSubmit={check} className="mt-6 flex flex-wrap items-end gap-2">
            <label className="flex w-full max-w-xs flex-col gap-2 text-sm">
              Ответ
              <input
                required
                value={answer}
                onChange={(event) => {
                  setAnswer(event.target.value);
                  setFeedback("");
                }}
                className="min-h-10 rounded-2xl border border-line bg-surface px-4"
                placeholder="Введите ответ"
              />
            </label>
            <GlassButton material="tinted" disabled={seconds === 0} type="submit">
              Проверить
            </GlassButton>
            <GlassButton
              onClick={() => {
                if (index < subject.tasks.length - 1 && feedback === "correct") choose(index + 1);
                else setFeedback("solution");
              }}
            >
              {index < subject.tasks.length - 1 && feedback === "correct"
                ? "Следующее задание"
                : "Показать разбор"}
            </GlassButton>
            {subject.id === "cs" && (
              <GlassButton onClick={onCode} icon={<SquareTerminal />} iconPosition="start">
                Редактор кода
              </GlassButton>
            )}
          </form>
          <div aria-live="polite">
            {feedback && (
              <p
                className={`mt-4 text-sm leading-relaxed ${feedback === "incorrect" ? "text-[#ffb6c2]" : "text-[#a8ecdc]"}`}
              >
                {feedback === "correct"
                  ? `Верно. ${task.solution}`
                  : feedback === "incorrect"
                    ? "Пока неверно. Попробуйте ещё раз или откройте разбор."
                    : task.solution}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [subject, setSubject] = useState<Subject>(subjects[0]);
  const [solved, setSolved] = useState<string[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [notes, setNotes] = useState<Partial<Record<Subject["id"], string>>>({});
  const [query, setQuery] = useState("");
  const [deadline, setDeadline] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);
  const [taskIndex, setTaskIndex] = useState<Record<Subject["id"], number>>({
    math: 0,
    russian: 0,
    cs: 0,
  });
  const [code, setCode] = useState(starter);
  const [returnToTask, setReturnToTask] = useState(false);
  const [menu, setMenu] = useState(false);
  const content = useRef<HTMLElement>(null);
  function go(next: Page, selected?: Subject, index?: number) {
    if (selected) setSubject(selected);
    if (next !== "practice" && next !== "code") setDeadline(null);
    if (next !== "bank" && next !== "mistakes") setQuery("");
    if (index !== undefined) {
      setTaskIndex((items) => ({ ...items, [selected?.id ?? subject.id]: index }));
      setRevision((value) => value + 1);
    }
    setReturnToTask(page === "practice" && next === "code");
    setPage(next);
    setMenu(false);
    requestAnimationFrame(() => {
      content.current?.scrollTo(0, 0);
      content.current?.focus({ preventScroll: true });
    });
  }
  function start(index?: number, minutes?: number) {
    if (minutes || index !== undefined) setDeadline(minutes ? Date.now() + minutes * 60000 : null);
    go("practice", undefined, index);
  }
  function record(key: string, correct: boolean) {
    setAttempts((items) => [...items, { key, correct, time: Date.now() }]);
    if (correct) setSolved((items) => (items.includes(key) ? items : [...items, key]));
    setMistakes((items) =>
      correct
        ? items.filter((item) => item !== key)
        : items.includes(key)
          ? items
          : [...items, key],
    );
  }
  const [collapsed, setCollapsed] = useState(false);
  const [help, setHelp] = useState(false);
  const searchBox = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (help) dialog.current?.showModal();
  }, [help]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.key === "Escape") setMenu(false);
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
        e.preventDefault();
        setMenu(false);
        searchBox.current?.querySelector("input")?.focus();
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const title =
    page === "overview"
      ? subject.name
      : page === "subjects"
        ? "Предметы"
        : links.find(([id]) => id === page)?.[1];
  const renderLinks = (items: readonly (typeof links)[number][]) =>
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
  return (
    <div className={`shell ${collapsed ? "small" : ""} ${menu ? "expanded" : ""}`}>
      {menu && <div className="veil" onClick={() => setMenu(false)} />}
      <aside className="rail">
        <Action className="brand" aria-label="ruEGE — главная" onClick={() => go("home")}>
          <svg viewBox="0 0 36 36" aria-hidden="true">
            <path fill="#2961d1" d="M2 22 18 30 34 22v5L18 35 2 27Z" />
            <path fill="#538cff" d="M2 14 18 22 34 14v5L18 27 2 19Z" />
            <path fill="#91bcff" d="m1 10 17-9 17 9-17 9Z" />
          </svg>
          <span style={{ fontFamily: "\"Phudu\"", fontStyle: "normal", fontWeight: 700 }}>ruEGE</span>
        </Action>
        <nav aria-label="Навигация">
          {renderLinks(links.slice(0, 1))}
          <p>Подготовка</p>
          {renderLinks(links.slice(1, 7))}
          <p>Результаты</p>
          {renderLinks(links.slice(7))}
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
              <span style={{ backgroundImage: "linear-gradient(130deg, rgb(125, 203, 245), rgb(0, 10, 0))" }} className="avatar">А</span>
              <span>Александр</span>
              <ChevronsUpDown />
            </GlassDropdownMenuTrigger>
            <GlassDropdownMenuContent side="top" align="start">
              <GlassDropdownMenuItem onSelect={() => go("progress")}>
                Моя статистика
              </GlassDropdownMenuItem>
              <GlassDropdownMenuItem onSelect={() => go("mistakes")}>
                Разбор ошибок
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
            label="Найти тему"
            placeholder="Найти тему"
            layers={searchLayers}
            material="tinted"
            tempo="quick"
            className="w-full"
            empty="Ничего не найдено"
            onAction={(item, layer) => {
              setDeadline(null);
              go(
                "practice",
                subjects.find((s) => s.id === layer.value),
                Number(item.value),
              );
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
        <p>
          Поиск темы <kbd>Ctrl / ⌘ K</kbd>
        </p>
        <p>
          Проверить ответ <kbd>Enter</kbd>
        </p>
        <p>
          Запустить Python <kbd>Ctrl / ⌘ Enter</kbd>
        </p>
      </dialog>
      <main ref={content} tabIndex={-1} className="workspace">
        <div key={page} className="page animate-arrive">
          {page === "home" ? (
            <Landing onStart={() => go("practice")} onBank={() => go("bank")} />
          ) : (
            <div className="page-top">
              <Title>{title}</Title>
              {page === "code" && returnToTask && (
                <GlassButton onClick={() => go("practice")}>Вернуться к заданию</GlassButton>
              )}
              {page === "progress" && <span className="text-muted">За текущую сессию</span>}
            </div>
          )}
          {(page === "home" || page === "subjects") && (
            <section className="catalog">
              {page === "home" && <Heading>Предметы</Heading>}
              <div className="subject-grid">
                {subjects.map((item) => (
                  <SubjectCard
                    key={item.id}
                    subject={item}
                    className={
                      page === "home"
                        ? item.id === "math"
                          ? "bg-black! [filter:none] [box-shadow:rgba(0,0,0,0.25)_0px_4px_4px_75px]"
                          : "bg-black!"
                        : undefined
                    }
                    solved={solved.filter((key) => key.startsWith(`${item.id}-`)).length}
                    onClick={() => go("overview", item)}
                  />
                ))}
              </div>
            </section>
          )}
          {page === "home" && (
            <section className="quick">
              <Heading>Быстрый старт</Heading>
              <div className="shortcuts">
                {(
                  [
                    ["practice", "Тренажёр", Target],
                    ["variants", "Пробный вариант", Files],
                    ["mistakes", "Работа над ошибками", RotateCcw],
                  ] as const
                ).map(([id, label, Glyph]) => (
                  <Action
                    key={id}
                    className={id === "mistakes" ? "font-[Habibi,'Noto_Serif',serif]" : undefined}
                    onClick={() => go(id)}
                  >
                    <Glyph />
                    {label}
                    <ChevronRight />
                  </Action>
                ))}
              </div>
            </section>
          )}
          {(["overview", "bank", "variants", "notes", "theory", "mistakes"] as Page[]).includes(
            page,
          ) && <SubjectTabs subject={subject} change={setSubject} />}
          {page === "overview" && (
            <div className="space-y-4">
              <section className={`${panel} p-5 sm:p-6`}>
                <Heading className="mb-4 flex items-center gap-2 text-xl font-medium">
                  <Icon name="target" /> Тренировка
                </Heading>
                <div className="flex flex-wrap gap-2">
                  <GlassButton
                    material="tinted"
                    onClick={() => start()}
                    icon={<Play />}
                    iconPosition="start"
                  >
                    {attempts.length ? "Продолжить решение" : "Начать тренировку"}
                  </GlassButton>
                  <GlassButton
                    onClick={() => start(0, 5)}
                    icon={<Icon name="clock" />}
                    iconPosition="start"
                  >
                    5 минут
                  </GlassButton>
                  <GlassButton
                    onClick={() => start(0, 15)}
                    icon={<Icon name="clock" />}
                    iconPosition="start"
                  >
                    15 минут
                  </GlassButton>
                  <GlassButton onClick={() => go("bank")}>По номерам</GlassButton>
                </div>
              </section>
              <section className={`${panel} p-5 sm:p-6`}>
                <Heading className="mb-4 flex items-center gap-2 text-xl font-medium">
                  <Icon name="layers" /> Банк заданий
                </Heading>
                <div className="flex flex-wrap gap-2">
                  <GlassButton onClick={() => go("bank")}>Открыть банк</GlassButton>
                  <GlassButton onClick={() => go("variants")}>Пробные варианты</GlassButton>
                  <GlassButton onClick={() => go("mistakes")}>Ошибки</GlassButton>
                  {subject.id === "cs" && (
                    <GlassButton
                      onClick={() => go("code")}
                      icon={<SquareTerminal />}
                      iconPosition="start"
                    >
                      Python
                    </GlassButton>
                  )}
                </div>
              </section>
              <section className={`${panel} p-5 sm:p-6`}>
                <Heading className="mb-4 text-xl font-medium">По номерам</Heading>
                <div className="flex flex-wrap gap-2">
                  {subject.tasks.map((task, index) => (
                    <GlassButton key={task.title} onClick={() => start(index)}>
                      <span className="font-mono text-xs text-muted">0{index + 1}</span>
                      {task.title}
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
              solved={solved}
              mistakes={mistakes}
              onlyMistakes={page === "mistakes"}
              query={query}
              setQuery={setQuery}
              onSelect={(index) => start(index)}
            />
          )}
          {page === "variants" && (
            <section
              className={`${panel} flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6`}
            >
              <div>
                <Heading className="text-xl font-medium">Пробный набор</Heading>
                <p className="mt-2 text-sm text-muted">{subject.tasks.length} задания · 15 минут</p>
              </div>
              <GlassButton material="tinted" onClick={() => start(0, 15)} icon={<ArrowRight />}>
                Начать вариант
              </GlassButton>
            </section>
          )}
          {page === "notes" && (
            <section className={`${panel} p-5 sm:p-6`}>
              <label className="block text-lg font-medium">
                Заметки по предмету
                <textarea
                  placeholder="Запишите правило или способ решения"
                  value={notes[subject.id] ?? ""}
                  onChange={(event) =>
                    setNotes((previous) => ({ ...previous, [subject.id]: event.target.value }))
                  }
                  className="mt-3 block min-h-48 w-full rounded-xl border border-line bg-canvas p-4 text-sm font-normal placeholder:text-muted"
                />
              </label>
              <p className="mt-3 text-sm text-muted">Только в текущей сессии.</p>
            </section>
          )}
          {page === "theory" && (
            <div className="space-y-3">
              {subject.tasks.map((task, index) => (
                <details key={task.title} className={`${panel} px-5`}>
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-2 font-medium">
                    {task.title}
                    <Icon name="chevron" size={16} />
                  </summary>
                  <p className="border-t border-line pt-4 text-sm text-muted">{task.solution}</p>
                  <GlassButton className="my-4" onClick={() => start(index)}>
                    Решить задание
                  </GlassButton>
                </details>
              ))}
            </div>
          )}
          {page === "code" && <CodeEditor code={code} setCode={setCode} />}
          {page === "practice" && (
            <Practice
              key={`${subject.id}-${revision}`}
              subject={subject}
              index={taskIndex[subject.id]}
              setIndex={(value) => setTaskIndex((items) => ({ ...items, [subject.id]: value }))}
              onSubject={(value) => {
                setDeadline(null);
                setSubject(value);
              }}
              solved={solved}
              onAttempt={record}
              onCode={() => go("code")}
              deadline={deadline}
            />
          )}
          {page === "progress" && (
            <Progress solved={solved} attempts={attempts} mistakes={mistakes} />
          )}
        </div>
      </main>
    </div>
  );
}
