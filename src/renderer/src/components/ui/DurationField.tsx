import { useEffect, useState } from 'react'
import { Hourglass } from '@phosphor-icons/react'
import { cn } from '@renderer/lib/utils'

interface DurationFieldProps {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  disabled?: boolean
  className?: string
  inputId?: string
}

export function DurationField({
  value,
  onChange,
  min = 1,
  max = 720,
  disabled = false,
  className,
  inputId,
}: DurationFieldProps) {
  const [draft, setDraft] = useState(String(value))

  useEffect(() => {
    setDraft(String(value))
  }, [value])

  function commitDraft(): void {
    const parsed = Number(draft)
    const next = Number.isFinite(parsed)
      ? Math.min(max, Math.max(min, Math.round(parsed)))
      : min
    setDraft(String(next))
    onChange(next)
  }

  return (
    <div
      className={cn(
        'inline-flex h-8 items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 text-[11px] text-[var(--text-secondary)] transition-colors focus-within:ring-1 focus-within:ring-[var(--accent)]/35',
        disabled && 'opacity-45',
        className,
      )}
      title={`预计时长（${min}–${max} 分钟）`}
    >
      <Hourglass size={12} className="shrink-0 text-[var(--text-tertiary)]" />
      <label htmlFor={inputId} className="sr-only">
        预计时长（分钟）
      </label>
      <input
        id={inputId}
        type="text"
        inputMode="numeric"
        maxLength={3}
        disabled={disabled}
        value={draft}
        onChange={(event) => {
          const raw = event.target.value.replace(/\D/g, '')
          setDraft(raw)
          if (raw) {
            const parsed = Number(raw)
            if (parsed >= min && parsed <= max) onChange(parsed)
          }
        }}
        onBlur={commitDraft}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            commitDraft()
          }
        }}
        className="w-7 bg-transparent text-center text-[11px] font-medium tabular-nums text-[var(--text-primary)] outline-none"
      />
      <span className="shrink-0">分钟</span>
    </div>
  )
}
