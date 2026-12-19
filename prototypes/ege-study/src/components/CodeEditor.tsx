import { useEffect, useRef, useState } from "react";
import { FileCode2, Play, RotateCcw, Square } from "lucide-react";
import { Button as Action } from "@ui-sdk/react/button";
import { GlassButton } from "@/components/liquid-glass";

export const PYTHON_STARTER =
  "# Сумма чисел от 1 до 10\nnumbers = range(1, 11)\nresult = sum(numbers)\nprint(result)";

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

export function CodeEditor({
  code,
  setCode,
  starter = PYTHON_STARTER,
  embedded = false,
}: {
  code: string;
  setCode: (value: string) => void;
  starter?: string;
  embedded?: boolean;
}) {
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
    <section
      aria-label="Рабочая область Python"
      className={embedded ? "code-embedded min-w-0" : "panel min-w-0"}
      data-no-swipe
    >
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
          <FileCode2 className="size-4 text-muted" /> main.py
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
        <div className={`relative flex min-w-0 bg-canvas ${embedded ? "h-56 sm:h-72" : "h-80"}`}>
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
                  className={`max-h-52 overflow-auto break-words whitespace-pre-wrap font-mono text-sm ${error ? "text-[#ffb7c2]" : "text-mint"}`}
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
          <span className="size-1.5 rounded-full bg-mint" /> Python 3 (Pyodide · в браузере)
        </span>
        <kbd className="rounded border border-line px-1.5 py-0.5 font-mono">Ctrl / ⌘ + Enter</kbd>
      </div>
    </section>
  );
}
