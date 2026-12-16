import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { catalogTheory } from './catalog.js';
import { russian } from '../../shared/subjects/russian.js';

const templateCandidates = [
  new URL('../../dist/client/index.html', import.meta.url),
  new URL('../../public/index.html', import.meta.url),
];
const template = templateCandidates.map((url) => fileURLToPath(url)).find((file) => existsSync(file));
const htmlTemplate = template ? readFileSync(template, 'utf8') : '<!doctype html><html><head><title>ruEGE</title></head><body><div id="app" class="ege-root"></div></body></html>';
const site = new URL(process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${process.env.PORT || 3000}`).origin;
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const absolute = (path) => site + path;
const homepage = {
  title: 'Готовься к ЕГЭ по русскому без хаоса',
  summary: 'Бесплатные задания, короткие конспекты и пробные варианты ЕГЭ по русскому языку.',
  links: [['/trainer', 'Начать бесплатно'], ['/diagnostic', 'Пройти диагностику'], ['/train', 'Тренировки по номерам'], ['/theory', 'Теория'], ['/variants', 'Пробные варианты'], ['/essay', 'Конструктор сочинения']],
};
const pages = new Map([
  ['/', homepage],
  ['/train', { title: 'Задания ЕГЭ по русскому языку', summary: 'Выберите номер, повторите правило и решите подборку заданий.',
    links: russian.tasks.map(({ n, title }) => ['/train/' + n, `№${n}. ${title}`]) }],
  ['/theory', { title: 'Теория ЕГЭ по русскому языку', summary: 'Конспекты по орфографии, пунктуации, анализу текста и сочинению.',
    links: catalogTheory.map((article) => ['/theory/' + article.slug, article.title]) }],
  ['/variants', { title: 'Пробные варианты ЕГЭ по русскому языку', summary: 'Полные пробники, тренировочные варианты и короткие работы с таймером.',
    links: [['/train', 'Тренировки по номерам'], ['/exam-prep', 'Как распределить время']] }],
  ['/essay', { title: 'Конструктор сочинения ЕГЭ', summary: 'Подготовьте план сочинения, прокомментируйте позицию автора и проверьте черновик по чек-листу.',
    links: [['/theory/zadanie-27', 'Правила для задания 27'], ['/train/27', 'Задание 27']] }],
  ['/exam-prep', { title: 'Как подготовиться ко дню ЕГЭ', summary: 'Памятки по распределению времени, проверке ответов и подготовке к экзамену.',
    links: [['/variants', 'Потренироваться на пробнике'], ['/essay', 'Проверить сочинение']] }],
]);
for (const { n, title } of russian.tasks) {
  pages.set('/train/' + n, {
    title: `Задание ${n} ЕГЭ по русскому — ${title}`,
    summary: `Тренировка задания ${n}: ${title.toLowerCase()}. Подборка по сложности и типу задания.`,
    links: [[`/theory/zadanie-${n}`, 'Теория к заданию'], [`/theory-test?n=${n}`, 'Проверить теорию'], [`/bank?n=${n}`, 'Задания в банке']],
  });
}
for (const article of catalogTheory) {
  const clean = article.body.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  const paragraphs = clean.split('\n').map((line) => line.replace(/^\s*[#>*-]+\s*/, '').replace(/[*_`]/g, '').trim()).filter(Boolean).slice(0, 7);
  pages.set('/theory/' + article.slug, {
    title: article.title + ' — теория ЕГЭ',
    summary: (article.summary || paragraphs.find((line) => line.length > 35) || homepage.summary).slice(0, 170),
    paragraphs,
    links: (article.n || []).map((n) => ['/train/' + n, 'Тренировать задание ' + n]),
  });
}
const loadable = /^(?:\/(?:subjects|login|register|trainer|grades|theory-test|quick-notes|bank|skills|diagnostic|study-plan|forecast|bookmarks|search|history|topic-stats|notifications|invite|achievements|data-export|my-reports|mistakes|me|classes|teacher|news|support|donate|projects|admin)(?:\/[^/]+){0,3}|\/(?:v|solve|join|students)\/[^/]+|\/results\/(?:variant|assignment)\/[^/]+|\/(?:drill|practice)(?:\/[^/]+)?|\/theory\/[^/]+(?:\/edit)?)$/;
const nav = (entries) => entries.map(([path, text]) => `<li><a href="${escape(path)}">${escape(text)}</a></li>`).join('');

export function seoPage(path) {
  const normalized = path === '/' ? '/' : path.replace(/\/$/, '');
  const entry = pages.get(normalized);
  if (!entry) {
    return { status: loadable.test(normalized) || ['/onboarding'].includes(normalized) ? 200 : 404,
      html: htmlTemplate.replace('</head>', '<meta name="robots" content="noindex,follow"></head>') };
  }
  const title = entry.title + ' · ruEGE';
  const canonical = absolute(normalized);
  const schema = JSON.stringify({ '@context': 'https://schema.org', '@type': normalized === '/' ? 'WebSite' : 'WebPage',
    name: title, url: canonical, description: entry.summary, inLanguage: 'ru' }).replaceAll('<', '\\u003c');
  const meta = `<link rel="canonical" href="${escape(canonical)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(entry.summary)}">
<meta property="og:url" content="${escape(canonical)}">
<script type="application/ld+json">${schema}</script>`;
  const content = `<main id="outlet" tabindex="-1" class="outlet"><nav aria-label="Хлебные крошки"><a href="/">Главная</a>${normalized !== '/' ? ' / ' + escape(entry.title) : ''}</nav>
<h1>${escape(entry.title)}</h1><p>${escape(entry.summary)}</p>
${(entry.paragraphs || []).map((paragraph) => '<p>' + escape(paragraph) + '</p>').join('')}
<ul>${nav(entry.links)}</ul></main>`;
  return { status: 200, html: htmlTemplate.replace(/<title>[^<]*<\/title>/, () => '<title>' + escape(title) + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${escape(entry.summary)}">`)
    .replace('</head>', () => meta + '\n</head>')
    .replace('<div id="app" class="ege-root"></div>', () => `<div id="app" class="ege-root">${content}</div>`) };
}

export const robots = () => `User-agent: *\nDisallow: /api/\nDisallow: /admin\nDisallow: /solve/\nSitemap: ${absolute('/sitemap.xml')}\n`;
export const sitemap = () => '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + [...pages.keys()].map((path) =>
    '<url><loc>' + escape(absolute(path)) + '</loc></url>').join('') + '</urlset>';
