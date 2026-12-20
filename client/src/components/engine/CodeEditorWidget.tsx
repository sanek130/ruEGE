// client/src/components/engine/CodeEditorWidget.tsx
// Редактор кода + панель тестов (информатика 13–27, математика опционально).
// Статус: ДОПИСАНО — API-вызовы через lib/runtime-api.ts, логирование code_run,
// анимация результатов тестов. Код пока <textarea>; замена на CodeMirror 6 помечена ниже.
//
// TODO для слабой модели (оставшиеся):
//   1. Заменить <textarea> на CodeMirror 6 или Monaco с подсветкой Python
//      Пакет: @codemirror/lang-python или monaco-editor/react
//   2. В examMode ограничить поле ввода (только ответ) по конфигурации задания

import React, { useState, useCallback, useEffect } from 'react';
import { runCode, logStudyEvent } from '../../lib/runtime-api';

interface TestCase {
  id: string;
  stdin?: string;
  expectedStdout?: string; // undefined/null в examMode скрытых тестах
  hidden?: boolean;
}

export interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  timeMs: number;
  passedTests: { id: string; passed: boolean | null; actual?: string; expected?: string; hidden?: boolean }[];
}

interface Props {
  taskId: string;
  language: 'python' | 'pascal' | 'kumir';
  starter: string;        // шаблон кода
  tests: TestCase[];
  examMode: boolean;
  maxRuns?: number | null; // null = безлимит
  onAnswerChange?: (stdout: string) => void; // для answerInput
}

const DRAFT_KEY = (taskId: string) => `code_draft_${taskId}`;

