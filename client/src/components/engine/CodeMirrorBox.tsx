import { useEffect, useRef, useState } from 'react';
import type { EditorView } from '@codemirror/view';

// Обёртка CodeMirror 6: ленивая загрузка (динамический import), тёмная тема
// в стиле приложения, Ctrl/Cmd+Enter = запуск через onRun.

interface Props {
  value: string;
  onChange: (value: string) => void;
  onRun?: () => void;
  placeholder?: string;
  ariaLabel?: string;
  minHeight?: number;
}

export function CodeMirrorBox({ value, onChange, onRun, placeholder, ariaLabel, minHeight = 200 }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onRunRef = useRef(onRun);
  onRunRef.current = onRun;
  const valueRef = useRef(value);
  valueRef.current = value;
  const placeholderRef = useRef(placeholder);
  placeholderRef.current = placeholder;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let dead = false;
    let view: EditorView | null = null;
    (async () => {
      try {
        const [{ EditorView: EV, basicSetup }, { python }, { keymap, placeholder: ph }] = await Promise.all([
          import('codemirror'),
          import('@codemirror/lang-python'),
          import('@codemirror/view'),
        ]);
        if (dead || !hostRef.current) return;
        const extensions = [
          basicSetup,
          python(),
          EV.lineWrapping,
          ph(placeholderRef.current || ''),
          keymap.of([
            {
              key: 'Ctrl-Enter',
              run: () => {
                onRunRef.current?.();
                return true;
              },
            },
            {
              key: 'Mod-Enter',
              run: () => {
                onRunRef.current?.();
                return true;
              },
            },
          ]),
          EV.theme(
            {
              '&': { backgroundColor: '#0d0f16', color: '#dfe3ec' },
              '.cm-content': {
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                fontSize: '13px',
                padding: '10px 4px',
                caretColor: '#8FB6FF',
              },
              '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#8FB6FF' },
              '.cm-gutters': { backgroundColor: '#10131c', color: '#5b6272', border: 'none' },
              '.cm-activeLine': { backgroundColor: 'rgba(43,106,217,0.10)' },
              '.cm-activeLineGutter': { backgroundColor: 'rgba(43,106,217,0.16)' },
              '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
                backgroundColor: 'rgba(43,106,217,0.35) !important',
              },
              '.cm-placeholder': { color: '#5b6272' },
            },
            { dark: true },
          ),
          EV.updateListener.of((u) => {
            if (u.docChanged) onChangeRef.current(u.state.doc.toString());
          }),
        ];
        view = new EV({
          doc: valueRef.current,
          extensions,
          parent: hostRef.current,
        });
        viewRef.current = view;
      } catch {
        if (!dead) setFailed(true);
      }
    })();
    return () => {
      dead = true;
      view?.destroy();
      viewRef.current = null;
    };
  }, []);

  // внешние изменения value (сброс к шаблону, восстановление черновика)
  useEffect(() => {
    const v = viewRef.current;
    if (!v) return;
    const cur = v.state.doc.toString();
    if (cur !== value) {
      v.dispatch({ changes: { from: 0, to: cur.length, insert: value } });
    }
  }, [value]);

  if (failed) {
    return (
      <textarea
        className="code-editor"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        aria-label={ariaLabel || 'Код'}
        style={{ minHeight }}
      />
    );
  }

  return (
    <div
      ref={hostRef}
      className="cm-box"
      style={{ minHeight }}
      role="textbox"
      aria-label={ariaLabel || 'Код'}
      aria-multiline="true"
    />
  );
}

export default CodeMirrorBox;
