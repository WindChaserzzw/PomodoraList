import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

export function AppShell() {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main
          aria-label="主内容"
          className="app-scroll min-w-0 flex-1 overflow-y-auto"
        >
          <div className="mx-auto w-full max-w-[1080px] px-8 pb-16 pt-7">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
