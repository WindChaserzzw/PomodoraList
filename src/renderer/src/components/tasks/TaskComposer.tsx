import { useEffect, useId, useRef, useState } from 'react'
import { Plus } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { invalidateTaskData, useLists } from '@renderer/lib/queries'
import {
  dailyListName,
  isDailyListName,
  timeRangeMinutes,
  todayDateKey,
  tomorrowDateKey,
} from '@renderer/lib/utils'
import { DurationField } from '@renderer/components/ui/DurationField'
import { ListPicker } from '@renderer/components/ui/ListPicker'
import { SegmentedControl } from '@renderer/components/ui/SegmentedControl'
import { TimeWindowField } from '@renderer/components/ui/TimeWindowField'
import { TomatoCountField } from '@renderer/components/ui/TomatoCountField'

type DateMode = 'today' | 'tomorrow' | 'custom'

interface TaskComposerProps {
  defaultListId?: string
  defaultDueDate?: string | null
  defaultMinutes: number
}

export function TaskComposer({
  defaultListId,
  defaultDueDate = null,
  defaultMinutes,
}: TaskComposerProps) {
  const queryClient = useQueryClient()
  const listsQuery = useLists()
  const lists = listsQuery.data ?? []
  const inputRef = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const durationId = useId()

  const initialDate = defaultDueDate ?? todayDateKey()
  const [title, setTitle] = useState('')
  const [selectedListId, setSelectedListId] = useState(defaultListId ?? '')
  const [dateMode, setDateMode] = useState<DateMode>(() =>
    initialDate === todayDateKey()
      ? 'today'
      : initialDate === tomorrowDateKey()
        ? 'tomorrow'
        : 'custom',
  )
  const [dueDate, setDueDate] = useState(initialDate)
  const [plannedMinutes, setPlannedMinutes] = useState(defaultMinutes)
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const listPickedByUserRef = useRef(Boolean(defaultListId))
  const listSyncIdRef = useRef(0)

  useEffect(() => {
    setPlannedMinutes(defaultMinutes)
  }, [defaultMinutes])

  useEffect(() => {
    setSelectedListId((current) => {
      if (current && lists.some((list) => list.id === current)) return current
      if (defaultListId && lists.some((list) => list.id === defaultListId)) {
        return defaultListId
      }
      const dateList = lists.find((list) => list.name === dailyListName(dueDate))
      return dateList?.id ?? lists[0]?.id ?? ''
    })
  }, [defaultListId, dueDate, lists])

  const selectedList = lists.find((list) => list.id === selectedListId)
  const dateOptions: Array<{ value: DateMode; label: string }> = [
    { value: 'today', label: '今天' },
    { value: 'tomorrow', label: '明天' },
    { value: 'custom', label: '自定义' },
  ]

  async function syncListToDate(date: string): Promise<void> {
    if (listPickedByUserRef.current) return
    const current = lists.find((list) => list.id === selectedListId)
    if (current && !isDailyListName(current.name)) return

    const requestId = ++listSyncIdRef.current
    try {
      const next = await window.api.lists.ensureDaily({ date })
      if (requestId !== listSyncIdRef.current) return
      setSelectedListId(next.id)
      void queryClient.invalidateQueries({ queryKey: ['lists'] })
    } catch (syncError) {
      if (requestId !== listSyncIdRef.current) return
      setError(
        syncError instanceof Error ? syncError.message : '无法准备当天清单',
      )
    }
  }

  function handleDateMode(nextMode: DateMode): void {
    setDateMode(nextMode)
    if (nextMode === 'custom') {
      void syncListToDate(dueDate)
      return
    }
    const nextDate = nextMode === 'today' ? todayDateKey() : tomorrowDateKey()
    setDueDate(nextDate)
    void syncListToDate(nextDate)
  }

  function handleCustomDate(nextDate: string): void {
    if (!nextDate) return
    setDueDate(nextDate)
    void syncListToDate(nextDate)
  }

  function handleTimeWindow(next: {
    startTime: string
    endTime: string
  }): void {
    setStartTime(next.startTime)
    setEndTime(next.endTime)
    const derived = timeRangeMinutes(next.startTime, next.endTime)
    if (derived !== null) {
      setPlannedMinutes(Math.min(720, derived))
    }
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault()
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setError('先写一个任务标题')
      inputRef.current?.focus()
      return
    }
    if (!selectedListId) {
      setError('请先选择一个清单')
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

    setSubmitting(true)
    setError(null)
    try {
      await window.api.tasks.create({
        title: cleanTitle,
        listId: selectedListId,
        plannedMinutes,
        dueDate,
        startTime: startTime || null,
        endTime: endTime || null,
        priority: 0,
      })
      invalidateTaskData(queryClient)
      setTitle('')
      setStartTime('')
      setEndTime('')
      setPlannedMinutes(defaultMinutes)
      inputRef.current?.focus()
    } catch (createError) {
      setError(
        createError instanceof Error ? createError.message : '创建任务失败',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <form onSubmit={(event) => void handleSubmit(event)}>
        <div className="surface-card overflow-hidden">
          <div className="flex items-center gap-3 px-4 pb-3 pt-3.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
              <Plus size={14} weight="bold" />
            </span>
            <label htmlFor={titleId} className="sr-only">
              新任务标题
            </label>
            <input
              id={titleId}
              ref={inputRef}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="接下来要做什么？按回车保存"
              maxLength={200}
              className="h-8 min-w-[140px] flex-1 bg-transparent text-[13px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-tertiary)]"
            />
            <button
              type="submit"
              disabled={submitting || lists.length === 0}
              className="h-8 shrink-0 rounded-full bg-[var(--accent)] px-4 text-[11px] font-semibold text-white shadow-[0_1px_2px_rgba(234,97,90,0.3)] transition-colors hover:bg-[var(--accent-strong)] disabled:opacity-45"
            >
              {submitting ? '保存中…' : '添加'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[rgba(247,247,250,0.66)] px-4 py-2.5">
            <SegmentedControl
              ariaLabel="任务日期"
              value={dateMode}
              options={dateOptions}
              onChange={handleDateMode}
            />

            {dateMode === 'custom' && (
              <input
                type="date"
                aria-label="自定义日期"
                value={dueDate}
                onChange={(event) => handleCustomDate(event.target.value)}
                className="h-8 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-[11px] text-[var(--text-secondary)] outline-none focus:border-[var(--accent)]"
              />
            )}

            <TomatoCountField
              minutes={plannedMinutes}
              pomodoroMinutes={defaultMinutes}
              onChange={setPlannedMinutes}
              testId="composer-tomato-count"
            />

            <DurationField
              inputId={durationId}
              value={plannedMinutes}
              onChange={setPlannedMinutes}
            />

            <TimeWindowField
              startTime={startTime}
              endTime={endTime}
              onChange={handleTimeWindow}
            />

            <div className="ml-auto">
              <ListPicker
                lists={lists}
                value={selectedListId}
                disabled={listsQuery.isLoading || lists.length === 0}
                onChange={(listId) => {
                  listPickedByUserRef.current = true
                  setSelectedListId(listId)
                }}
              />
            </div>
          </div>
        </div>
      </form>

      {selectedList && isDailyListName(selectedList.name) && (
        <p className="mt-1.5 px-2 text-[10px] text-[var(--text-tertiary)]">
          新任务会保存到当天清单「{selectedList.name}」。
        </p>
      )}

      {error && (
        <p className="mt-1.5 px-2 text-[11px] text-[var(--accent-strong)]">
          {error}
        </p>
      )}
    </div>
  )
}
