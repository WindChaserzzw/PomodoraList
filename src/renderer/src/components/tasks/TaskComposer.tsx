import { useEffect, useId, useRef, useState } from 'react'
import { CaretDown, Minus, Plus } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import {
  invalidateTaskData,
  useLists,
} from '@renderer/lib/queries'
import {
  todayDateKey,
  tomorrowDateKey,
} from '@renderer/lib/utils'

interface TaskComposerProps {
  defaultListId?: string
  defaultDueDate?: string | null
  focusMinutes: number
}

export function TaskComposer({
  defaultListId,
  defaultDueDate = null,
  focusMinutes,
}: TaskComposerProps) {
  const queryClient = useQueryClient()
  const listsQuery = useLists()
  const lists = listsQuery.data ?? []
  const inputRef = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const listId = useId()
  const estimateId = useId()
  const dueId = useId()

  const [title, setTitle] = useState('')
  const [selectedListId, setSelectedListId] = useState(defaultListId ?? '')
  const [estimate, setEstimate] = useState(1)
  const [dueDate, setDueDate] = useState<string | null>(defaultDueDate)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setDueDate(defaultDueDate ?? null)
  }, [defaultDueDate])

  useEffect(() => {
    setSelectedListId((current) => {
      if (current && lists.some((list) => list.id === current)) return current
      return (
        defaultListId ??
        lists.find((list) => list.id === 'inbox')?.id ??
        lists[0]?.id ??
        ''
      )
    })
  }, [defaultListId, lists])

  const dueValue =
    dueDate === todayDateKey()
      ? 'today'
      : dueDate === tomorrowDateKey()
        ? 'tomorrow'
        : 'none'

  function changeDue(value: string): void {
    if (value === 'today') setDueDate(todayDateKey())
    else if (value === 'tomorrow') setDueDate(tomorrowDateKey())
    else setDueDate(null)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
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

    setSubmitting(true)
    setError(null)
    try {
      await window.api.tasks.create({
        title: cleanTitle,
        listId: selectedListId,
        estimatePomodoros: estimate,
        focusMinutes,
        dueDate,
        priority: 0,
      })
      invalidateTaskData(queryClient)
      setTitle('')
      setEstimate(1)
      inputRef.current?.focus()
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : '创建任务失败')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="surface-card flex flex-wrap items-center gap-x-2 gap-y-2 px-3 py-2.5"
      >
        <Plus
          size={18}
          weight="bold"
          className="shrink-0 text-[var(--accent)]"
        />
        <label htmlFor={titleId} className="sr-only">
          新任务标题
        </label>
        <input
          id={titleId}
          ref={inputRef}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="添加任务，按回车保存"
          maxLength={200}
          className="h-8 min-w-[160px] flex-1 bg-transparent text-[13px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-tertiary)]"
        />

        <div className="flex flex-wrap items-center gap-1.5">
          <label htmlFor={listId} className="sr-only">
            清单
          </label>
          <select
            id={listId}
            value={selectedListId}
            onChange={(event) => setSelectedListId(event.target.value)}
            disabled={listsQuery.isLoading || lists.length === 0}
            className="h-8 max-w-[110px] rounded-full bg-[var(--bg-subtle)] px-2.5 text-[11px] text-[var(--text-secondary)] outline-none"
          >
            {lists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name}
              </option>
            ))}
          </select>

          <div
            className="flex h-8 items-center gap-0.5 rounded-full bg-[var(--bg-subtle)] px-1"
            aria-label="预计番茄数"
          >
            <span id={estimateId} className="sr-only">
              预计番茄数
            </span>
            <button
              type="button"
              aria-label="减少番茄数"
              disabled={estimate <= 1}
              onClick={() => setEstimate((value) => Math.max(1, value - 1))}
              className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-tertiary)] hover:bg-white hover:text-[var(--text-primary)] disabled:opacity-30"
            >
              <Minus size={11} weight="bold" />
            </button>
            <span className="min-w-[22px] text-center text-[11px] font-medium tabular-nums text-[var(--text-secondary)]">
              {estimate}
            </span>
            <button
              type="button"
              aria-label="增加番茄数"
              disabled={estimate >= 99}
              onClick={() => setEstimate((value) => Math.min(99, value + 1))}
              className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-tertiary)] hover:bg-white hover:text-[var(--text-primary)] disabled:opacity-30"
            >
              <Plus size={11} weight="bold" />
            </button>
          </div>

          <label htmlFor={dueId} className="sr-only">
            到期日
          </label>
          <div className="relative">
            <select
              id={dueId}
              value={dueValue}
              onChange={(event) => changeDue(event.target.value)}
              className="h-8 appearance-none rounded-full bg-[var(--bg-subtle)] py-0 pl-2.5 pr-6 text-[11px] text-[var(--text-secondary)] outline-none"
            >
              <option value="none">无日期</option>
              <option value="today">今天</option>
              <option value="tomorrow">明天</option>
            </select>
            <CaretDown
              size={10}
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || lists.length === 0}
            className="h-8 rounded-full bg-[var(--accent)] px-3 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-45"
          >
            {submitting ? '保存中…' : '添加'}
          </button>
        </div>
      </form>

      {error && (
        <p className="mt-1 px-2 text-[11px] text-[var(--accent-strong)]">
          {error}
        </p>
      )}
    </div>
  )
}
