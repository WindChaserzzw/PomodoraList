import { useEffect, useId, useState, type FormEvent } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ClockCounterClockwise, Tag, X } from '@phosphor-icons/react'
import { format } from 'date-fns'
import { useQueryClient } from '@tanstack/react-query'
import type { TaskItem, TaskListSummary } from '@shared/contracts'
import {
  invalidateTaskData,
  useTags,
  useTaskFocusSessions,
} from '@renderer/lib/queries'

interface TaskEditDialogProps {
  task: TaskItem | null
  lists: TaskListSummary[]
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TaskEditDialog({
  task,
  lists,
  open,
  onOpenChange,
}: TaskEditDialogProps) {
  const queryClient = useQueryClient()
  const titleId = useId()
  const listSelectId = useId()
  const estimateId = useId()
  const minutesId = useId()
  const dueId = useId()
  const priorityId = useId()
  const notesId = useId()

  const [title, setTitle] = useState('')
  const [listId, setListId] = useState('')
  const [estimate, setEstimate] = useState(1)
  const [focusMinutes, setFocusMinutes] = useState(30)
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState(0)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const historyQuery = useTaskFocusSessions(task?.id, open)
  const tagsQuery = useTags()
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])

  useEffect(() => {
    if (!open || !task) return
    setTitle(task.title)
    setListId(task.listId)
    setEstimate(task.estimatePomodoros)
    setFocusMinutes(task.focusMinutes)
    setDueDate(task.dueDate ?? '')
    setPriority(task.priority)
    setNotes(task.notes)
    setSelectedTagIds(task.tags.map((tag) => tag.id))
    setError(null)
  }, [open, task])

  if (!task) return null

  async function handleSave(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!task) return
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setError('任务标题不能为空')
      return
    }

    setSaving(true)
    setError(null)
    try {
      await window.api.tasks.update({
        id: task.id,
        patch: {
          title: cleanTitle,
          listId,
          estimatePomodoros: estimate,
          focusMinutes,
          dueDate: dueDate || null,
          priority,
          notes,
          tagIds: selectedTagIds,
        },
      })
      invalidateTaskData(queryClient)
      onOpenChange(false)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgba(20,22,28,0.32)] backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[88vh] w-[min(520px,calc(100vw-40px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[18px] border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-menu)] focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-[18px] font-semibold tracking-[-0.01em]">
                编辑任务
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                修改清单、预计番茄和到期日；不会改变历史专注记录。
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="关闭"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X size={16} />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={(event) => void handleSave(event)} className="mt-5">
            <label htmlFor={titleId} className="text-[11px] font-medium text-[var(--text-secondary)]">
              标题
            </label>
            <input
              id={titleId}
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              className="mt-1.5 h-10 w-full rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-3 text-[13px] outline-none focus:border-[var(--accent)]"
            />

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label htmlFor={listSelectId} className="text-[11px] font-medium text-[var(--text-secondary)]">
                  清单
                </label>
                <select
                  id={listSelectId}
                  value={listId}
                  onChange={(event) => setListId(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-2 text-[12px] outline-none focus:border-[var(--accent)]"
                >
                  {lists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {list.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={dueId} className="text-[11px] font-medium text-[var(--text-secondary)]">
                  到期日
                </label>
                <input
                  id={dueId}
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-2 text-[12px] outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <div>
                <label htmlFor={estimateId} className="text-[11px] font-medium text-[var(--text-secondary)]">
                  番茄数
                </label>
                <input
                  id={estimateId}
                  type="number"
                  min={1}
                  max={99}
                  value={estimate}
                  onChange={(event) => setEstimate(Number(event.target.value) || 1)}
                  className="mt-1.5 h-10 w-full rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-2 text-[12px] outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label htmlFor={minutesId} className="text-[11px] font-medium text-[var(--text-secondary)]">
                  每个番茄分钟
                </label>
                <input
                  id={minutesId}
                  type="number"
                  min={1}
                  max={180}
                  value={focusMinutes}
                  onChange={(event) =>
                    setFocusMinutes(Number(event.target.value) || 30)
                  }
                  className="mt-1.5 h-10 w-full rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-2 text-[12px] outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label htmlFor={priorityId} className="text-[11px] font-medium text-[var(--text-secondary)]">
                  优先级
                </label>
                <select
                  id={priorityId}
                  value={priority}
                  onChange={(event) => setPriority(Number(event.target.value))}
                  className="mt-1.5 h-10 w-full rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-2 text-[12px] outline-none focus:border-[var(--accent)]"
                >
                  <option value={0}>无</option>
                  <option value={1}>低</option>
                  <option value={2}>中</option>
                  <option value={3}>高</option>
                </select>
              </div>
            </div>

            <div className="mt-4">
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
                <Tag size={12} className="text-[var(--text-tertiary)]" />
                标签
              </span>
              {tagsQuery.data?.length ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {tagsQuery.data.map((tag) => {
                    const selected = selectedTagIds.includes(tag.id)
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setSelectedTagIds((current) =>
                            current.includes(tag.id)
                              ? current.filter((id) => id !== tag.id)
                              : [...current, tag.id],
                          )
                        }
                        className="rounded-full border px-2 py-1 text-[10px] font-medium transition-colors"
                        style={{
                          color: selected ? '#fff' : tag.color,
                          backgroundColor: selected ? tag.color : `${tag.color}14`,
                          borderColor: selected ? tag.color : `${tag.color}30`,
                        }}
                      >
                        {tag.name}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className="mt-1.5 text-[10px] text-[var(--text-tertiary)]">
                  还没有标签，可在左侧「标签」区域创建。
                </p>
              )}
            </div>

            <div className="mt-4">
              <label htmlFor={notesId} className="text-[11px] font-medium text-[var(--text-secondary)]">
                备注
              </label>
              <textarea
                id={notesId}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={4}
                maxLength={5000}
                placeholder="补充任务说明…"
                className="mt-1.5 w-full resize-y rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-3 py-2 text-[12px] leading-5 outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="mt-4 rounded-[10px] border border-[var(--border)] bg-[var(--bg-app)] px-3 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[var(--text-secondary)]">
                  <ClockCounterClockwise size={12} className="text-[var(--accent)]" />
                  专注记录
                </span>
                <span className="text-[9px] text-[var(--text-tertiary)]">
                  累计 {task.focusedMs > 0 ? Math.max(1, Math.round(task.focusedMs / 60_000)) : 0} 分钟
                </span>
              </div>
              {historyQuery.data?.length ? (
                <div className="mt-2 space-y-1.5">
                  {historyQuery.data.slice(0, 4).map((session) => (
                    <div
                      key={session.id}
                      className="flex items-center justify-between gap-3 text-[10px]"
                    >
                      <span className="min-w-0 truncate text-[var(--text-tertiary)]">
                        {format(new Date(session.startedAt), 'MM-dd HH:mm')}
                        {session.endedAt ? '' : ' · 进行中'}
                      </span>
                      <span className="shrink-0 tabular-nums text-[var(--text-secondary)]">
                        {Math.max(1, Math.round(session.focusedMs / 60_000))} 分钟
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-[10px] text-[var(--text-tertiary)]">
                  还没有专注记录。
                </p>
              )}
            </div>

            {error && (
              <p className="mt-3 rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-[11px] text-[var(--accent-strong)]">
                {error}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="h-9 rounded-lg px-3 text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  取消
                </button>
              </Dialog.Close>
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded-lg bg-[var(--accent)] px-4 text-[12px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {saving ? '保存中…' : '保存'}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
