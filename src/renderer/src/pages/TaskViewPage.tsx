import { useState } from 'react'
import {
  CheckCircle,
  ListChecks,
  MagnifyingGlass,
  Tag,
  Trash,
} from '@phosphor-icons/react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { TaskItem, TaskView } from '@shared/contracts'
import { EmptyStateIllustration } from '@renderer/components/today/EmptyStateIllustration'
import { PageHeader } from '@renderer/components/layout/PageHeader'
import { TaskComposer } from '@renderer/components/tasks/TaskComposer'
import { TaskEditDialog } from '@renderer/components/tasks/TaskEditDialog'
import { TaskRows } from '@renderer/components/tasks/TaskRow'
import {
  loadTimerTask,
  startTimer,
  useTimerStore,
} from '@renderer/stores/timer'
import {
  invalidateTaskData,
  useLists,
  useSettings,
  useTags,
  useTasks,
} from '@renderer/lib/queries'
import {
  formatMinutes,
  todayDateKey,
  todayLabel,
} from '@renderer/lib/utils'

const VIEW_TITLES: Record<TaskView, string> = {
  today: '未完成',
  tomorrow: '未完成',
  week: '未完成',
  planned: '未完成',
  completed: '已完成',
  tasks: '未完成',
  list: '清单',
  tag: '标签',
  search: '搜索',
}

function taskMinutes(task: TaskItem): number {
  return Math.max(
    0,
    Math.ceil((task.plannedMinutes * 60_000 - task.focusedMs) / 60_000),
  )
}

