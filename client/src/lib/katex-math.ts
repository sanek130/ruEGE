// Ленивый рендер KaTeX через custom element <katex-math>.
// markdown.ts подставляет <katex-math data-tex="..." data-display="0|1">raw</katex-math>
// вместо формул; элемент подгружает katex и css только когда формула реально есть на странице.

let cssRequested = false;

function ensureCss() {
  if (cssRequested || typeof document === 'undefined') return;
  cssRequested = true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/vendor/katex.min.css';
  document.head.appendChild(link);
}

function render(el: HTMLElement) {
  const tex = el.getAttribute('data-tex') || '';
  const display = el.getAttribute('data-display') === '1';
  if (!tex) return;
  import('katex')
    .then((mod) => {
      const katex = mod.default;
      ensureCss();
      el.innerHTML = katex.renderToString(tex, { throwOnError: false, displayMode: display });
      el.classList.add('katex-ready');
    })
    .catch(() => {
      el.textContent = tex;
    });
}

if (typeof customElements !== 'undefined' && !customElements.get('katex-math')) {
  customElements.define(
    'katex-math',
    class extends HTMLElement {
      connectedCallback() {
        render(this);
      }
    },
  );
}
