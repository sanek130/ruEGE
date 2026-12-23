import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { LegacyPage } from './components/LegacyPage';
import { RequireAuth } from './components/RequireAuth';
import { Empty } from './components/ui';
import { legacyPages } from './lib/legacy-pages';
import { AuthGuardPublic, LoginPage, RegisterPage } from './pages/AuthPublic';
import { HomePage } from './pages/Home';
import { SubjectsPage } from './pages/Subjects';
import { TrainByNumberPage, TrainIndexPage } from './pages/Train';
import { TheoryArticlePage, TheoryIndexPage } from './pages/Theory';
import { DonatePage, NewsItemPage, NewsPage, ProjectsPage, SupportPage } from './pages/Info';
import { VariantLandingPage, VariantResultsPage, VariantsCatalogPage } from './pages/Variants';
import { SolveRoute } from './pages/Solve';
import { ImageAnnotatorHost } from './components/engine/ImageAnnotator';

function Legacy({ loader }: { loader: (typeof legacyPages)[keyof typeof legacyPages] }) {
  return <LegacyPage loader={loader} />;
}

function NotFound() {
  return <Empty title="Такой страницы нет" text="Возможно, ссылка устарела." action={<a className="btn btn-primary" href="/">На главную</a>} />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/login" element={<AuthGuardPublic><LoginPage /></AuthGuardPublic>} />
          <Route path="/register" element={<AuthGuardPublic><RegisterPage /></AuthGuardPublic>} />
          <Route path="/v/:code" element={<VariantLandingPage />} />

          <Route element={<RequireAuth />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/subjects" element={<SubjectsPage />} />
            <Route path="/train" element={<TrainIndexPage />} />
            <Route path="/train/:n" element={<TrainByNumberPage />} />
            <Route path="/variants" element={<VariantsCatalogPage />} />
            <Route path="/results/variant/:id" element={<VariantResultsPage />} />
            <Route path="/theory" element={<TheoryIndexPage />} />
            <Route path="/theory/new" element={<Legacy loader={legacyPages.theoryEditNew} />} />
            <Route path="/theory/:slug/edit" element={<Legacy loader={legacyPages.theoryEdit} />} />
            <Route path="/theory/:slug" element={<TheoryArticlePage />} />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/news/:id" element={<NewsItemPage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/donate" element={<DonatePage />} />
            <Route path="/projects" element={<ProjectsPage />} />

            <Route path="/trainer" element={<Legacy loader={legacyPages.trainer} />} />
            <Route path="/grades" element={<Legacy loader={legacyPages.grades} />} />
            <Route path="/essay" element={<Legacy loader={legacyPages.essay} />} />
            <Route path="/exam-prep" element={<Legacy loader={legacyPages.examPrep} />} />
            <Route path="/skills" element={<Legacy loader={legacyPages.skills} />} />
            <Route path="/onboarding" element={<Legacy loader={legacyPages.onboarding} />} />
            <Route path="/guide" element={<Legacy loader={legacyPages.guide} />} />
            <Route path="/diagnostic" element={<Legacy loader={legacyPages.diagnostic} />} />
            <Route path="/study-plan" element={<Legacy loader={legacyPages.studyPlan} />} />
            <Route path="/forecast" element={<Legacy loader={legacyPages.forecast} />} />
            <Route path="/bookmarks" element={<Legacy loader={legacyPages.bookmarks} />} />
            <Route path="/search" element={<Legacy loader={legacyPages.search} />} />
            <Route path="/history" element={<Legacy loader={legacyPages.history} />} />
            <Route path="/topic-stats" element={<Legacy loader={legacyPages.topicStats} />} />
            <Route path="/notifications" element={<Legacy loader={legacyPages.notifications} />} />
            <Route path="/invite" element={<Legacy loader={legacyPages.invite} />} />
            <Route path="/achievements" element={<Legacy loader={legacyPages.achievements} />} />
            <Route path="/data-export" element={<Legacy loader={legacyPages.dataExport} />} />
            <Route path="/my-reports" element={<Legacy loader={legacyPages.myReports} />} />
            <Route path="/theory-test" element={<Legacy loader={legacyPages.theoryTest} />} />
            <Route path="/quick-notes" element={<Legacy loader={legacyPages.quickNotes} />} />
            <Route path="/bank" element={<Legacy loader={legacyPages.bank} />} />
            <Route path="/solve/:id" element={<SolveRoute />} />
            <Route path="/results/assignment/:id" element={<Legacy loader={legacyPages.assignmentResults} />} />
            <Route path="/drill/:cat" element={<Legacy loader={legacyPages.drill} />} />
            <Route path="/drill" element={<Legacy loader={legacyPages.drill} />} />
            <Route path="/practice/:n" element={<Legacy loader={legacyPages.practice} />} />
            <Route path="/practice" element={<Legacy loader={legacyPages.practice} />} />
            <Route path="/mistakes" element={<Legacy loader={legacyPages.mistakes} />} />
            <Route path="/me" element={<Legacy loader={legacyPages.me} />} />
            <Route path="/students/:id" element={<Legacy loader={legacyPages.student} />} />
            <Route path="/classes" element={<Legacy loader={legacyPages.classes} />} />
            <Route path="/classes/:id" element={<Legacy loader={legacyPages.classDetail} />} />
            <Route path="/join/:code" element={<Legacy loader={legacyPages.join} />} />
            <Route path="/work/:token" element={<Legacy loader={legacyPages.work} />} />
            <Route path="/teacher" element={<Legacy loader={legacyPages.teacher} />} />
            <Route path="/teacher/tasks/new" element={<Legacy loader={legacyPages.teacherTaskNew} />} />
            <Route path="/teacher/tasks/:id" element={<Legacy loader={legacyPages.teacherTask} />} />
            <Route path="/teacher/variants/new" element={<Legacy loader={legacyPages.teacherVariantNew} />} />
            <Route path="/teacher/variants/:id" element={<Legacy loader={legacyPages.teacherVariant} />} />
            <Route path="/admin" element={<Legacy loader={legacyPages.admin} />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <ImageAnnotatorHost />
    </BrowserRouter>
  );
}
