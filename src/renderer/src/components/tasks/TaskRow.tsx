import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  Check,
  Clock,
  DotsSixVertical,
  Flag,
  Play,
  Trash,
} from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import type { TaskItem, TaskListSummary } from '@shared/contracts'
import { invalidateTaskData } from '@renderer/lib/queries'
import {
  cn,
  formatDueDateLabel,
  formatMinutes,
  formatTimeRange,
  isDailyListName,
  isOverdue,
  priorityColor,
  todayDateKey,
} from '@renderer/lib/utils'
import { TaskActionsMenu } from './TaskActionsMenu'

type DropPosition = 'before' | 'after'

interface TaskRowProps {
  task: TaskItem
  lists: TaskListSummary[]
  onEdit: (task: TaskItem) => void
  onStartFocus: (task: TaskItem, autoStart?: boolean) => void
  dragging?: boolean
  dragOver?: DropPosition | null
  onContextMenu?: (
    event: React.MouseEvent<HTMLDivElement>,
    task: TaskItem,
  ) => void
  onDragStart?: (event: React.DragEvent<HTMLDivElement>) => void
  onDragEnd?: () => void
  onDragOver?: (event: React.DragEvent<HTMLDivElement>) => void
  onDragLeave?: (event: React.DragEvent<HTMLDivElement>) => void
  onDrop?: (event: React.DragEvent<HTMLDivElement>) => void
}

