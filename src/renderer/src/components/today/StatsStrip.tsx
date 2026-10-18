import type { TodayStats } from '@shared/contracts'

interface StatsStripProps {
  stats?: TodayStats
}

export function StatsStrip({ stats }: StatsStripProps) {
  const metrics = [
    {
      value: stats?.expectedMinutes ?? 0,
      unit: '分钟',
      label: '预计时间',
    },
    {
      value: stats?.pendingCount ?? 0,
      unit: '',
      label: '待完成任务',
    },
    {
      value: stats?.focusedMinutes ?? 0,
      unit: '分钟',
      label: '已专注时间',
    },
    {
      value: stats?.completedCount ?? 0,
      unit: '',
      label: '已完成任务',
    },
  ]

  return (
    <section
      aria-label="今日任务统计"
      className="surface-card grid grid-cols-4 px-2 py-5"
    >
      {metrics.map((metric) => (
        <div
          key={metric.label}
          className="flex flex-col items-center justify-center gap-1.5"
        >
          <div className="flex items-baseline gap-0.5">
            <span className="text-[26px] font-semibold leading-none tracking-[-0.02em] text-[var(--accent)] tabular-nums">
              {metric.value}
            </span>
            {metric.unit && (
              <span className="text-[11px] text-[var(--text-secondary)]">
                {metric.unit}
              </span>
            )}
          </div>
          <span className="text-[11px] text-[var(--text-tertiary)]">
            {metric.label}
          </span>
        </div>
      ))}
    </section>
  )
}
