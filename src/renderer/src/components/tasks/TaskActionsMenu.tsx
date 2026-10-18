import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import {
  DotsThree,
  Flag,
  Minus,
  PencilSimple,
  Plus,
  Trash,
} from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import type {
  TaskItem,
  TaskListSummary,
  UpdateTaskInput,
} from '@shared/contracts'
import { invalidateTaskData } from '@renderer/lib/queries'
import {
  formatMinutes,
  priorityColor,
  priorityLabel,
  todayDateKey,
  tomorrowDateKey,
} from '@renderer/lib/utils'
import { TomatoDots } from '@renderer/components/icons/TomatoMark'

type TaskPatch = UpdateTaskInput['patch']

interface TaskActionsMenuProps {
  task: TaskItem
  lists: TaskListSummary[]
  onEdit: (task: TaskItem) => void
}

export function TaskActionsMenu({
  task,
  lists,
  onEdit,
}: TaskActionsMenuProps) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function patchTask(patch: TaskPatch, close = false): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      await window.api.tasks.update({ id: task.id, patch })
      invalidateTaskData(queryClient)
      if (close) setOpen(false)
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : '更新失败')
    } finally {
      setBusy(false)
    }
  }

  async function deleteTask(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      await window.api.tasks.remove({ id: task.id })
      invalidateTaskData(queryClient)
      setOpen(false)
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : '删除失败')
    } finally {
      setBusy(false)
    }
  }

  function handleOpenChange(next: boolean): void {
    setOpen(next)
    if (!next) {
      setConfirmDelete(false)
      setError(null)
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="任务操作"
          title="任务操作"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-tertiary)] opacity-0 transition-opacity hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
        >
          <DotsThree size={17} weight="bold" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 w-[286px] overflow-hidden rounded-[13px] border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-menu)] focus:outline-none"
        >
          <div className="border-b border-[var(--border)] p-3">
            <div className="text-[10px] font-medium text-[var(--text-tertiary)]">
              预计番茄数
            </div>
            <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-[var(--border)] px-2 py-1.5">
              <button
                type="button"
                disabled={busy || task.estimatePomodoros <= 1}
                onClick={() =>
                  void patchTask({
                    estimatePomodoros: Math.max(1, task.estimatePomodoros - 1),
                  })
                }
                aria-label="减少番茄数"
                className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)] disabled:opacity-35"
              >
                <Minus size={11} weight="bold" />
              </button>
              <span className="flex flex-1 items-center justify-center gap-1.5 text-[13px] font-medium tabular-nums">
                <TomatoDots count={1} />
                {task.estimatePomodoros}
              </span>
              <button
                type="button"
                disabled={busy || task.estimatePomodoros >= 99}
                onClick={() =>
                  void patchTask({
                    estimatePomodoros: Math.min(99, task.estimatePomodoros + 1),
                  })
                }
                aria-label="增加番茄数"
                className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)] disabled:opacity-35"
              >
                <Plus size={11} weight="bold" />
              </button>
            </div>
            <div className="mt-1.5 text-[10px] text-[var(--text-tertiary)]">
              {task.estimatePomodoros} × {task.focusMinutes} 分钟 ={' '}
              {formatMinutes(task.estimatePomodoros * task.focusMinutes)}
            </div>
          </div>

          <div className="p-1.5">
            <MenuItem
              onClick={() =>
                void patchTask({ dueDate: todayDateKey() }, true)
              }
            >
              今天到期
            </MenuItem>
            <MenuItem
              onClick={() =>
                void patchTask({ dueDate: tomorrowDateKey() }, true)
              }
            >
              明天到期
            </MenuItem>
            <MenuItem onClick={() => void patchTask({ dueDate: null }, true)}>
              清除日期
            </MenuItem>
          </div>

          <div className="border-t border-[var(--border)] px-3 py-2.5">
            <div className="text-[10px] font-medium text-[var(--text-tertiary)]">
              优先级
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              {[0, 1, 2, 3].map((value) => (
                <button
                  key={value}
                  type="button"
                  disabled={busy}
                  aria-label={`优先级：${priorityLabel(value)}`}
                  aria-pressed={task.priority === value}
                  onClick={() => void patchTask({ priority: value }, true)}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-transparent hover:bg-[var(--bg-subtle)] aria-pressed:border-[var(--border)] aria-pressed:bg-[var(--bg-subtle)]"
                >
                  <Flag
                    size={14}
                    weight="fill"
                    color={priorityColor(value)}
                  />
                </button>
              ))}
            </div>
          </div>

          {lists.length > 1 && (
            <div className="border-t border-[var(--border)] px-3 py-2.5">
              <label
                htmlFor={`move-${task.id}`}
                className="text-[10px] font-medium text-[var(--text-tertiary)]"
              >
                移动到清单
              </label>
              <select
                id={`move-${task.id}`}
                value={task.listId}
                disabled={busy}
                onChange={(event) =>
                  void patchTask({ listId: event.target.value }, true)
                }
                className="mt-1.5 h-8 w-full rounded-md bg-[var(--bg-subtle)] px-2 text-[11px] text-[var(--text-secondary)] outline-none"
              >
                {lists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="border-t border-[var(--border)] p-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onEdit(task)
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <PencilSimple size={14} />
              编辑任务
            </button>
            {confirmDelete ? (
              <div className="rounded-md bg-[var(--accent-soft)] p-2">
                <p className="text-[11px] text-[var(--accent-strong)]">
                  确认删除这个任务？
                </p>
                <div className="mt-1.5 flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded px-2 py-1 text-[10px] text-[var(--text-secondary)]"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void deleteTask()}
                    className="rounded bg-[var(--accent-strong)] px-2 py-1 text-[10px] font-medium text-white disabled:opacity-50"
                  >
                    删除
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[12px] text-[var(--accent-strong)] hover:bg-[var(--accent-soft)]"
              >
                <Trash size={14} />
                删除任务
              </button>
            )}
          </div>

          {error && (
            <p className="border-t border-[var(--border)] px-3 py-2 text-[10px] text-[var(--accent-strong)]">
              {error}
            </p>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function MenuItem({
  children,
  onClick,
}: {
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center rounded-md px-2.5 py-2 text-left text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
    >
      {children}
    </button>
  )
}
