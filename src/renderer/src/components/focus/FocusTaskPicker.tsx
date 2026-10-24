import * as Popover from '@radix-ui/react-popover'
import { CaretDown, Check, ListChecks, Timer } from '@phosphor-icons/react'
import type { TaskItem } from '@shared/contracts'
import {
  cn,
  formatMinutes,
  formatTimeRange,
} from '@renderer/lib/utils'

interface FocusTaskPickerProps {
  tasks: TaskItem[]
  selectedTaskId: string | null
  selectedTaskTitle: string | null
  selectedTaskPlannedMinutes: number | null
  disabled: boolean
  onSelect: (taskId: string | null) => void
}

export function FocusTaskPicker({
  tasks,
  selectedTaskId,
  selectedTaskTitle,
  selectedTaskPlannedMinutes,
  disabled,
  onSelect,
}: FocusTaskPickerProps) {
  const selectedValue = selectedTaskId ?? 'standalone'
  const title = selectedTaskId
    ? (selectedTaskTitle ?? '已选择任务')
    : '独立专注（不绑定任务）'
  const durationLabel =
    selectedTaskId && selectedTaskPlannedMinutes
      ? formatMinutes(selectedTaskPlannedMinutes)
      : null

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={`选择专注任务：${title}`}
          className="group flex h-11 w-full items-center gap-3 rounded-full border border-white/10 bg-white/[0.07] px-3 text-left text-white/75 shadow-[0_10px_30px_rgba(0,0,0,0.12)] backdrop-blur-md transition-all hover:border-white/20 hover:bg-white/[0.1] disabled:cursor-default disabled:opacity-55 data-[state=open]:border-white/25 data-[state=open]:bg-white/[0.1]"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06]">
            {selectedTaskId ? (
              <ListChecks size={14} className="text-[var(--focus-mint)]" />
            ) : (
              <Timer size={14} className="text-[var(--accent)]" />
            )}
          </span>

          <span
            key={selectedValue}
            className="focus-picker-label flex min-w-0 flex-1 items-center gap-2"
          >
            <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-white/80">
              {title}
            </span>
            {durationLabel && (
              <span className="shrink-0 rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] tabular-nums text-white/45">
                {durationLabel}
              </span>
            )}
          </span>

          <CaretDown
            size={13}
            className="shrink-0 text-white/40 transition-transform duration-300 group-data-[state=open]:rotate-180"
          />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="center"
          sideOffset={8}
          collisionPadding={16}
          className="focus-picker-content z-[70] w-[min(420px,calc(100vw-40px))] overflow-hidden rounded-[16px] border border-white/10 bg-[#171a1e]/95 p-1.5 text-white shadow-[0_22px_70px_rgba(0,0,0,0.55)] backdrop-blur-xl focus:outline-none"
        >
          <div role="listbox" aria-label="专注任务">
            <Popover.Close asChild>
              <button
                type="button"
                role="option"
                aria-selected={!selectedTaskId}
                onClick={() => onSelect(null)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-[11px] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.06]',
                  !selectedTaskId && 'bg-white/[0.07]',
                )}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.05]">
                  <Timer size={14} className="text-[var(--accent)]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-medium text-white/80">
                    独立专注
                  </span>
                  <span className="mt-0.5 block text-[9px] text-white/30">
                    不绑定任务，使用默认专注时长
                  </span>
                </span>
                {!selectedTaskId && (
                  <Check size={13} className="shrink-0 text-[var(--focus-mint)]" />
                )}
              </button>
            </Popover.Close>

            <div className="my-1 h-px bg-white/[0.06]" />
            <p className="px-2.5 pb-1 pt-1 text-[9px] font-medium text-white/30">
              待办任务
            </p>

            {tasks.length > 0 ? (
              <div className="max-h-[320px] overflow-y-auto pr-0.5">
                {tasks.map((task) => {
                  const active = task.id === selectedTaskId
                  return (
                    <Popover.Close asChild key={task.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => onSelect(task.id)}
                        className={cn(
                          'flex w-full items-center gap-2.5 rounded-[11px] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.06]',
                          active && 'bg-white/[0.07]',
                        )}
                      >
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: task.listColor }}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[11px] font-medium text-white/75">
                            {task.title}
                          </span>
                          <span className="mt-0.5 block truncate text-[9px] text-white/30">
                            {task.listName}
                            {task.startTime && task.endTime
                              ? ` · ${formatTimeRange(task.startTime, task.endTime)}`
                              : ''}
                          </span>
                        </span>
                        <span className="shrink-0 text-[9px] tabular-nums text-white/30">
                          {formatMinutes(task.plannedMinutes)}
                        </span>
                        {active && (
                          <Check
                            size={13}
                            className="shrink-0 text-[var(--focus-mint)]"
                          />
                        )}
                      </button>
                    </Popover.Close>
                  )
                })}
              </div>
            ) : (
              <p className="px-2.5 py-3 text-[10px] text-white/30">
                暂无未完成任务，可以先使用独立专注。
              </p>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