export function CodeEditorWidget({
  taskId, language, starter, tests, examMode, maxRuns = null, onAnswerChange
}: Props) {
  // Восстановить черновик из localStorage
  const [code, setCode] = useState<string>(() => {
    try { return localStorage.getItem(DRAFT_KEY(taskId)) || starter; }
    catch { return starter; }
  });

  const [stdin, setStdin] = useState(tests[0]?.stdin || '');
  const [result, setResult] = useState<(RunResult & { runId?: string }) | null>(null);
  const [running, setRunning] = useState(false);
  const [runsLeft, setRunsLeft] = useState<number | null>(maxRuns);
  const [error, setError] = useState<string | null>(null);

  // Автосохранение черновика (localStorage; серверный draft — см. runtime-api при надобности)
  useEffect(() => {
    const timer = setTimeout(() => {
      try { localStorage.setItem(DRAFT_KEY(taskId), code); }
      catch { /* quota */ }
      // TODO: если появится endpoint автосохранения — POST /api/tasks/${taskId}/draft { code }
    }, 500);
    return () => clearTimeout(timer);
  }, [code, taskId]);

  const handleRun = useCallback(async () => {
    if (running) return;
    if (runsLeft !== null && runsLeft <= 0) {
      setError('Лимит запусков исчерпан для этого задания.');
      return;
    }

    setRunning(true);
    setError(null);

    try {
      const data = await runCode({
        taskId,
        lang: language === 'python' ? 'python' : 'sympy', // TODO: pascal/kumir после появления образов
        code,
        stdin,
        examMode,
        // В examMode скрытые тесты прогоняет сервер, клиент видит только статус 🔒
        tests,
      });
      setResult(data);

      if (runsLeft !== null) setRunsLeft((r) => (r !== null ? r - 1 : null));

      // Передаём stdout как ответ ученика
      onAnswerChange?.(data.stdout.trim());

      // Логируем запуск для учителя (не блокируем UI при ошибке)
      const passedCount = data.passedTests.filter((t) => t.passed === true).length;
      logStudyEvent({
        kind: 'code_run',
        taskId,
        runId: data.runId,
        passedCount,
        totalTests: data.passedTests.length,
        timeMs: data.timeMs,
        examMode,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }, [running, runsLeft, code, stdin, taskId, language, examMode, tests, onAnswerChange]);

  // Ctrl+Enter для запуска
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleRun();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleRun]);

  return (
    <div className="code-editor-widget">
      {/* ── Редактор ─────────────────────────────────────────────────────── */}
      <div className="code-editor-widget__editor-wrap">
        {/*
          TODO: заменить <textarea> на CodeMirror 6:
          import { EditorView, basicSetup } from 'codemirror';
          import { python } from '@codemirror/lang-python';

          Или Monaco:
          import Editor from '@monaco-editor/react';
          <Editor language="python" value={code} onChange={v => setCode(v || '')} ... />
        */}
        <textarea
          className="code-editor-widget__textarea"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          spellCheck={false}
          rows={16}
          aria-label="Редактор кода"
        />
      </div>

      {/* ── Панель управления ─────────────────────────────────────────────── */}
      <div className="code-editor-widget__toolbar">
        <button
          className="code-editor-widget__run-btn"
          onClick={handleRun}
          disabled={running || (runsLeft !== null && runsLeft <= 0)}
          aria-label="Запустить код (Ctrl+Enter)"
        >
          {running ? '⏳ Выполняется…' : '▶ Запустить'}
          <kbd className="code-editor-widget__shortcut">Ctrl+↵</kbd>
        </button>

        <button
          className="code-editor-widget__reset-btn"
          onClick={() => { setCode(starter); setResult(null); }}
          aria-label="Сбросить к шаблону"
        >
          ↺ Сбросить
        </button>

        {runsLeft !== null && (
          <span className="code-editor-widget__runs-left" aria-live="polite">
            Запусков осталось: <strong>{runsLeft}</strong>
          </span>
        )}
      </div>

      {/* ── Ввод stdin ────────────────────────────────────────────────────── */}
      {!examMode && (
        <div className="code-editor-widget__stdin-wrap">
          <label className="code-editor-widget__stdin-label">Ввод (stdin):</label>
          <textarea
            className="code-editor-widget__stdin"
            value={stdin}
            onChange={(e) => setStdin(e.target.value)}
            rows={3}
          />
        </div>
      )}

      {/* ── Ошибка ───────────────────────────────────────────────────────── */}
      {error && (
        <div className="code-editor-widget__error" role="alert">
          ⚠ {error}
        </div>
      )}

      {/* ── Результат ────────────────────────────────────────────────────── */}
      {result && (
        <div className="code-editor-widget__result">
          <div className="code-editor-widget__output">
            <span className="code-editor-widget__output-label">Вывод:</span>
            <pre className="code-editor-widget__stdout">{result.stdout || '(пусто)'}</pre>
            {result.stderr && (
              <pre className="code-editor-widget__stderr">{result.stderr}</pre>
            )}
            <div className="code-editor-widget__stats">
              {result.timeMs}ms · {result.exitCode !== 0 ? `код выхода ${result.exitCode}` : 'OK'}
            </div>
          </div>

          {/* ── Тесты ────────────────────────────────────────────────────── */}
          {result.passedTests.length > 0 && (
            <ol className="code-editor-widget__tests">
              {result.passedTests.map((t, i) => (
                <li
                  key={t.id}
                  className={`code-editor-widget__test ${
                    t.hidden ? 'test--hidden' :
                    t.passed === true ? 'test--pass' :
                    t.passed === false ? 'test--fail' : 'test--unknown'
                  }`}
                >
                  {/* CSS-анимация полоски задаётся в design-v2.css:
                      .test--pass::before { animation: slide-in-green 300ms ease-out } */}
                  <span className="test__badge">
                    {t.hidden ? '🔒' : t.passed ? '✓' : t.passed === false ? '✗' : '?'}
                  </span>
                  <span className="test__label">Тест {i + 1}{t.hidden ? ' (скрыт)' : ''}</span>
                  {!t.hidden && !examMode && t.passed === false && (
                    <details className="test__diff">
                      <summary>Разница</summary>
                      <div>Ожидалось: <code>{t.expected}</code></div>
                      <div>Получено: <code>{t.actual}</code></div>
                    </details>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

export default CodeEditorWidget;