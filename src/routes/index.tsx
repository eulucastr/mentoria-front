import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '@/layouts/app-layout';
import { TimerPage } from '@/pages/timer';
import { DashboardPage } from '@/pages/dashboard';
import { ProtectedRoute } from './protected';
import { LoginPage } from '@/pages/login';
import { SessionsPage } from '@/pages/sessions';
import { ExamsPage } from '@/pages/exams';
import { ExamDetailsPage } from '@/pages/exam-details';
import { DisciplinesPage } from '@/pages/disciplines';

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
        path: '/estatisticas',
        element: <Navigate to="/sessoes" replace />,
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
        path: '/',
        element: <TimerPage />,
        handle: { title: 'Estudar', showsTimer: true } satisfies RouteHandle,
      },
    ],
  },
]);
