import { useMemo, useState } from 'react'
import {
  CheckCircle,
  MagnifyingGlass,
  Tag,
  Trash,
  Tray,
} from '@phosphor-icons/react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { TaskItem, TaskView } from '@shared/contracts'
import { EmptyStateIllustration } from '@renderer/components/today/EmptyStateIllustration'
import { PageHeader } from '@renderer/components/layout/PageHeader'
import { StatsStrip } from '@renderer/components/today/StatsStrip'
import { TaskComposer } from '@renderer/components/tasks/TaskComposer'
import { TaskEditDialog } from '@renderer/components/tasks/TaskEditDialog'
import { TaskRows } from '@renderer/components/tasks/TaskRow'
import { loadTimerTask, useTimerStore } from '@renderer/stores/timer'
import {
  useDashboard,
  useLists,
  useSettings,
  useTags,
  useTasks,
} from '@renderer/lib/queries'
import {
  completedDateKey,
  formatDayHeader,
  formatMinutes,
  todayDateKey,
  todayLabel,
  tomorrowDateKey,
} from '@renderer/lib/utils'

const VIEW_TITLES: Record<TaskView, string> = {
  today: '今天',
  tomorrow: '明天',
  week: '本周',
  planned: '已计划',
  completed: '已完成',
  tasks: '任务',
  list: '清单',
  tag: '标签',
  search: '搜索',
}

function taskMinutes(task: TaskItem): number {
  return Math.max(
    0,
    Math.ceil(
      (task.estimatePomodoros * task.focusMinutes * 60_000 - task.focusedMs) /
        60_000,
    ),
  )
}

