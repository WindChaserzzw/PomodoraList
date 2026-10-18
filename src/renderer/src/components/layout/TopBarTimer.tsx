import { Pause, Play, Timer } from '@phosphor-icons/react'
import { Link, useNavigate } from 'react-router-dom'
import { cn } from '@renderer/lib/utils'
import {
  formatTimer,
  toggleTimer,
  useTimerStore,
} from '@renderer/stores/timer'

export function TopBarTimer() {
  const navigate = useNavigate()
  const snapshot = useTimerStore((state) => state.snapshot)
  const time = formatTimer(snapshot.remainingMs)
  const running = snapshot.status === 'running'
  const paused = snapshot.status === 'paused'
  const finished = snapshot.status === 'finished'
  const hasTask = Boolean(snapshot.taskId)

  const statusLabel = running
    ? '专注中'
    : paused
      ? '已暂停'
      : finished
        ? '已完成'
        : '专注'

  const canToggleInPlace = hasTask || running || paused
  const toggleLabel = finished
    ? '打开专注结果'
    : canToggleInPlace
      ? running
        ? '暂停倒计时'
        : paused
          ? '继续倒计时'
          : '开始倒计时'
      : '选择任务并开始专注'

  function handleToggle(): void {
    if (!canToggleInPlace || finished) {
      navigate('/focus')
      return
    }
    void toggleTimer()
  }

  return (
    <div
      className={cn(
        'window-no-drag flex items-center gap-0.5 rounded-full border py-0.5 pl-2.5 pr-1 transition-colors',
        running
          ? 'border-[color:rgba(234,97,90,0.18)] bg-[var(--accent-soft)]'
          : 'border-[var(--border)] bg-[var(--bg-subtle)]',
      )}
    >
      <Link
        to="/focus"
        aria-label={`专注倒计时 ${time}，打开专注页`}
        title={
          snapshot.taskTitle
            ? `${snapshot.taskTitle} · 打开专注页`
            : '打开专注页'
        }
        className="flex items-center gap-1.5 rounded-full pr-1"
      >
        <Timer
          size={13}
          weight="regular"
          className={running ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}
        />
        <span
          data-testid="topbar-timer"
          className="min-w-[64px] text-[11px] font-semibold tabular-nums text-[var(--text-primary)]"
        >
          {time}
        </span>
        <span className="hidden max-w-[90px] truncate text-[9px] text-[var(--text-tertiary)] xl:inline">
          {snapshot.taskTitle ?? statusLabel}
        </span>
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            running && 'bg-[var(--accent)]',
            paused && 'bg-[var(--warning)]',
            finished && 'bg-[var(--success)]',
            !running && !paused && !finished && 'bg-[var(--text-tertiary)]',
          )}
        />
      </Link>
      <button
        type="button"
        onClick={handleToggle}
        aria-label={toggleLabel}
        title={toggleLabel}
        className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[var(--text-secondary)] shadow-[0_1px_2px_rgba(20,20,30,0.08)] transition-colors hover:text-[var(--accent-strong)]"
      >
        {running ? (
          <Pause size={10} weight="fill" />
        ) : (
          <Play size={10} weight="fill" />
        )}
      </button>
    </div>
  )
}
