import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { connectDB } from './db.js';
import { sameOriginWrite } from './lib/request-origin.js';
import { loadUser } from './lib/auth.js';
import authRoutes from './routes/auth.js';
import taskRoutes from './routes/tasks.js';
import variantRoutes from './routes/variants.js';
import attemptRoutes from './routes/attempts.js';
import classRoutes from './routes/classes.js';
import statsRoutes from './routes/stats.js';
import theoryRoutes from './routes/theory.js';
import drillRoutes from './routes/drill.js';
import practiceRoutes from './routes/practice.js';
import accountTools from './routes/account-tools.js';
import adminTools from './routes/admin-tools.js';
import analytics from './routes/analytics.js';
import contentRoutes, { publicMeta } from './routes/content.js';
import { robots, seoPage, sitemap } from './lib/seo.js';
import { seedIfEmpty } from './seed/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const app = express();
app.set('trust proxy', 1);
let dbState = 'connecting';

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      frameAncestors: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/healthz', (req, res) => {
  const ok = dbState !== 'error';
  res.status(ok ? 200 : 503).json({ ok, db: dbState });
});

const api = express.Router();
api.use(sameOriginWrite);
api.get('/meta', publicMeta);
api.use(loadUser);
api.use('/auth', authRoutes);
api.use('/account-tools', accountTools);
api.use('/admin-tools', adminTools);
api.use('/analytics', analytics);
api.use('/tasks', taskRoutes);
api.use('/variants', variantRoutes);
api.use('/attempts', attemptRoutes);
api.use('/classes', classRoutes);
api.use('/stats', statsRoutes);
api.use('/theory', theoryRoutes);
api.use('/drill', drillRoutes);
api.use('/practice', practiceRoutes);
api.use('/', contentRoutes);
api.use((req, res) => res.status(404).json({ error: 'Не найдено' }));
app.use('/api', api);

// Без хешированных имён файлов долгий max-age приводил к тому, что после
// деплоя пользователи видели старый JS/CSS до ручной очистки кеша. max-age=0
// + ETag: браузер перепроверяет каждый файл и получает 304, если он не менялся.
const stat = (p) => express.static(p, { maxAge: 0 });
app.use('/shared', stat(path.join(root, 'shared')));
app.get('/vendor/marked.js', (req, res) => res.sendFile(path.join(root, 'node_modules/marked/lib/marked.esm.js')));
app.get('/vendor/purify.js', (req, res) => res.sendFile(path.join(root, 'node_modules/dompurify/dist/purify.es.mjs')));
app.get('/vendor/katex.mjs', (req, res) => res.sendFile(path.join(root, 'node_modules/katex/dist/katex.mjs')));
app.get('/vendor/katex.min.css', (req, res) => res.sendFile(path.join(root, 'node_modules/katex/dist/katex.min.css')));
app.use('/vendor/fonts', express.static(path.join(root, 'node_modules/katex/dist/fonts'), { maxAge: 0 }));
app.get('/index.html', (req, res) => res.redirect(301, '/'));
const clientDist = path.join(root, 'dist', 'client');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist, { index: false, maxAge: 0 }));
}
app.use(express.static(path.join(root, 'public'), { index: false, maxAge: 0 }));
app.get('/robots.txt', (req, res) => res.type('text/plain').send(robots()));
app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(sitemap()));
app.get('*', (req, res) => {
  const page = seoPage(req.path);
  // HTML не кэшируем: иначе после деплоя браузер может показать старую
  // оболочку со ссылками на уже изменившиеся модули.
  res.set('Cache-Control', 'no-cache');
  res.status(page.status).type('html').send(page.html);
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || (err.name === 'ValidationError' || err.name === 'CastError' ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Ошибка сервера, попробуйте ещё раз' : err.message });
});

const PORT = Number(process.env.PORT) || 3000;
// Слушаем порт сразу: healthcheck Render не должен ждать MongoDB/seed.
// База подключается фоново; API-запросы, которым нужны данные, дождутся соединения через mongoose buffer.
app.listen(PORT, () => console.log(`ruEGE: http://localhost:${PORT}`));
connectDB()
  .then(() => (process.env.SEED_ON_START === '0' ? null : seedIfEmpty()))
  .then(() => { dbState = 'ready'; console.log('[db] ready'); })
  .catch((e) => { dbState = 'error'; console.error(e); });