function groupTasks(
  tasks: TaskItem[],
  getKey: (task: TaskItem) => string | null,
): Array<[string, TaskItem[]]> {
  const groups = new Map<string, TaskItem[]>()
  for (const task of tasks) {
    const key = getKey(task) ?? 'unknown'
    const group = groups.get(key)
    if (group) group.push(task)
    else groups.set(key, [task])
  }
  return [...groups.entries()]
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
  const dashboardQuery = useDashboard()
  const tasksQuery = useTasks({
    view,
    listId: view === 'list' ? listId : undefined,
    tagId: view === 'tag' ? tagId : undefined,
    query: view === 'search' ? query : undefined,
  })

  const [editingTask, setEditingTask] = useState<TaskItem | null>(null)
  const [hideError, setHideError] = useState<string | null>(null)
  const timer = useTimerStore((state) => state.snapshot)

  const lists = listsQuery.data ?? []
  const settings = settingsQuery.data
  const focusMinutes = settings?.focusMinutes ?? 30
  const hideCompleted = settings?.hideCompleted ?? false
  const tasks = tasksQuery.data ?? []
  const openTasks = tasks.filter((task) => task.status === 'open')
  const doneTasks = tasks.filter((task) => task.status === 'done')
  const list = view === 'list' ? lists.find((item) => item.id === listId) : undefined
  const tag = view === 'tag' ? tagsQuery.data?.find((item) => item.id === tagId) : undefined
  const isSearch = view === 'search'
  const isCompleted = view === 'completed'
  const canCompose =
    view === 'today' ||
    view === 'tomorrow' ||
    view === 'week' ||
    view === 'planned' ||
    view === 'tasks' ||
    view === 'list'

  const title =
    view === 'list'
      ? (list?.name ?? '清单')
      : view === 'tag'
        ? (tag?.name ?? '标签')
        : VIEW_TITLES[view]
  const subtitle =
    view === 'today'
      ? todayLabel()
      : view === 'tomorrow'
        ? '明天到期的任务'
        : view === 'week'
          ? '本周一到周日'
          : view === 'planned'
            ? '所有有到期日的任务'
            : view === 'completed'
              ? '按完成日期分组'
              : view === 'tasks'
                ? '全部未完成任务'
                : view === 'list'
                  ? '清单中的任务'
                  : view === 'tag'
                    ? '按标签筛选任务'
                    : query
                    ? `“${query}” 的搜索结果`
                    : '在标题、备注和清单中搜索'

  const defaultDueDate =
    view === 'today' || view === 'week' || view === 'planned'
      ? todayDateKey()
      : view === 'tomorrow'
        ? tomorrowDateKey()
        : null
  const defaultListId =
    view === 'list'
      ? listId
      : (lists.find((item) => item.id === 'inbox')?.id ?? lists[0]?.id)

  const openMinutes = openTasks.reduce((sum, task) => sum + taskMinutes(task), 0)
  const visibleDone = hideCompleted && !isCompleted ? [] : doneTasks
  const openGroups = useMemo(() => {
    if (view === 'week' || view === 'planned') {
      return groupTasks(openTasks, (task) => task.dueDate)
    }
    return null
  }, [openTasks, view])
  const completedGroups = useMemo(
    () => groupTasks(doneTasks, (task) => completedDateKey(task.completedAt)),
    [doneTasks],
  )

  const isEmpty =
    !isCompleted &&
    openTasks.length === 0 &&
    visibleDone.length === 0 &&
    !(isSearch && !query) &&
    tasksQuery.isSuccess

  async function toggleHideCompleted(): Promise<void> {
    setHideError(null)
    try {
      const next = await window.api.settings.update({
        hideCompleted: !hideCompleted,
      })
      queryClient.setQueryData(['settings'], next)
    } catch (error) {
      setHideError(error instanceof Error ? error.message : '设置保存失败')
    }
  }

  async function handleDeleteTag(): Promise<void> {
    if (!tag) return
    const confirmed = window.confirm(`删除标签「${tag.name}」？任务不会被删除。`)
    if (!confirmed) return
    try {
      await window.api.tags.remove({ id: tag.id })
      queryClient.setQueryData(['tags'], (current: unknown) =>
        Array.isArray(current) ? current.filter((item) => (item as { id: string }).id !== tag.id) : current,
      )
      await queryClient.invalidateQueries({ queryKey: ['tags'] })
      await queryClient.invalidateQueries({ queryKey: ['tasks'] })
      navigate('/today')
    } catch (deleteError) {
      setHideError(deleteError instanceof Error ? deleteError.message : '删除标签失败')
    }
  }

  async function handleStartFocus(task: TaskItem): Promise<void> {
    if (
      (timer.status === 'running' || timer.status === 'paused') &&
      timer.taskId &&
      timer.taskId !== task.id
    ) {
      const confirmed = window.confirm(
        '当前有正在进行的专注，切换任务会结束并保存本次专注。继续？',
      )
      if (!confirmed) return
      await loadTimerTask(task.id)
    }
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
            {isCompleted
              ? `${doneTasks.length} 个已完成`
              : `${openTasks.length} 个待办`}
          </span>
        </div>
      </PageHeader>

      {view === 'today' && <StatsStrip stats={dashboardQuery.data?.today} />}

      {canCompose && (
        <div className="mt-4">
          <TaskComposer
            key={view === 'list' ? `list-${listId}` : view}
            defaultListId={defaultListId}
            defaultDueDate={defaultDueDate}
            focusMinutes={focusMinutes}
          />
        </div>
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

      {isSearch && !query && tasksQuery.isSuccess && (
        <SearchPrompt />
      )}

      {tasksQuery.isSuccess && !(isSearch && !query) && (
        <>
          {isCompleted ? (
            <CompletedSections
              groups={completedGroups}
              total={doneTasks.length}
              renderRows={renderRows}
            />
          ) : (
            <>
              {openTasks.length > 0 && (
                <section className="mt-5">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <h2 className="text-[12px] font-semibold text-[var(--text-secondary)]">
                      任务
                    </h2>
                    <span className="text-[10px] text-[var(--text-tertiary)]">
                      {openTasks.length} 项 · {formatMinutes(openMinutes)}
                    </span>
                  </div>
                  {openGroups
                    ? openGroups.map(([date, items]) => (
                        <div key={date} className="mb-4">
                          <div className="mb-2 px-1 text-[11px] font-medium text-[var(--text-tertiary)]">
                            {date === 'unknown'
                              ? '未安排日期'
                              : formatDayHeader(date)}
                          </div>
                          {renderRows(items)}
                        </div>
                      ))
                    : renderRows(openTasks)}
                </section>
              )}

              {visibleDone.length > 0 && (
                <section className="mt-7">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <h2 className="text-[12px] font-semibold text-[var(--text-secondary)]">
                      已完成
                    </h2>
                    <span className="text-[10px] text-[var(--text-tertiary)]">
                      {visibleDone.length} 项
                    </span>
                  </div>
                  {renderRows(visibleDone)}
                </section>
              )}

              {(view === 'today' || view === 'list' || view === 'search') &&
                doneTasks.length > 0 && (
                  <div className="mt-4 flex justify-center">
                    <button
                      type="button"
                      onClick={() => void toggleHideCompleted()}
                      className="rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11px] text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-secondary)]"
                    >
                      {hideCompleted
                        ? `显示已完成（${doneTasks.length}）`
                        : `隐藏已完成任务（${doneTasks.length}）`}
                    </button>
                  </div>
                )}

              {isEmpty && (
                <EmptyView
                  title={emptyTitle(view, query)}
                  description={emptyDescription(view, query)}
                  variant={view}
                />
              )}

              {openTasks.length === 0 && visibleDone.length > 0 && !isCompleted && (
                <p className="mt-4 text-center text-[11px] text-[var(--text-tertiary)]">
                  当前没有待办任务，可以从上方添加一个新的。
                </p>
              )}
            </>
          )}
        </>
      )}

      {hideError && (
        <p className="mt-3 text-center text-[11px] text-[var(--accent-strong)]">
          {hideError}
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

function CompletedSections({
  groups,
  total,
  renderRows,
}: {
  groups: Array<[string, TaskItem[]]>
  total: number
  renderRows: (items: TaskItem[]) => React.ReactNode
}) {
  if (total === 0) {
    return (
      <EmptyView
        title="还没有完成的任务"
        description="完成第一个任务后，它会出现在这里。"
        variant="completed"
      />
    )
  }

  return (
    <section className="mt-5">
      {groups.map(([date, items]) => (
        <div key={date} className="mb-4">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[11px] font-medium text-[var(--text-tertiary)]">
              {date === 'unknown' ? '更早' : formatDayHeader(date)}
            </span>
            <span className="text-[10px] text-[var(--text-tertiary)]">
              {items.length} 项
            </span>
          </div>
          {renderRows(items)}
        </div>
      ))}
    </section>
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
}: {
  title: string
  description: string
  variant: TaskView
}) {
  const Icon =
    variant === 'completed'
      ? CheckCircle
      : variant === 'search'
        ? MagnifyingGlass
        : Tray

  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {variant === 'today' ? (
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
    </div>
  )
}

function emptyTitle(view: TaskView, query: string): string {
  if (view === 'today') return '今天还没有任务'
  if (view === 'tomorrow') return '明天还没有任务'
  if (view === 'week') return '本周还没有任务'
  if (view === 'planned') return '还没有计划中的任务'
  if (view === 'completed') return '还没有完成的任务'
  if (view === 'search') return query ? '没有找到匹配的任务' : '搜索任务'
  if (view === 'list') return '这个清单还没有任务'
  if (view === 'tag') return '这个标签还没有任务'
  return '还没有任务'
}

function emptyDescription(view: TaskView, query: string): string {
  if (view === 'today') return '在上方添加一个任务，默认会安排到今天。'
  if (view === 'tomorrow') return '添加任务并选择“明天”，它会出现在这里。'
  if (view === 'week') return '本周的任务会按到期日汇总。'
  if (view === 'planned') return '给任务设置到期日后，它会出现在这里。'
  if (view === 'completed') return '完成第一个任务后，它会出现在这里。'
  if (view === 'search') {
    return query ? '换个关键词试试，或清空搜索条件。' : '在左侧搜索框输入关键词。'
  }
  if (view === 'list') return '在这个清单里添加第一个任务。'
  if (view === 'tag') return '在任务编辑中给任务加上这个标签。'
  return '从上方输入框添加第一个任务。'
}
