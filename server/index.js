import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { connectDB } from './db.js';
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
import contentRoutes from './routes/content.js';
import { seedIfEmpty } from './seed/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const app = express();
app.set('trust proxy', 1);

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

app.get('/healthz', (req, res) => res.json({ ok: true }));

const api = express.Router();
api.use(loadUser);
api.use('/auth', authRoutes);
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

const stat = (p) => express.static(p, { maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 });
app.use('/shared', stat(path.join(root, 'shared')));
app.get('/vendor/marked.js', (req, res) => res.sendFile(path.join(root, 'node_modules/marked/lib/marked.esm.js')));
app.get('/vendor/purify.js', (req, res) => res.sendFile(path.join(root, 'node_modules/dompurify/dist/purify.es.mjs')));
app.use(stat(path.join(root, 'public')));
app.get('*', (req, res) => res.sendFile(path.join(root, 'public/index.html')));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || (err.name === 'ValidationError' || err.name === 'CastError' ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Ошибка сервера, попробуйте ещё раз' : err.message });
});

const PORT = Number(process.env.PORT) || 3000;
connectDB()
  .then(() => (process.env.SEED_ON_START === '0' ? null : seedIfEmpty()))
  .then(() => app.listen(PORT, () => console.log(`ruEGE: http://localhost:${PORT}`)))
  .catch((e) => { console.error(e); process.exit(1); });
