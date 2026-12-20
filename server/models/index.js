import mongoose from 'mongoose';
import { mistakeReasons } from '../../shared/mistake-reasons.js';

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
  sessionVersion: { type: Number, default: 0 },
  inviteCode: { type: String, unique: true, sparse: true },
  invitedBy: { ...ref('User'), index: true },
  inviteQualifiedAt: Date,
  // Цель в тестовых баллах ЕГЭ (0–100), показывается на шкале порогов
  targetScore: { type: Number, min: 0, max: 100, default: null },
}, opts);

const TaskSchema = new Schema({
  subject: { type: String, default: 'russian', index: true },
  n: { type: Number, required: true, index: true },
  type: { type: String, default: '' },
  difficulty: { type: Number, default: 1, min: 1, max: 3 },
  instruction: { type: String, default: '' },
  body: { type: String, default: '' },
  passage: ref('Passage'),
  matching: {
    leftTitle: String, rightTitle: String,
    left: [String], right: [String],
  },
  answer: { type: String, default: '' },
  answerType: { type: String, enum: ['digits', 'sequence', 'word', 'essay', 'integer', 'decimal', 'formula', 'code', 'stdout', 'text'], default: 'digits' },
  solutions: [{
    method: { type: String, enum: ['analytic', 'graph', 'code', 'enumerate', 'visual', 'table'], default: 'analytic' },
    title: { type: String, default: '' },
    body: { type: String, default: '' },
    code: { type: String, default: '' },
    answer: { type: String, default: '' },
  }],
  tools: [String],
  rubric: { type: Schema.Types.Mixed },
  examPolicy: { type: Schema.Types.Mixed },
  hints: [String],
  explanation: { type: String, default: '' },
  rules: [String],
  subjectPack: { type: Schema.Types.Mixed, default: {} },
  assets: { type: Schema.Types.Mixed, default: {} },
  runtime: { type: Schema.Types.Mixed, default: null },
  render: { type: Schema.Types.Mixed, default: null },
  meta: { type: Schema.Types.Mixed, default: {} },
  author: ref('User'),
  visibility: { type: String, enum: VIS, default: 'public' },
  source: { type: String, default: '' },
  seedKey: { type: String, index: true, sparse: true },
  importKey: { type: String, unique: true, sparse: true },
  stats: { attempts: { type: Number, default: 0 }, correct: { type: Number, default: 0 } },
}, opts);
TaskSchema.index({ subject: 1, n: 1, visibility: 1, difficulty: 1 });

// Статистика решений для контента из репозитория (у таких заданий нет документа в БД)
const TaskStatSchema = new Schema({
  task: { type: Schema.Types.ObjectId, required: true, unique: true },
  attempts: { type: Number, default: 0 },
  correct: { type: Number, default: 0 },
}, { timestamps: true });

const PassageSchema = new Schema({
  subject: { type: String, default: 'russian' },
  title: { type: String, default: '' },
  body: { type: String, required: true },
  source: { type: String, default: '' },
  author: ref('User'),
  seedKey: String,
}, opts);

const VariantSchema = new Schema({
  subject: { type: String, default: 'russian', index: true },
  title: { type: String, required: true, maxlength: 200 },
  description: { type: String, default: '' },
  kind: { type: String, enum: ['exam', 'training'], default: 'exam' },
  n: Number, // для тренировок по одному номеру
  difficulty: Number,
  tasks: [ref('Task')],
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
  task: ref('Task'),
  n: Number,
  answer: { type: String, default: '' },
  state: { type: Schema.Types.Mixed, default: {} },
  solutionMethod: { type: String, default: '' },
  checkedAt: Date,
  secondsSpent: { type: Number, min: 0 },
  checked: { type: Boolean, default: false },
  correct: { type: Boolean, default: false },
  pending: { type: Boolean, default: false },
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
  endless: Number,
  mode: { type: String, enum: ['diagnostic', 'mini', 'speed', 'exam-practice'] },
  items: [AttemptItemSchema],
  events: [{ type: { type: String }, task: ref('Task'), n: Number, data: Schema.Types.Mixed, at: { type: Date, default: Date.now } }],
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
AttemptSchema.index({ guestKey: 1, user: 1 });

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
  link: { type: String, unique: true, sparse: true },
  deadline: Date,
  settings: {
    allowHints: { type: Boolean, default: true },
    allowRules: { type: Boolean, default: true },
    showTable: { type: String, enum: ['none', 'scores', 'full'], default: 'scores' },
    anonymize: { type: Boolean, default: false },
    showAnswers: { type: String, enum: ['after_finish', 'after_deadline', 'never'], default: 'after_finish' },
  },
}, opts);

const AnnouncementSchema = new Schema({
  klass: ref('Class'),
  teacher: ref('User'),
  title: { type: String, maxlength: 140 },
  text: { type: String, required: true, maxlength: 2000 },
}, opts);
AnnouncementSchema.index({ klass: 1, createdAt: -1 });

