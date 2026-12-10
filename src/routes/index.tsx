import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '@/layouts/app-layout';
import { AdminLayout } from '@/layouts/admin-layout';
import { AdminExamsPage } from '@/pages/admin/admin-exams';
import { AdminDisciplinesPage } from '@/pages/admin/admin-disciplines';
import { AdminBoardsPage } from '@/pages/admin/admin-boards';
import { TimerPage } from '@/pages/timer';
import { DashboardPage } from '@/pages/dashboard';
import { ProtectedRoute } from './protected';
import { LoginPage } from '@/pages/login';
import { SessionsPage } from '@/pages/sessions';
import { ExamsPage } from '@/pages/exams';
import { ExamDetailsPage } from '@/pages/exam-details';
import { DisciplinesPage } from '@/pages/disciplines';
import { PlanningPage } from '@/pages/planning';
import { NewPlanPage } from '@/pages/new-plan';
import { QuestionsPage } from '@/pages/questions';
import { RankingPage } from '@/pages/ranking';
import { ReviewsPage } from '@/pages/reviews';
import { ProfilePage } from '@/pages/profile';
import { StatisticsPage } from '@/pages/statistics';
import { AchievementsPage } from '@/pages/achievements';
import { NotificationsPage } from '@/pages/notifications';

/** Route metadata read by the header (see SiteHeader). */
export interface RouteHandle {
  title: string;
  /** True for pages that already show a timer, so the header hides its compact one. */
  showsTimer?: boolean;
}

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    // Admin area: its own login and access check (see AdminLayout); the database enforces the role.
    path: '/admin',
    element: <AdminLayout />,
    children: [
      { index: true, element: <Navigate to="/admin/concursos" replace /> },
      { path: 'concursos', element: <AdminExamsPage /> },
      { path: 'disciplinas', element: <AdminDisciplinesPage /> },
      { path: 'bancas', element: <AdminBoardsPage /> },
    ],
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        path: '/dashboard',
        element: <DashboardPage />,
        handle: { title: 'Dashboard', showsTimer: true } satisfies RouteHandle,
      },
      {
        path: '/timer',
        element: <TimerPage />,
        handle: { title: 'Estudar', showsTimer: true } satisfies RouteHandle,
      },
      {
        path: '/sessoes',
        element: <SessionsPage />,
        handle: { title: 'Sessões' } satisfies RouteHandle,
      },
      {
        path: '/notificacoes',
        element: <NotificationsPage />,
        handle: { title: 'Notificações' } satisfies RouteHandle,
      },
      {
        path: '/conquistas',
        element: <AchievementsPage />,
        handle: { title: 'Conquistas' } satisfies RouteHandle,
      },
      {
        path: '/estatisticas',
        element: <StatisticsPage />,
        handle: { title: 'Estatísticas' } satisfies RouteHandle,
      },
      {
        path: '/questoes',
        element: <QuestionsPage />,
        handle: { title: 'Questões' } satisfies RouteHandle,
      },
      {
        path: '/perfil',
        element: <ProfilePage />,
        handle: { title: 'Meu perfil' } satisfies RouteHandle,
      },
      {
        path: '/revisoes',
        element: <ReviewsPage />,
        handle: { title: 'Revisões' } satisfies RouteHandle,
      },
      {
        path: '/ranking',
        element: <RankingPage />,
        handle: { title: 'Ranking' } satisfies RouteHandle,
      },
      {
        path: '/concursos',
        element: <ExamsPage />,
        handle: { title: 'Concursos' } satisfies RouteHandle,
      },
      {
        path: '/concursos/:examId',
        element: <ExamDetailsPage />,
        handle: { title: 'Concurso' } satisfies RouteHandle,
      },
      {
        path: '/disciplinas',
        element: <DisciplinesPage />,
        handle: { title: 'Disciplinas' } satisfies RouteHandle,
      },
      {
        path: '/planejamento',
        element: <PlanningPage />,
        handle: { title: 'Planejamento' } satisfies RouteHandle,
      },
      {
        path: '/planejamento/novo',
        element: <NewPlanPage />,
        handle: { title: 'Novo plano' } satisfies RouteHandle,
      },
      {
        path: '/',
        element: <TimerPage />,
        handle: { title: 'Estudar', showsTimer: true } satisfies RouteHandle,
      },
    ],
  },
]);
