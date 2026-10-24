import { Minus, Plus } from '@phosphor-icons/react'
import { TomatoMark } from '@renderer/components/icons/TomatoMark'
import { cn } from '@renderer/lib/utils'

interface TomatoCountFieldProps {
  minutes: number
  pomodoroMinutes: number
  onChange: (minutes: number) => void
  maxMinutes?: number
  className?: string
  testId?: string
}

export function TomatoCountField({
  minutes,
  pomodoroMinutes,
  onChange,
  maxMinutes = 720,
  className,
  testId = 'tomato-count-value',
}: TomatoCountFieldProps) {
  const safePomodoro = Math.max(1, pomodoroMinutes)
  const ratio = Math.max(1, minutes / safePomodoro)
  const rounded = Math.round(ratio)
  const exact = Math.abs(ratio - rounded) < 0.001
  const display = exact ? String(rounded) : `≈${ratio.toFixed(1)}`

  const decrement = exact
    ? Math.max(1, rounded - 1)
    : Math.max(1, Math.floor(ratio))
  const increment = exact ? rounded + 1 : Math.max(2, Math.ceil(ratio))
  const maxCount = Math.max(1, Math.floor(maxMinutes / safePomodoro))
  const canDecrement = ratio > 1.001
  const canIncrement = increment <= maxCount

  return (
    <div
      className={cn(
        'inline-flex h-8 items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2 text-[11px] text-[var(--text-secondary)]',
        className,
      )}
      role="group"
      title={`每个番茄 ${safePomodoro} 分钟 · 当前预计 ${minutes} 分钟`}
      aria-label={`番茄数量：${display} 个，每个 ${safePomodoro} 分钟`}
    >
      <TomatoMark className="h-3.5 w-3.5 shrink-0" />
      <button
        type="button"
        aria-label="减少番茄数"
        disabled={!canDecrement}
        onClick={() => onChange(decrement * safePomodoro)}
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[var(--text-tertiary)] transition-colors hover:bg-white/70 hover:text-[var(--text-primary)] disabled:opacity-30"
      >
        <Minus size={10} weight="bold" />
      </button>
      <span
        data-testid={testId}
        className="min-w-[34px] text-center font-medium tabular-nums text-[var(--text-primary)]"
      >
        {display}
      </span>
      <span className="shrink-0 text-[10px] text-[var(--text-tertiary)]">
        个番茄
      </span>
      <button
        type="button"
        aria-label="增加番茄数"
        disabled={!canIncrement}
        onClick={() => onChange(increment * safePomodoro)}
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[var(--text-tertiary)] transition-colors hover:bg-white/70 hover:text-[var(--text-primary)] disabled:opacity-30"
      >
        <Plus size={10} weight="bold" />
      </button>
    </div>
  )
}