const MistakeSchema = new Schema({
  user: ref('User'),
  task: ref('Task'),
  n: Number,
  wrongCount: { type: Number, default: 1 },
  streak: { type: Number, default: 0 },
  resolved: { type: Boolean, default: false },
  lastAnswer: String,
  reason: { type: String, enum: mistakeReasons },
  lastWrongAt: Date,
  reviewStage: { type: Number, min: 0, max: 5 },
  nextReviewAt: Date,
}, opts);
MistakeSchema.index({ user: 1, task: 1 }, { unique: true });

const TheorySchema = new Schema({
  subject: { type: String, default: 'russian' },
  slug: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  n: [Number],
  summary: { type: String, default: '' },
  body: { type: String, default: '' },
  author: ref('User'),
  visibility: { type: String, enum: VIS, default: 'public' },
  official: { type: Boolean, default: false },
  forkedFrom: String,
}, opts);

const ReportSchema = new Schema({
  kind: { type: String, enum: ['task', 'theory', 'other'], default: 'task' },
  task: ref('Task'),
  theory: String,
  user: ref('User'),
  recipient: ref('User'),
  message: { type: String, required: true, maxlength: 3000 },
  status: { type: String, enum: ['open', 'working', 'resolved', 'rejected'], default: 'open' },
  reason: String,
  updates: [{ by: ref('User'), status: String, at: Date }],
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

const LearningPrefsSchema = new Schema({
  user: { type: Schema.Types.ObjectId, required: true, unique: true },
  onboarding: { grade: String, target: Number, date: String, weekly: Number, weak: Number },
  guide: { done: Boolean, completed: Boolean, step: Number, at: Date },
  plan: { time: Number, goal: Number, term: Number },
}, { ...opts });

export const User = model('User', UserSchema);
export const Task = model('Task', TaskSchema);
export const TaskStat = model('TaskStat', TaskStatSchema);
export const Passage = model('Passage', PassageSchema);
export const Variant = model('Variant', VariantSchema);
const SavedTaskSchema = new Schema({
  owner: { type: String, required: true },
  task: ref('Task'),
}, { ...opts });
SavedTaskSchema.index({ owner: 1, task: 1 }, { unique: true });
export const SavedTask = model('SavedTask', SavedTaskSchema);

export const Attempt = model('Attempt', AttemptSchema);
export const Klass = model('Class', ClassSchema);
export const Assignment = model('Assignment', AssignmentSchema);
export const Announcement = model('Announcement', AnnouncementSchema);
export const Mistake = model('Mistake', MistakeSchema);
export const Theory = model('Theory', TheorySchema);
export const Report = model('Report', ReportSchema);
export const Ticket = model('Ticket', TicketSchema);
export const News = model('News', NewsSchema);
export const Project = model('Project', ProjectSchema);
export const Setting = model('Setting', SettingSchema);
export const LearningPrefs = model('LearningPrefs', LearningPrefsSchema);

const QuizReviewSchema = new Schema({
  owner: { type: String, required: true },
  mode: { type: String, enum: ['drill', 'practice'], required: true },
  n: { type: Number, required: true },
  key: { type: String, required: true },
}, opts);
QuizReviewSchema.index({ owner: 1, mode: 1, n: 1, key: 1 }, { unique: true });
export const QuizReview = model('QuizReview', QuizReviewSchema);

const DrillStatSchema = new Schema({
  user: ref('User'),
  cat: { type: String, required: true, index: true },
  answered: { type: Number, default: 0 },
  correct: { type: Number, default: 0 },
  streak: { type: Number, default: 0 },
  bestStreak: { type: Number, default: 0 },
  lastDay: { type: String, default: '' },
}, { ...opts });
DrillStatSchema.index({ user: 1, cat: 1 }, { unique: true });
export const DrillStat = model('DrillStat', DrillStatSchema);

const PracticeStatSchema = new Schema({
  user: ref('User'),
  n: { type: Number, required: true, index: true },
  answered: { type: Number, default: 0 },
  correct: { type: Number, default: 0 },
}, { ...opts });
PracticeStatSchema.index({ user: 1, n: 1 }, { unique: true });
export const PracticeStat = model('PracticeStat', PracticeStatSchema);
export const isId = (v) => Types.ObjectId.isValid(String(v || ''));

const ActivityLogSchema = new Schema({
  actor: ref('User'),
  action: { type: String, required: true },
  details: Schema.Types.Mixed,
}, { timestamps: true });
ActivityLogSchema.index({ createdAt: -1 });
export const ActivityLog = model('ActivityLog', ActivityLogSchema);

const StudyEventSchema = new Schema({
  visitor: { type: String, required: true },
  event: { type: String, required: true },
  cohort: String,
  day: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, expires: 90 * 86400 },
});
StudyEventSchema.index({ visitor: 1, event: 1, day: 1, cohort: 1 }, { unique: true });
StudyEventSchema.index({ day: 1, event: 1 });
export const StudyEvent = model('StudyEvent', StudyEventSchema);
