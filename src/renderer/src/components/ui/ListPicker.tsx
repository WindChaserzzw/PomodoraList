import * as Popover from '@radix-ui/react-popover'
import { CaretDown, Check } from '@phosphor-icons/react'
import type { TaskListSummary } from '@shared/contracts'
import { cn } from '@renderer/lib/utils'

interface ListPickerProps {
  lists: TaskListSummary[]
  value: string
  onChange: (listId: string) => void
  disabled?: boolean
  className?: string
}

export function ListPicker({
  lists,
  value,
  onChange,
  disabled = false,
  className,
}: ListPickerProps) {
  const selected = lists.find((list) => list.id === value)

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={`清单：${selected?.name ?? '未选择'}`}
          className={cn(
            'inline-flex h-8 min-w-0 max-w-[168px] items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-2.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:brightness-[0.975] disabled:opacity-45',
            className,
          )}
        >
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: selected?.color ?? 'var(--text-tertiary)' }}
          />
          <span className="min-w-0 flex-1 truncate text-left">
            {selected?.name ?? '选择清单'}
          </span>
          <CaretDown size={9} className="shrink-0 text-[var(--text-tertiary)]" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={7}
          collisionPadding={12}
          className="z-50 w-[232px] rounded-[13px] border border-[var(--border)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-menu)] focus:outline-none"
        >
          <p className="px-2 py-1.5 text-[10px] font-medium text-[var(--text-tertiary)]">
            选择清单
          </p>
          <div className="max-h-[280px] overflow-y-auto">
            {lists.map((list) => {
              const active = list.id === value
              return (
                <Popover.Close asChild key={list.id}>
                  <button
                    type="button"
                    onClick={() => onChange(list.id)}
                    aria-pressed={active}
                    className={cn(
                      'flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] transition-colors',
                      active
                        ? 'bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: list.color }}
                    />
                    <span className="min-w-0 flex-1 truncate">{list.name}</span>
                    <span className="text-[9px] tabular-nums text-[var(--text-tertiary)]">
                      {list.openTaskCount}
                    </span>
                    {active && <Check size={11} weight="bold" />}
                  </button>
                </Popover.Close>
              )
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
