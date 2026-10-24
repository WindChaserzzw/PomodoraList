import * as Popover from '@radix-ui/react-popover'
import { Clock, X } from '@phosphor-icons/react'
import { cn } from '@renderer/lib/utils'

interface TimeWindowFieldProps {
  startTime: string
  endTime: string
  onChange: (next: { startTime: string; endTime: string }) => void
  className?: string
}

export function TimeWindowField({
  startTime,
  endTime,
  onChange,
  className,
}: TimeWindowFieldProps) {
  const hasValue = Boolean(startTime || endTime)
  const invalid = Boolean(startTime && endTime && endTime <= startTime)
  const label =
    startTime && endTime
      ? `${startTime} – ${endTime}`
      : hasValue
        ? `${startTime || '--:--'} – ${endTime || '--:--'}`
        : '安排时段'

  return (
    <div
      className={cn(
        'inline-flex h-8 items-center rounded-full bg-[var(--bg-subtle)] pl-0.5 transition-colors',
        invalid && 'ring-1 ring-[var(--accent)]/40',
        className,
      )}
    >
      <Popover.Root>
        <Popover.Trigger asChild>
          <button
            type="button"
            aria-label={`安排时段：${label}`}
            className="inline-flex h-7 items-center gap-1.5 rounded-full px-2 text-[11px] text-[var(--text-secondary)] transition-colors hover:bg-white/60"
          >
            <Clock size={12} className="shrink-0 text-[var(--text-tertiary)]" />
            <span className={cn('tabular-nums', !hasValue && 'text-[var(--text-tertiary)]')}>
              {label}
            </span>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={7}
            collisionPadding={12}
            className="z-[70] w-[268px] rounded-[13px] border border-[var(--border)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-menu)] focus:outline-none"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium text-[var(--text-primary)]">
                当天时段
              </p>
              <span className="text-[10px] text-[var(--text-tertiary)]">
                可选
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] text-[var(--text-tertiary)]">
                  开始
                </span>
                <input
                  type="time"
                  aria-label="开始时间"
                  value={startTime}
                  onChange={(event) =>
                    onChange({ startTime: event.target.value, endTime })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-app)] px-2 text-[12px] tabular-nums text-[var(--text-primary)] outline-none [color-scheme:light] focus:border-[var(--accent)]"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-[var(--text-tertiary)]">
                  结束
                </span>
                <input
                  type="time"
                  aria-label="结束时间"
                  value={endTime}
                  onChange={(event) =>
                    onChange({ startTime, endTime: event.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-app)] px-2 text-[12px] tabular-nums text-[var(--text-primary)] outline-none [color-scheme:light] focus:border-[var(--accent)]"
                />
              </label>
            </div>
            {invalid && (
              <p className="mt-2 text-[10px] text-[var(--accent-strong)]">
                结束时间需要晚于开始时间
              </p>
            )}
            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => onChange({ startTime: '', endTime: '' })}
                className="rounded-md px-2 py-1 text-[10px] text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-secondary)]"
              >
                清除
              </button>
              <Popover.Close asChild>
                <button
                  type="button"
                  className="h-7 rounded-md bg-[var(--accent)] px-3 text-[10px] font-semibold text-white transition-opacity hover:opacity-90"
                >
                  完成
                </button>
              </Popover.Close>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      {hasValue && (
        <button
          type="button"
          aria-label="清除时段"
          title="清除时段"
          onClick={() => onChange({ startTime: '', endTime: '' })}
          className="mr-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[var(--text-tertiary)] hover:bg-white/70 hover:text-[var(--text-secondary)]"
        >
          <X size={10} weight="bold" />
        </button>
      )}
    </div>
  )
}
