import { useEffect, useId, useState, type FormEvent } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ClockCounterClockwise, Tag, X } from '@phosphor-icons/react'
import { format } from 'date-fns'
import { useQueryClient } from '@tanstack/react-query'
import type { TaskItem, TaskListSummary } from '@shared/contracts'
import {
  invalidateTaskData,
  useSettings,
  useTags,
  useTaskFocusSessions,
} from '@renderer/lib/queries'
import { timeRangeMinutes } from '@renderer/lib/utils'
import { DurationField } from '@renderer/components/ui/DurationField'
import { ListPicker } from '@renderer/components/ui/ListPicker'
import { SegmentedControl } from '@renderer/components/ui/SegmentedControl'
import { TimeWindowField } from '@renderer/components/ui/TimeWindowField'
import { TomatoCountField } from '@renderer/components/ui/TomatoCountField'

interface TaskEditDialogProps {
  task: TaskItem | null
  lists: TaskListSummary[]
  open: boolean
  onOpenChange: (open: boolean) => void
}

const PRIORITY_OPTIONS = [
  { value: '0', label: '无' },
  { value: '1', label: '低' },
  { value: '2', label: '中' },
  { value: '3', label: '高' },
]

export function TaskEditDialog({
  task,
  lists,
  open,
  onOpenChange,
}: TaskEditDialogProps) {
  const queryClient = useQueryClient()
  const titleId = useId()
  const dueId = useId()
  const durationId = useId()
  const notesId = useId()

  const [title, setTitle] = useState('')
  const [listId, setListId] = useState('')
  const [plannedMinutes, setPlannedMinutes] = useState(30)
  const [dueDate, setDueDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [priority, setPriority] = useState(0)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const historyQuery = useTaskFocusSessions(task?.id, open)
  const tagsQuery = useTags()
  const settingsQuery = useSettings()
  const pomodoroMinutes = settingsQuery.data?.focusMinutes ?? 30
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])

  useEffect(() => {
    if (!open || !task) return
    setTitle(task.title)
    setListId(task.listId)
    setPlannedMinutes(task.plannedMinutes)
    setDueDate(task.dueDate ?? '')
    setStartTime(task.startTime ?? '')
    setEndTime(task.endTime ?? '')
    setPriority(task.priority)
    setNotes(task.notes)
    setSelectedTagIds(task.tags.map((tag) => tag.id))
    setError(null)
  }, [open, task])

  if (!task) return null

  function handleTimeWindow(next: {
    startTime: string
    endTime: string
  }): void {
    setStartTime(next.startTime)
    setEndTime(next.endTime)
    const derived = timeRangeMinutes(next.startTime, next.endTime)
    if (derived !== null) setPlannedMinutes(Math.min(720, derived))
  }

  async function handleSave(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!task) return
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setError('任务标题不能为空')
      return
    }
    if (Boolean(startTime) !== Boolean(endTime)) {
      setError('开始时间和结束时间需要同时填写')
      return
    }
    if (startTime && endTime && endTime <= startTime) {
      setError('结束时间需要晚于开始时间')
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
          plannedMinutes,
          dueDate: dueDate || null,
          startTime: startTime || null,
          endTime: endTime || null,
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
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[88vh] w-[min(560px,calc(100vw-40px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[18px] border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-menu)] focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-[18px] font-semibold tracking-[-0.01em]">
                编辑任务
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                调整清单、番茄数、预计时长和当天时段；专注记录不会被改写。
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
            <label
              htmlFor={titleId}
              className="text-[11px] font-medium text-[var(--text-secondary)]"
            >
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
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  清单
                </span>
                <div className="mt-1.5">
                  <ListPicker
                    lists={lists}
                    value={listId}
                    onChange={setListId}
                    className="h-10 w-full max-w-none justify-between rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-3 text-[12px]"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor={dueId}
                  className="text-[11px] font-medium text-[var(--text-secondary)]"
                >
                  到期日
                </label>
                <input
                  id={dueId}
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-3 text-[12px] outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <div>
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  番茄数
                </span>
                <div className="mt-1.5">
                  <TomatoCountField
                    minutes={plannedMinutes}
                    pomodoroMinutes={pomodoroMinutes}
                    onChange={setPlannedMinutes}
                    testId="edit-tomato-count"
                    className="h-10 w-full justify-center rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)]"
                  />
                </div>
              </div>
              <div>
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  预计时长
                </span>
                <div className="mt-1.5">
                  <DurationField
                    inputId={durationId}
                    value={plannedMinutes}
                    onChange={setPlannedMinutes}
                    className="h-10 w-full justify-start rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-3 text-[12px]"
                  />
                </div>
              </div>
              <div>
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  优先级
                </span>
                <div className="mt-1.5">
                  <SegmentedControl
                    ariaLabel="优先级"
                    value={String(priority)}
                    options={PRIORITY_OPTIONS}
                    onChange={(value) => setPriority(Number(value))}
                    className="h-10 w-full justify-between rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-1.5"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                当天时段
                <span className="ml-1.5 font-normal text-[var(--text-tertiary)]">
                  可选
                </span>
              </span>
              <div className="mt-1.5">
                <TimeWindowField
                  startTime={startTime}
                  endTime={endTime}
                  onChange={handleTimeWindow}
                  className="h-10 w-full justify-between rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] pl-1.5 pr-1"
                />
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
              <label
                htmlFor={notesId}
                className="text-[11px] font-medium text-[var(--text-secondary)]"
              >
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
                  <ClockCounterClockwise
                    size={12}
                    className="text-[var(--accent)]"
                  />
                  专注记录
                </span>
                <span className="text-[9px] text-[var(--text-tertiary)]">
                  累计{' '}
                  {task.focusedMs > 0
                    ? Math.max(1, Math.round(task.focusedMs / 60_000))
                    : 0}{' '}
                  分钟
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
