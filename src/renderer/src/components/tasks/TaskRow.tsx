import { useState, type ReactNode } from 'react'
import {
  Check,
  DotsSixVertical,
  Flag,
  Play,
} from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import type { TaskItem, TaskListSummary } from '@shared/contracts'
import { TomatoDots } from '@renderer/components/icons/TomatoMark'
import { invalidateTaskData } from '@renderer/lib/queries'
import {
  cn,
  formatDueDateLabel,
  isOverdue,
  priorityColor,
} from '@renderer/lib/utils'
import { TaskActionsMenu } from './TaskActionsMenu'

interface TaskRowProps {
  task: TaskItem
  lists: TaskListSummary[]
  onEdit: (task: TaskItem) => void
  onStartFocus: (task: TaskItem) => void
  dragging?: boolean
  dragOver?: boolean
  onDragStart?: (event: React.DragEvent<HTMLButtonElement>) => void
  onDragEnd?: () => void
  onDragOver?: (event: React.DragEvent<HTMLDivElement>) => void
  onDragLeave?: () => void
  onDrop?: (event: React.DragEvent<HTMLDivElement>) => void
}

export function TaskRow({
  task,
  lists,
  onEdit,
  onStartFocus,
  dragging = false,
  dragOver = false,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
}: TaskRowProps) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const done = task.status === 'done'
  const overdue = !done && isOverdue(task.dueDate)

  async function toggleDone(): Promise<void> {
    setBusy(true)
    try {
      await window.api.tasks.setDone({ id: task.id, done: !done })
      invalidateTaskData(queryClient)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      data-task-id={task.id}
      data-task-title={task.title}
      className={cn(
        'group flex min-h-[54px] items-center gap-2.5 border-b border-[var(--border)] px-4 py-2 transition-colors last:border-b-0 hover:bg-[var(--bg-hover)]',
        done && 'bg-[rgba(247,247,250,0.65)]',
        dragging && 'opacity-50',
        dragOver && 'bg-[var(--accent-soft)]',
      )}
      onDoubleClick={() => onEdit(task)}
      onDragOver={!done ? onDragOver : undefined}
      onDragLeave={!done ? onDragLeave : undefined}
      onDrop={!done ? onDrop : undefined}
    >
      <span className="w-3 shrink-0">
        {!done && (
          <button
            type="button"
            draggable
            aria-label="拖动任务排序"
            title="拖动排序"
            onClick={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            className="flex h-6 w-3 cursor-grab items-center justify-center text-[var(--text-tertiary)] opacity-0 transition-opacity group-hover:opacity-60 active:cursor-grabbing"
          >
            <DotsSixVertical size={11} />
          </button>
        )}
      </span>
      <button
        type="button"
        aria-label={done ? '标记为未完成' : '标记为完成'}
        disabled={busy}
        onClick={() => void toggleDone()}
        className={cn(
          'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-50',
          done
            ? 'border-[var(--success)] bg-[var(--success)] text-white'
            : 'border-[var(--text-tertiary)] bg-transparent hover:border-[var(--accent)]',
        )}
      >
        {done && <Check size={11} weight="bold" />}
      </button>

      {!done && (
        <button
          type="button"
          aria-label="开始这个任务的专注"
          title="开始这个任务的专注"
          onClick={() => onStartFocus(task)}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-white"
        >
          <Play size={10} weight="fill" />
        </button>
      )}

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => (done ? onEdit(task) : onStartFocus(task))}
          title={done ? '查看已完成任务' : '点击进入专注'}
          className={cn(
            'block max-w-full truncate text-left text-[13px] font-medium text-[var(--text-primary)]',
            done && 'text-[var(--text-tertiary)] line-through',
          )}
        >
          {task.title}
        </button>
        {task.tags.length > 0 && (
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {task.tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  navigate(`/tag/${tag.id}`)
                }}
                onDoubleClick={(event) => event.stopPropagation()}
                className="rounded-full border px-1.5 py-[1px] text-[9px] font-medium transition-opacity hover:opacity-75"
                style={{
                  color: tag.color,
                  backgroundColor: `${tag.color}16`,
                  borderColor: `${tag.color}33`,
                }}
              >
                {tag.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="hidden items-center gap-1.5 sm:flex">
        <TomatoDots count={Math.min(task.estimatePomodoros, 5)} />
        {task.estimatePomodoros > 5 && (
          <span className="text-[10px] text-[var(--text-tertiary)]">
            +{task.estimatePomodoros - 5}
          </span>
        )}
      </div>

      {task.dueDate && (
        <span
          className={cn(
            'shrink-0 rounded-full px-2 py-0.5 text-[10px]',
            overdue
              ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
              : done
                ? 'bg-[var(--bg-subtle)] text-[var(--text-tertiary)]'
                : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
          )}
        >
          {formatDueDateLabel(task.dueDate)}
        </span>
      )}

      {task.priority > 0 && (
        <Flag
          size={13}
          weight="fill"
          color={priorityColor(task.priority)}
          aria-label={`优先级 ${task.priority}`}
          className="shrink-0"
        />
      )}

      <TaskActionsMenu task={task} lists={lists} onEdit={onEdit} />
    </div>
  )
}

export function TaskRows({
  tasks,
  lists,
  onEdit,
  onStartFocus,
}: {
  tasks: TaskItem[]
  lists: TaskListSummary[]
  onEdit: (task: TaskItem) => void
  onStartFocus: (task: TaskItem) => void
}): ReactNode {
  const queryClient = useQueryClient()
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)

  async function handleDrop(
    event: React.DragEvent<HTMLDivElement>,
    target: TaskItem,
  ): Promise<void> {
    event.preventDefault()
    const sourceId = event.dataTransfer.getData('text/plain')
    setOverId(null)
    setDraggingId(null)
    if (!sourceId || sourceId === target.id) return
    const rect = event.currentTarget.getBoundingClientRect()
    const position =
      event.clientY < rect.top + rect.height / 2 ? 'before' : 'after'
    try {
      await window.api.tasks.reorder({
        id: sourceId,
        targetId: target.id,
        position,
      })
      invalidateTaskData(queryClient)
    } catch (error) {
      console.error('[tasks] reorder failed', error)
    }
  }

  return (
    <div className="surface-card overflow-hidden">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          lists={lists}
          onEdit={onEdit}
          onStartFocus={onStartFocus}
          dragging={draggingId === task.id}
          dragOver={overId === task.id}
          onDragStart={(event) => {
            event.stopPropagation()
            event.dataTransfer.effectAllowed = 'move'
            event.dataTransfer.setData('text/plain', task.id)
            setDraggingId(task.id)
          }}
          onDragEnd={() => {
            setDraggingId(null)
            setOverId(null)
          }}
          onDragOver={(event) => {
            event.preventDefault()
            event.dataTransfer.dropEffect = 'move'
            setOverId(task.id)
          }}
          onDragLeave={() =>
            setOverId((current) => (current === task.id ? null : current))
          }
          onDrop={(event) => void handleDrop(event, task)}
        />
      ))}
    </div>
  )
}
