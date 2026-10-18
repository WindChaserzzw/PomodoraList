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
          { index: true, element: <Navigate to="/today" replace /> },
          { path: 'today', element: <TaskViewPage view="today" /> },
          { path: 'tomorrow', element: <TaskViewPage view="tomorrow" /> },
          { path: 'week', element: <TaskViewPage view="week" /> },
          { path: 'planned', element: <TaskViewPage view="planned" /> },
          { path: 'completed', element: <TaskViewPage view="completed" /> },
          { path: 'tasks', element: <TaskViewPage view="tasks" /> },
          { path: 'list/:listId', element: <TaskViewPage view="list" /> },
          { path: 'tag/:tagId', element: <TaskViewPage view="tag" /> },
          { path: 'search', element: <TaskViewPage view="search" /> },
          { path: 'stats', element: <StatsPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: '*', element: <Navigate to="/today" replace /> },
        ],
      },
    ],
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
