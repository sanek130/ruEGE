export interface LegacyPageModule {
  [key: string]: unknown;
}

export interface LegacyLoader {
  load: () => Promise<LegacyPageModule>;
  name: string;
}

const page = (load: () => Promise<LegacyPageModule>, name: string): LegacyLoader => ({ load, name });

export const legacyPages = {
  trainer: page(() => import('../../../public/js/pages/trainer.js') as Promise<LegacyPageModule>, 'page'),
  grades: page(() => import('../../../public/js/pages/grades.js') as Promise<LegacyPageModule>, 'page'),
  essay: page(() => import('../../../public/js/pages/essay-workspace.js') as Promise<LegacyPageModule>, 'page'),
  examPrep: page(() => import('../../../public/js/pages/exam-prep.js') as Promise<LegacyPageModule>, 'page'),
  skills: page(() => import('../../../public/js/pages/study-insights.js') as Promise<LegacyPageModule>, 'skills'),
  diagnostic: page(() => import('../../../public/js/pages/study-insights.js') as Promise<LegacyPageModule>, 'diagnostic'),
  studyPlan: page(() => import('../../../public/js/pages/study-insights.js') as Promise<LegacyPageModule>, 'studyPlan'),
  forecast: page(() => import('../../../public/js/pages/study-insights.js') as Promise<LegacyPageModule>, 'forecast'),
  bookmarks: page(() => import('../../../public/js/pages/bookmarks.js') as Promise<LegacyPageModule>, 'page'),
  search: page(() => import('../../../public/js/pages/site-search.js') as Promise<LegacyPageModule>, 'page'),
  history: page(() => import('../../../public/js/pages/study-history.js') as Promise<LegacyPageModule>, 'page'),
  topicStats: page(() => import('../../../public/js/pages/topic-stats.js') as Promise<LegacyPageModule>, 'page'),
  notifications: page(() => import('../../../public/js/pages/study-notifications.js') as Promise<LegacyPageModule>, 'page'),
  invite: page(() => import('../../../public/js/pages/account-tools.js') as Promise<LegacyPageModule>, 'invites'),
  achievements: page(() => import('../../../public/js/pages/account-tools.js') as Promise<LegacyPageModule>, 'achievements'),
  dataExport: page(() => import('../../../public/js/pages/account-tools.js') as Promise<LegacyPageModule>, 'dataExport'),
  myReports: page(() => import('../../../public/js/pages/account-tools.js') as Promise<LegacyPageModule>, 'reports'),
  theoryTest: page(() => import('../../../public/js/pages/quick-theory.js') as Promise<LegacyPageModule>, 'tests'),
  quickNotes: page(() => import('../../../public/js/pages/quick-theory.js') as Promise<LegacyPageModule>, 'notes'),
  bank: page(() => import('../../../public/js/pages/bank.js') as Promise<LegacyPageModule>, 'page'),
  solve: page(() => import('../../../public/js/pages/solve.js') as Promise<LegacyPageModule>, 'page'),
  drill: page(() => import('../../../public/js/pages/drill.js') as Promise<LegacyPageModule>, 'index'),
  practice: page(() => import('../../../public/js/pages/practice.js') as Promise<LegacyPageModule>, 'index'),
  mistakes: page(() => import('../../../public/js/pages/stats.js') as Promise<LegacyPageModule>, 'mistakes'),
  me: page(() => import('../../../public/js/pages/stats.js') as Promise<LegacyPageModule>, 'me'),
  student: page(() => import('../../../public/js/pages/stats.js') as Promise<LegacyPageModule>, 'student'),
  classes: page(() => import('../../../public/js/pages/classes.js') as Promise<LegacyPageModule>, 'list'),
  classDetail: page(() => import('../../../public/js/pages/classes.js') as Promise<LegacyPageModule>, 'detail'),
  join: page(() => import('../../../public/js/pages/classes.js') as Promise<LegacyPageModule>, 'join'),
  assignmentResults: page(() => import('../../../public/js/pages/classes.js') as Promise<LegacyPageModule>, 'assignmentResults'),
  work: page(() => import('../../../public/js/pages/work.js') as Promise<LegacyPageModule>, 'link'),
  teacher: page(() => import('../../../public/js/pages/teacher.js') as Promise<LegacyPageModule>, 'cabinet'),
  teacherTaskNew: page(() => import('../../../public/js/pages/editor.js') as Promise<LegacyPageModule>, 'task'),
  teacherTask: page(() => import('../../../public/js/pages/editor.js') as Promise<LegacyPageModule>, 'task'),
  teacherVariantNew: page(() => import('../../../public/js/pages/editor.js') as Promise<LegacyPageModule>, 'variant'),
  teacherVariant: page(() => import('../../../public/js/pages/editor.js') as Promise<LegacyPageModule>, 'variant'),
  theoryEditNew: page(() => import('../../../public/js/pages/theory.js') as Promise<LegacyPageModule>, 'edit'),
  theoryEdit: page(() => import('../../../public/js/pages/theory.js') as Promise<LegacyPageModule>, 'edit'),
  onboarding: page(() => import('../../../public/js/pages/onboarding.js') as Promise<LegacyPageModule>, 'page'),
  guide: page(() => import('../../../public/js/pages/guide.js') as Promise<LegacyPageModule>, 'page'),
  admin: page(() => import('../../../public/js/pages/admin.js') as Promise<LegacyPageModule>, 'page'),
} satisfies Record<string, LegacyLoader>;
