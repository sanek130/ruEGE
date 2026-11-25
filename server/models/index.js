import mongoose from 'mongoose';

const { Schema, model, Types } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name });
const opts = { timestamps: true };
const VIS = ['public', 'unlisted', 'private'];

const UserSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  name: { type: String, default: '', trim: true, maxlength: 120 },
  role: { type: String, enum: ['student', 'teacher', 'admin'], default: 'student' },
  streak: { current: { type: Number, default: 0 }, best: { type: Number, default: 0 }, lastDay: { type: String, default: '' } },
  lastSeen: Date,
}, opts);

// Задания, тексты и варианты ruEGE (official) больше не хранятся в базе:
// они лежат в репозитории GitHub (папка content/) и отдаются через server/lib/content.js.
// В VariantSchema остаются только ссылки на id заданий; для вариантов из контента id — строки вида 't4-1'.

const VariantSchema = new Schema({
  subject: { type: String, default: 'russian', index: true },
  title: { type: String, required: true, maxlength: 200 },
  description: { type: String, default: '' },
  kind: { type: String, enum: ['exam', 'training'], default: 'exam' },
  n: Number, // для тренировок по одному номеру
  difficulty: Number,
  tasks: [{ type: Schema.Types.Mixed }], // ObjectId (свои задания) или seedKey строка (контент с GitHub)
  author: ref('User'),
  visibility: { type: String, enum: VIS, default: 'public' },
  official: { type: Boolean, default: false },
  code: { type: String, unique: true, index: true },
  settings: {
    timeLimit: { type: Number, default: 0 }, // минуты, 0 — без ограничения
    allowHints: { type: Boolean, default: true },
    allowRules: { type: Boolean, default: true },
    showTable: { type: Boolean, default: true },
  },
  seedKey: String,
  attemptsCount: { type: Number, default: 0 },
}, opts);

const AttemptItemSchema = new Schema({
  task: { type: Schema.Types.Mixed }, // ObjectId своей задачи или seedKey задания из контента GitHub
  n: Number,
  answer: { type: String, default: '' },
  state: { type: Schema.Types.Mixed, default: {} },
  checked: { type: Boolean, default: false },
  correct: { type: Boolean, default: false },
  score: { type: Number, default: 0 },
  max: { type: Number, default: 1 },
  hints: [Number],
  rules: [String],
  essay: { type: Schema.Types.Mixed }, // {К1: 1, ...} оценки за сочинение
}, { _id: false });

const AttemptSchema = new Schema({
  user: ref('User'),
  guestKey: { type: String, index: true },
  subject: { type: String, default: 'russian' },
  variant: ref('Variant'),
  assignment: ref('Assignment'),
  kind: { type: String, enum: ['exam', 'training', 'mistakes'], default: 'exam' },
  title: String,
  items: [AttemptItemSchema],
  events: [{ type: { type: String }, task: Schema.Types.Mixed, n: Number, data: Schema.Types.Mixed, at: { type: Date, default: Date.now } }],
  status: { type: String, enum: ['active', 'finished'], default: 'active', index: true },
  primary: { type: Number, default: 0 },
  secondary: { type: Number, default: 0 },
  maxPrimary: { type: Number, default: 0 },
  fullExam: { type: Boolean, default: false },
  settings: { timeLimit: Number, allowHints: Boolean, allowRules: Boolean, showAnswers: Boolean },
  startedAt: { type: Date, default: Date.now },
  finishedAt: Date,
}, opts);
AttemptSchema.index({ user: 1, status: 1, updatedAt: -1 });
AttemptSchema.index({ assignment: 1 });
AttemptSchema.index({ variant: 1, status: 1 });

const ClassSchema = new Schema({
  name: { type: String, required: true, maxlength: 120 },
  subject: { type: String, default: 'russian' },
  teacher: ref('User'),
  code: { type: String, unique: true },
  students: [ref('User')],
}, opts);

const AssignmentSchema = new Schema({
  class: ref('Class'),
  variant: ref('Variant'),
  teacher: ref('User'),
  title: String,
  deadline: Date,
  settings: {
    allowHints: { type: Boolean, default: true },
    allowRules: { type: Boolean, default: true },
    showTable: { type: String, enum: ['none', 'scores', 'full'], default: 'scores' },
    anonymize: { type: Boolean, default: false },
    showAnswers: { type: String, enum: ['after_finish', 'after_deadline', 'never'], default: 'after_finish' },
  },
}, opts);

const MistakeSchema = new Schema({
  user: ref('User'),
  task: { type: Schema.Types.Mixed }, // ObjectId или seedKey задания из контента
  n: Number,
  wrongCount: { type: Number, default: 1 },
  streak: { type: Number, default: 0 },
  resolved: { type: Boolean, default: false },
  lastAnswer: String,
}, opts);
MistakeSchema.index({ user: 1, task: 1 }, { unique: true });

// Теория ruEGE хранится в репозитории GitHub (content/theory.js). В базе — только
// авторские статьи учителей (наследие прежней версии; общая теория больше не пишется в БД).
const TheorySchema = new Schema({
  subject: { type: String, default: 'russian' },
  slug: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  n: [Number],
  summary: { type: String, default: '' },
  body: { type: String, default: '' },
  author: ref('User'),
  visibility: { type: String, enum: VIS, default: 'public' },
  official: { type: Boolean, default: false }, // всегда false: официальная теория теперь в content/
  forkedFrom: String,
}, opts);

const ReportSchema = new Schema({
  kind: { type: String, enum: ['task', 'theory', 'other'], default: 'task' },
  task: { type: Schema.Types.Mixed }, // ObjectId или seedKey
  theory: String,
  user: ref('User'),
  recipient: ref('User'),
  message: { type: String, required: true, maxlength: 3000 },
  status: { type: String, enum: ['open', 'resolved', 'rejected'], default: 'open' },
  reply: String,
}, opts);

const TicketSchema = new Schema({
  user: ref('User'),
  email: String,
  topic: String,
  message: { type: String, required: true, maxlength: 5000 },
  status: { type: String, enum: ['open', 'answered', 'closed'], default: 'open' },
  reply: String,
}, opts);

const NewsSchema = new Schema({
  title: { type: String, required: true },
  body: { type: String, default: '' },
  tag: { type: String, default: 'Новости' },
  pinned: { type: Boolean, default: false },
  author: ref('User'),
  seedKey: String,
}, opts);

const ProjectSchema = new Schema({
  title: String, description: String, url: String, tag: String, order: { type: Number, default: 0 }, seedKey: String,
}, opts);

const SettingSchema = new Schema({ key: { type: String, unique: true }, value: Schema.Types.Mixed }, opts);

export const User = model('User', UserSchema);
// Task и Passage удалены из БД — см. server/lib/content.js (данные на GitHub)
export const Variant = model('Variant', VariantSchema);
export const Attempt = model('Attempt', AttemptSchema);
export const Klass = model('Class', ClassSchema);
export const Assignment = model('Assignment', AssignmentSchema);
export const Mistake = model('Mistake', MistakeSchema);
export const Theory = model('Theory', TheorySchema);
export const Report = model('Report', ReportSchema);
export const Ticket = model('Ticket', TicketSchema);
export const News = model('News', NewsSchema);
export const Project = model('Project', ProjectSchema);
export const Setting = model('Setting', SettingSchema);
export const isId = (v) => Types.ObjectId.isValid(String(v || ''));
