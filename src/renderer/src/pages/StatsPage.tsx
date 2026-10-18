import { format, parseISO } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import { ChartBar, Clock, CheckCircle, CalendarBlank } from '@phosphor-icons/react'
import { PageHeader } from '@renderer/components/layout/PageHeader'
import { useStatsOverview } from '@renderer/lib/queries'
import { cn, todayDateKey } from '@renderer/lib/utils'

export function StatsPage() {
  const statsQuery = useStatsOverview()
  const stats = statsQuery.data
  const days = stats?.days ?? []
  const maxMinutes = Math.max(1, ...days.map((day) => day.minutes))
  const total = stats?.totalMinutes ?? 0
  const dailyAverage = Math.round(total / 7)
  const today = todayDateKey()

  const cards = [
    {
      label: '7 日专注',
      value: total,
      unit: '分钟',
      icon: Clock,
    },
    {
      label: '专注次数',
      value: stats?.sessionCount ?? 0,
      unit: '次',
      icon: ChartBar,
    },
    {
      label: '完成任务',
      value: stats?.completedTasks ?? 0,
      unit: '个',
      icon: CheckCircle,
    },
    {
      label: '日均专注',
      value: dailyAverage,
      unit: '分钟',
      icon: CalendarBlank,
    },
  ]

  return (
    <div>
      <PageHeader
        title="统计"
        subtitle="最近 7 天专注趋势与任务完成情况"
      >
        <span className="rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-tertiary)]">
          M4
        </span>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <section key={card.label} className="surface-card px-4 py-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[var(--text-tertiary)]">
                  {card.label}
                </span>
                <Icon size={14} className="text-[var(--text-tertiary)]" />
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-[26px] font-semibold leading-none tracking-[-0.02em] text-[var(--accent)] tabular-nums">
                  {card.value}
                </span>
                <span className="text-[10px] text-[var(--text-secondary)]">
                  {card.unit}
                </span>
              </div>
            </section>
          )
        })}
      </div>

      <section className="surface-card mt-4 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[13px] font-semibold">专注趋势</h2>
            <p className="mt-1 text-[10px] text-[var(--text-tertiary)]">
              每日已完成的专注分钟数
            </p>
          </div>
          <span className="text-[10px] text-[var(--text-tertiary)]">
            最近 7 天
          </span>
        </div>

        {statsQuery.isLoading ? (
          <div className="mt-6 h-[220px] animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
        ) : (
          <div className="mt-6 flex h-[230px] items-end gap-3">
            {days.map((day) => {
              const height =
                day.minutes === 0
                  ? 3
                  : Math.max(6, Math.round((day.minutes / maxMinutes) * 180))
              const isToday = day.date === today
              return (
                <div
                  key={day.date}
                  className="flex min-w-0 flex-1 flex-col items-center justify-end"
                >
                  <span
                    className={cn(
                      'mb-2 text-[9px] tabular-nums',
                      day.minutes > 0
                        ? 'text-[var(--text-secondary)]'
                        : 'text-[var(--text-tertiary)] opacity-50',
                    )}
                  >
                    {day.minutes > 0 ? day.minutes : ''}
                  </span>
                  <div
                    className={cn(
                      'w-full max-w-[44px] rounded-t-[6px] transition-all',
                      isToday ? 'bg-[var(--accent)]' : 'bg-[var(--accent-soft)]',
                    )}
                    style={{ height }}
                  />
                  <div
                    className={cn(
                      'mt-2 text-[9px]',
                      isToday
                        ? 'font-medium text-[var(--text-primary)]'
                        : 'text-[var(--text-tertiary)]',
                    )}
                  >
                    {format(parseISO(day.date), 'EEE', { locale: zhCN })}
                  </div>
                  <div className="mt-0.5 text-[8px] text-[var(--text-tertiary)]/60">
                    {format(parseISO(day.date), 'M/d')}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {!statsQuery.isLoading && (stats?.sessionCount ?? 0) === 0 && (
          <p className="mt-2 text-center text-[10px] text-[var(--text-tertiary)]">
            完成一次专注后，这里会开始积累趋势。
          </p>
        )}
      </section>

      <section className="surface-card mt-4 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[13px] font-semibold">专注最多的任务</h2>
            <p className="mt-1 text-[10px] text-[var(--text-tertiary)]">
              最近 7 天，按专注分钟数排序
            </p>
          </div>
          <ChartBar size={15} className="text-[var(--text-tertiary)]" />
        </div>

        {stats?.topTasks.length ? (
          <div className="mt-4 space-y-3">
            {stats.topTasks.map((task) => {
              const width = Math.max(
                4,
                Math.round((task.minutes / stats.topTasks[0].minutes) * 100),
              )
              return (
                <div key={task.taskId ?? task.title}>
                  <div className="flex items-center justify-between gap-3 text-[11px]">
                    <span className="min-w-0 truncate text-[var(--text-secondary)]">
                      {task.title}
                    </span>
                    <span className="shrink-0 tabular-nums text-[var(--text-tertiary)]">
                      {task.minutes} 分钟
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] opacity-60"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="mt-5 text-[10px] text-[var(--text-tertiary)]">
            还没有专注记录。从任务开始一次专注吧。
          </p>
        )}
      </section>
    </div>
  )
}
