import { Navigate, RouterProvider, createHashRouter } from 'react-router-dom'
import { useLists } from '@renderer/lib/queries'
import { dailyListName, todayDateKey } from '@renderer/lib/utils'
import { AppShell } from './components/layout/AppShell'
import { RootLayout } from './components/layout/RootLayout'
import { FocusPage } from './pages/FocusPage'
import { RouteErrorPage } from './pages/RouteErrorPage'
import { SettingsPage } from './pages/SettingsPage'
import { StatsPage } from './pages/StatsPage'
import { TaskViewPage } from './pages/TaskViewPage'

function TodayListRedirect() {
  const listsQuery = useLists()
  const todayList = listsQuery.data?.find(
    (list) => list.name === dailyListName(todayDateKey()),
  )

  if (todayList) {
    return <Navigate to={`/list/${todayList.id}`} replace />
  }

  if (listsQuery.isError) {
    return (
      <div className="surface-card mx-auto mt-10 w-full max-w-[420px] px-6 py-8 text-center">
        <p className="text-[13px] font-medium">今天清单加载失败</p>
        <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
          {listsQuery.error.message}
        </p>
        <button
          type="button"
          onClick={() => void listsQuery.refetch()}
          className="mt-4 rounded-lg bg-[var(--bg-subtle)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)]"
        >
          重试
        </button>
      </div>
    )
  }

  if (listsQuery.data) {
    return <Navigate to="/tasks" replace />
  }

  return (
    <div className="flex min-h-[50vh] items-center justify-center text-[12px] text-[var(--text-tertiary)]">
      正在准备今天的清单…
    </div>
  )
}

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
          { index: true, element: <TodayListRedirect /> },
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