export function TaskRow({
  task,
  lists,
  onEdit,
  onStartFocus,
  dragging = false,
  dragOver = null,
  onContextMenu,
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
      draggable={!done}
      className={cn(
        'group relative flex min-h-[54px] select-none items-center gap-2.5 border-b border-[var(--border)] px-4 py-2 transition-colors last:border-b-0 hover:bg-[var(--bg-hover)]',
        done && 'bg-[rgba(247,247,250,0.65)]',
        !done && 'cursor-grab active:cursor-grabbing',
        dragging && 'opacity-35',
        dragOver && 'bg-[var(--accent-soft)]',
      )}
      onDoubleClick={() => onEdit(task)}
      onContextMenu={(event) => onContextMenu?.(event, task)}
      onDragStart={!done ? onDragStart : undefined}
      onDragEnd={!done ? onDragEnd : undefined}
      onDragOver={!done ? onDragOver : undefined}
      onDragLeave={!done ? onDragLeave : undefined}
      onDrop={!done ? onDrop : undefined}
    >
      {dragOver && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-x-3 z-10 h-[2px] rounded-full bg-[var(--accent)] shadow-[0_0_8px_rgba(234,97,90,0.45)]',
            dragOver === 'before' ? 'top-0' : 'bottom-0',
          )}
        />
      )}

      <span className="w-3 shrink-0">
        {!done && (
          <span
            aria-hidden="true"
            title="按住任务任意位置拖动排序"
            className="flex h-6 w-3 items-center justify-center text-[var(--text-tertiary)] opacity-0 transition-opacity group-hover:opacity-60"
          >
            <DotsSixVertical size={11} />
          </span>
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
          aria-label="立即开始这个任务的专注"
          title="立即开始专注"
          onClick={() => onStartFocus(task, true)}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-white"
        >
          <Play size={10} weight="fill" />
        </button>
      )}

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => (done ? onEdit(task) : onStartFocus(task))}
          title={done ? '查看已完成任务' : '打开专注页'}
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
        {task.startTime && task.endTime && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] tabular-nums text-[var(--text-secondary)]">
            <Clock size={10} />
            {formatTimeRange(task.startTime, task.endTime)}
          </span>
        )}
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] tabular-nums text-[var(--text-secondary)]">
          {formatMinutes(task.plannedMinutes)}
        </span>
        {!isDailyListName(task.listName) && (
          <span className="hidden max-w-[92px] items-center gap-1 truncate rounded-full px-1.5 py-0.5 text-[10px] text-[var(--text-tertiary)] md:inline-flex">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: task.listColor }}
            />
            <span className="truncate">{task.listName}</span>
          </span>
        )}
      </div>

      {task.dueDate && (overdue || task.dueDate !== todayDateKey()) && (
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
  onStartFocus: (task: TaskItem, autoStart?: boolean) => void
}): ReactNode {
  const queryClient = useQueryClient()
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const [overPosition, setOverPosition] = useState<DropPosition>('after')
  const [contextMenu, setContextMenu] = useState<{
    task: TaskItem
    x: number
    y: number
  } | null>(null)
  const contextMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!contextMenu) return

    function closeMenu(): void {
      setContextMenu(null)
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') closeMenu()
    }
    function onPointerDown(event: PointerEvent): void {
      if (
        contextMenuRef.current &&
        event.target instanceof Node &&
        contextMenuRef.current.contains(event.target)
      ) {
        return
      }
      closeMenu()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', closeMenu)
    window.addEventListener('scroll', closeMenu, true)
    document.addEventListener('pointerdown', onPointerDown)
    requestAnimationFrame(() => {
      contextMenuRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    })

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', closeMenu)
      window.removeEventListener('scroll', closeMenu, true)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [contextMenu])

  function openContextMenu(
    event: React.MouseEvent<HTMLDivElement>,
    task: TaskItem,
  ): void {
    event.preventDefault()
    event.stopPropagation()
    setContextMenu({ task, x: event.clientX, y: event.clientY })
  }

  async function deleteContextTask(): Promise<void> {
    if (!contextMenu) return
    const task = contextMenu.task
    setContextMenu(null)
    const confirmed = window.confirm(`删除任务「${task.title}」？`)
    if (!confirmed) return
    try {
      await window.api.tasks.remove({ id: task.id })
      invalidateTaskData(queryClient)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : '删除任务失败')
    }
  }

  function clearDragState(): void {
    setDraggingId(null)
    setOverId(null)
    setOverPosition('after')
  }

  async function handleDrop(
    event: React.DragEvent<HTMLDivElement>,
    target: TaskItem,
  ): Promise<void> {
    event.preventDefault()
    const sourceId = event.dataTransfer.getData('text/plain')
    const rect = event.currentTarget.getBoundingClientRect()
    const position: DropPosition =
      event.clientY < rect.top + rect.height / 2 ? 'before' : 'after'
    clearDragState()
    if (!sourceId || sourceId === target.id) return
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

  function handleDragStart(
    event: React.DragEvent<HTMLDivElement>,
    task: TaskItem,
  ): void {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', task.id)

    // 用一条干净、带阴影的整行快照作为拖拽影像，拖动时更顺滑。
    const row = event.currentTarget
    const rect = row.getBoundingClientRect()
    const ghost = row.cloneNode(true) as HTMLElement
    ghost.style.position = 'fixed'
    ghost.style.top = '-9999px'
    ghost.style.left = '-9999px'
    ghost.style.width = `${rect.width}px`
    ghost.style.height = `${rect.height}px`
    ghost.style.margin = '0'
    ghost.style.pointerEvents = 'none'
    ghost.style.opacity = '0.96'
    ghost.style.borderRadius = '12px'
    ghost.style.background = 'var(--bg-surface)'
    ghost.style.boxShadow = '0 18px 45px rgba(20, 20, 30, 0.2)'
    ghost.style.transform = 'rotate(0.35deg)'
    ghost.setAttribute('aria-hidden', 'true')
    document.body.appendChild(ghost)
    event.dataTransfer.setDragImage(
      ghost,
      Math.max(8, event.clientX - rect.left),
      Math.max(8, event.clientY - rect.top),
    )
    requestAnimationFrame(() => ghost.remove())

    setDraggingId(task.id)
  }

  function handleDragOver(
    event: React.DragEvent<HTMLDivElement>,
    task: TaskItem,
  ): void {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (draggingId === task.id) {
      setOverId(null)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const position: DropPosition =
      event.clientY < rect.top + rect.height / 2 ? 'before' : 'after'
    setOverId(task.id)
    setOverPosition(position)
  }

  function handleDragLeave(
    event: React.DragEvent<HTMLDivElement>,
    task: TaskItem,
  ): void {
    const nextTarget = event.relatedTarget
    if (
      nextTarget instanceof Node &&
      event.currentTarget.contains(nextTarget)
    ) {
      return
    }
    setOverId((current) => (current === task.id ? null : current))
  }

  return (
    <>
      <div className="surface-card overflow-hidden">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            lists={lists}
            onEdit={onEdit}
            onStartFocus={onStartFocus}
            dragging={draggingId === task.id}
            dragOver={overId === task.id ? overPosition : null}
            onContextMenu={openContextMenu}
            onDragStart={(event) => handleDragStart(event, task)}
            onDragEnd={clearDragState}
            onDragOver={(event) => handleDragOver(event, task)}
            onDragLeave={(event) => handleDragLeave(event, task)}
            onDrop={(event) => void handleDrop(event, task)}
          />
        ))}
      </div>

      {contextMenu &&
        createPortal(
          <div
            ref={contextMenuRef}
            role="menu"
            aria-label={`任务操作 ${contextMenu.task.title}`}
            className="fixed z-[70] w-[196px] rounded-[11px] border border-[var(--border)] bg-[var(--bg-surface)] p-1 shadow-[var(--shadow-menu)]"
            style={{
              left: Math.max(
                8,
                Math.min(contextMenu.x, window.innerWidth - 204),
              ),
              top: Math.max(
                8,
                Math.min(contextMenu.y, window.innerHeight - 88),
              ),
            }}
            onContextMenu={(event) => event.preventDefault()}
          >
            <p className="truncate px-2 py-1.5 text-[10px] text-[var(--text-tertiary)]">
              {contextMenu.task.title}
            </p>
            <button
              type="button"
              role="menuitem"
              onClick={() => void deleteContextTask()}
              className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[12px] text-[var(--accent-strong)] hover:bg-[var(--accent-soft)]"
            >
              <Trash size={13} />
              删除任务
            </button>
          </div>,
          document.body,
        )}
    </>
  )
}