export function TaskViewPage({ view }: { view: TaskView }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { listId, tagId } = useParams()
  const [searchParams] = useSearchParams()
  const query = searchParams.get('q')?.trim() ?? ''

  const listsQuery = useLists()
  const settingsQuery = useSettings()
  const tagsQuery = useTags()
  const tasksQuery = useTasks({
    view,
    listId: view === 'list' ? listId : undefined,
    tagId: view === 'tag' ? tagId : undefined,
    query: view === 'search' ? query : undefined,
  })

  const [editingTask, setEditingTask] = useState<TaskItem | null>(null)
  const [showDone, setShowDone] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const timer = useTimerStore((state) => state.snapshot)

  const lists = listsQuery.data ?? []
  const focusMinutes = settingsQuery.data?.focusMinutes ?? 30
  const tasks = tasksQuery.data ?? []
  const openTasks = tasks.filter((task) => task.status === 'open')
  const doneTasks = tasks.filter((task) => task.status === 'done')
  const list =
    view === 'list' ? lists.find((item) => item.id === listId) : undefined
  const tag =
    view === 'tag' ? tagsQuery.data?.find((item) => item.id === tagId) : undefined
  const isSearch = view === 'search'
  const canCompose = view === 'tasks' || view === 'list'

  const title =
    view === 'list'
      ? (list?.name ?? '清单')
      : view === 'tag'
        ? (tag?.name ?? '标签')
        : isSearch
          ? '搜索'
          : VIEW_TITLES[view]
  const subtitle = isSearch
    ? query
      ? `“${query}” 的搜索结果`
      : '在标题、备注和清单中搜索'
    : view === 'list'
      ? '清单中的任务；新任务会排到列表底部'
      : view === 'tag'
        ? '按标签筛选任务'
        : `${todayLabel()} · 新任务会排到列表底部`

  const openMinutes = openTasks.reduce(
    (sum, task) => sum + taskMinutes(task),
    0,
  )
  const isEmpty =
    !isSearch &&
    openTasks.length === 0 &&
    tasksQuery.isSuccess

  async function handleDeleteTag(): Promise<void> {
    if (!tag) return
    const confirmed = window.confirm(`删除标签「${tag.name}」？任务不会被删除。`)
    if (!confirmed) return
    try {
      await window.api.tags.remove({ id: tag.id })
      queryClient.setQueryData(['tags'], (current: unknown) =>
        Array.isArray(current)
          ? current.filter((item) => (item as { id: string }).id !== tag.id)
          : current,
      )
      await queryClient.invalidateQueries({ queryKey: ['tags'] })
      await queryClient.invalidateQueries({ queryKey: ['tasks'] })
      navigate('/tasks')
    } catch (deleteError) {
      setActionError(
        deleteError instanceof Error ? deleteError.message : '删除标签失败',
      )
    }
  }

  async function handleStartFocus(
    task: TaskItem,
    autoStart = false,
  ): Promise<void> {
    const active = timer.status === 'running' || timer.status === 'paused'
    const sameTask = timer.taskId === task.id

    // 已经在专注同一个任务时直接进入专注页，不打断当前计时。
    if (active && sameTask) {
      if (autoStart && timer.status === 'paused') {
        const resumed = await startTimer()
        if (!resumed) {
          window.alert('无法继续专注，请重试。')
          return
        }
      }
      navigate(`/focus?taskId=${encodeURIComponent(task.id)}`)
      return
    }

    if (active) {
      const confirmed = window.confirm(
        timer.taskId
          ? '当前有正在进行的专注，切换任务会结束并保存本次专注。继续？'
          : '当前正在进行独立专注，切换任务会结束并保存本次专注。继续？',
      )
      if (!confirmed) return
    }

    // 先载入任务再跳转，确保专注页顶部任务和倒计时时间是同一个任务。
    const loaded = await loadTimerTask(task.id)
    if (!loaded) {
      window.alert('无法载入这个任务，可能已经完成或没有剩余时间。')
      return
    }

    if (autoStart) {
      const started = await startTimer()
      if (!started) {
        window.alert('无法开始专注，请重试。')
        return
      }
    }

    invalidateTaskData(queryClient)
    navigate(`/focus?taskId=${encodeURIComponent(task.id)}`)
  }

  function renderRows(items: TaskItem[]) {
    return (
      <TaskRows
        tasks={items}
        lists={lists}
        onEdit={setEditingTask}
        onStartFocus={handleStartFocus}
      />
    )
  }

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle}>
        <div className="flex items-center gap-2">
          {view === 'tag' && tag && (
            <button
              type="button"
              onClick={() => void handleDeleteTag()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[10px] text-[var(--text-tertiary)] transition-colors hover:text-[var(--accent-strong)]"
            >
              <Trash size={11} />
              删除标签
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-tertiary)]">
            {view === 'tag' && <Tag size={11} style={{ color: tag?.color }} />}
            {openTasks.length} 个待办
            {openTasks.length > 0 && ` · ${formatMinutes(openMinutes)}`}
          </span>
        </div>
      </PageHeader>

      {canCompose && (
        <TaskComposer
          key={view === 'list' ? `list-${listId}` : 'tasks'}
          defaultDueDate={todayDateKey()}
          defaultMinutes={focusMinutes}
        />
      )}

      {tasksQuery.isLoading && (
        <div className="surface-card mt-5 space-y-3 p-5">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="h-10 animate-pulse rounded-lg bg-[var(--bg-subtle)]"
            />
          ))}
        </div>
      )}

      {tasksQuery.isError && (
        <div className="surface-card mt-5 flex items-center justify-between gap-4 px-5 py-4">
          <div>
            <p className="text-[13px] font-medium">任务加载失败</p>
            <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
              {tasksQuery.error.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void tasksQuery.refetch()}
            className="rounded-lg bg-[var(--bg-subtle)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)]"
          >
            重试
          </button>
        </div>
      )}

      {isSearch && !query && tasksQuery.isSuccess && <SearchPrompt />}

      {tasksQuery.isSuccess && !(isSearch && !query) && (
        <>
          {openTasks.length > 0 && (
            <section className="mt-5">
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="text-[12px] font-semibold text-[var(--text-secondary)]">
                  待办
                </h2>
                <span className="text-[10px] text-[var(--text-tertiary)]">
                  {openTasks.length} 项
                </span>
              </div>
              {renderRows(openTasks)}
            </section>
          )}

          {isEmpty && (
            <EmptyView
              variant={view}
              hasDone={doneTasks.length > 0}
              title={
                view === 'list' ? '这个清单还没有任务' : '没有未完成的任务'
              }
              description={
                view === 'list'
                  ? '在上方添加第一个任务，它会出现在列表底部。'
                  : '在上方添加一个任务。完成后它会移到「已完成」。'
              }
            />
          )}

          {isSearch &&
            query &&
            openTasks.length === 0 &&
            doneTasks.length === 0 && (
              <EmptyView
                variant="search"
                hasDone={false}
                title="没有找到匹配的任务"
                description="换个关键词试试，或清空搜索条件。"
              />
            )}

          {showDone && doneTasks.length > 0 && (
            <section className="mt-7">
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="text-[12px] font-semibold text-[var(--text-secondary)]">
                  已完成
                </h2>
                <span className="text-[10px] text-[var(--text-tertiary)]">
                  {doneTasks.length} 项
                </span>
              </div>
              {renderRows(doneTasks)}
            </section>
          )}

          {doneTasks.length > 0 && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setShowDone((current) => !current)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11px] text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-secondary)]"
              >
                <CheckCircle size={12} />
                {showDone
                  ? `隐藏已完成（${doneTasks.length}）`
                  : `查看已完成（${doneTasks.length}）`}
              </button>
            </div>
          )}
        </>
      )}

      {actionError && (
        <p className="mt-3 text-center text-[11px] text-[var(--accent-strong)]">
          {actionError}
        </p>
      )}

      <TaskEditDialog
        task={editingTask}
        lists={lists}
        open={Boolean(editingTask)}
        onOpenChange={(open) => {
          if (!open) setEditingTask(null)
        }}
      />
    </div>
  )
}

function SearchPrompt() {
  return (
    <div className="surface-card mt-5 flex flex-col items-center px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-tertiary)]">
        <MagnifyingGlass size={22} />
      </div>
      <h2 className="mt-4 text-[15px] font-semibold">搜索任务</h2>
      <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
        在左侧搜索框输入标题、备注或清单名。
      </p>
    </div>
  )
}

function EmptyView({
  title,
  description,
  variant,
  hasDone,
}: {
  title: string
  description: string
  variant: TaskView
  hasDone: boolean
}) {
  const Icon = variant === 'search' ? MagnifyingGlass : ListChecks

  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {variant === 'tasks' ? (
        <EmptyStateIllustration />
      ) : (
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-tertiary)]">
          <Icon size={26} />
        </div>
      )}
      <h2 className="mt-3 text-[16px] font-semibold">{title}</h2>
      <p className="mt-1.5 max-w-[340px] text-[12px] leading-5 text-[var(--text-tertiary)]">
        {description}
      </p>
      {hasDone && (
        <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
          已有完成的任务，可在下方展开查看。
        </p>
      )}
    </div>
  )
}
