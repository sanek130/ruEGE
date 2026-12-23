import { marked } from 'marked';
import DOMPurify from 'dompurify';
import '../lib/katex-math';

marked.setOptions({ gfm: true, breaks: true });

// Формулы выносим из исходника до marked (иначе $ и \ сломают разметку),
// после sanitize подставляем <katex-math> — его апгрейдит custom element
// (client/src/lib/katex-math.ts), KaTeX грузится лениво только при наличии формул.

const token = (i: number) => `KMATHZXQ${i}WV`;

function extractMath(text: string) {
  const store: string[] = [];
  const display: boolean[] = [];
  const put = (tex: string, disp: boolean) => {
    store.push(tex);
    display.push(disp);
    return token(store.length - 1);
  };
  let s = String(text);
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_m, t: string) => put(t, true));
  s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_m, t: string) => put(t, true));
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_m, t: string) => put(t, false));
  s = s.replace(/(?<![\w$])\$([^$\n]+?)\$(?![\w$])/g, (_m, t: string) => put(t, false));
  return { text: s, store, display };
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const escapeAttr = escapeHtml;

export function markdownToHtml(text = '') {
  const { text: src, store, display } = extractMath(text);
  let html = marked.parse(src, { async: false }) as string;
  html = DOMPurify.sanitize(html, { ADD_ATTR: ['target'] });
  if (store.length) {
    html = html.replace(/KMATHZXQ(\d+)WV/g, (_m, i: string) => {
      const n = Number(i);
      const tex = store[n] ?? '';
      return `<katex-math data-tex="${escapeAttr(tex)}" data-display="${display[n] ? '1' : '0'}">${escapeHtml(tex)}</katex-math>`;
    });
  }
  return html;
}
