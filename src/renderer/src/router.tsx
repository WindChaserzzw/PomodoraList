import { Navigate, RouterProvider, createHashRouter } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { RootLayout } from './components/layout/RootLayout'
import { FocusPage } from './pages/FocusPage'
import { RouteErrorPage } from './pages/RouteErrorPage'
import { SettingsPage } from './pages/SettingsPage'
import { StatsPage } from './pages/StatsPage'
import { TaskViewPage } from './pages/TaskViewPage'

const router = createHashRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/focus', element: <FocusPage /> },
      {
        path: '/',
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/tasks" replace /> },
          { path: 'tasks', element: <TaskViewPage view="tasks" /> },
          { path: 'list/:listId', element: <TaskViewPage view="list" /> },
          { path: 'tag/:tagId', element: <TaskViewPage view="tag" /> },
          { path: 'search', element: <TaskViewPage view="search" /> },
          // 旧入口保留重定向，避免历史链接失效。
          { path: 'today', element: <Navigate to="/tasks" replace /> },
          { path: 'tomorrow', element: <Navigate to="/tasks" replace /> },
          { path: 'week', element: <Navigate to="/tasks" replace /> },
          { path: 'planned', element: <Navigate to="/tasks" replace /> },
          { path: 'completed', element: <Navigate to="/tasks" replace /> },
          { path: 'stats', element: <StatsPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: '*', element: <Navigate to="/tasks" replace /> },
        ],
      },
    ],
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
