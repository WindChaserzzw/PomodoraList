import { ChartBar, Gear, SidebarSimple } from '@phosphor-icons/react'
import { Link, NavLink } from 'react-router-dom'
import { TomatoMark } from '@renderer/components/icons/TomatoMark'
import { TopBarTimer } from './TopBarTimer'
import { TooltipIconButton } from '@renderer/components/ui/TooltipIconButton'
import { cn } from '@renderer/lib/utils'
import { useUiStore } from '@renderer/stores/ui'

export function TopBar() {
  const { sidebarCollapsed, toggleSidebar } = useUiStore()
  const isMac = document.documentElement.dataset.platform === 'darwin'

  return (
    <header
      className={cn(
        'window-drag flex h-14 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--bg-surface)]',
        isMac ? 'pl-[82px] pr-5' : 'px-5',
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/tasks"
          className="flex items-center gap-2.5 rounded-md"
          aria-label="回到未完成"
        >
          <TomatoMark className="h-6 w-6" />
          <span className="text-[15px] font-semibold tracking-[-0.01em]">
            番茄清单
          </span>
        </Link>
        <span className="hidden rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-tertiary)] sm:inline-flex">
          本地优先
        </span>
        <span className="rounded-full border border-[var(--accent-soft)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-strong)]">
          M5
        </span>
      </div>

      <div className="window-no-drag flex items-center gap-2.5">
        <TopBarTimer />
        <span className="hidden items-center gap-1.5 text-[11px] text-[var(--text-tertiary)] lg:flex">
          <span className="status-dot h-1.5 w-1.5" />
          数据仅保存在本机
        </span>
        <NavLink
          to="/stats"
          title="统计"
          aria-label="统计"
          className={({ isActive }) =>
            cn(
              'inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
              isActive && 'bg-[var(--bg-subtle)] text-[var(--text-primary)]',
            )
          }
        >
          <ChartBar size={18} />
        </NavLink>
        <NavLink
          to="/settings"
          title="设置"
          aria-label="设置"
          className={({ isActive }) =>
            cn(
              'inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
              isActive && 'bg-[var(--bg-subtle)] text-[var(--text-primary)]',
            )
          }
        >
          <Gear size={18} />
        </NavLink>
        <div className="h-4 w-px bg-[var(--border)]" />
        <TooltipIconButton
          label={sidebarCollapsed ? '展开侧边栏' : '折叠侧边栏'}
          onClick={toggleSidebar}
        >
          <SidebarSimple size={18} />
        </TooltipIconButton>
      </div>
    </header>
  )
}
