import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type {
  CreateTaskInput,
  TaskItem,
  TaskListInput,
  UpdateTaskInput,
  ReorderInput,
} from '../../shared/contracts'
import type { DbHandle } from '../db/client'
import { tasks } from '../db/schema'
import {
  currentWeekRange,
  isoToLocalDateKey,
  todayDateKey,
  tomorrowDateKey,
} from './dateUtils'
import { ServiceError } from './errors'
import { ensureDailyList } from './listService'
import {
  assertTagsExist,
  getTagsForTaskIds,
  replaceTaskTags,
} from './tagService'

interface TaskRow {
  id: string
  list_id: string
  list_name: string
  list_color: string
  title: string
  notes: string
  planned_minutes: number
  focused_ms: number
  due_date: string | null
  start_time: string | null
  end_time: string | null
  priority: number
  status: string
  completed_at: string | null
  sort_key: string
  created_at: string
  updated_at: string
}

const TASK_SELECT = `
  SELECT
    t.id,
    t.list_id,
    l.name AS list_name,
    l.color AS list_color,
    t.title,
    t.notes,
    t.planned_minutes,
    t.focused_ms,
    t.due_date,
    t.start_time,
    t.end_time,
    t.priority,
    t.status,
    t.completed_at,
    t.sort_key,
    t.created_at,
    t.updated_at
  FROM tasks t
  JOIN lists l ON l.id = t.list_id
  WHERE t.deleted_at IS NULL
    AND l.deleted_at IS NULL
`

function mapTaskRow(row: TaskRow): TaskItem {
  return {
    id: row.id,
    listId: row.list_id,
    listName: row.list_name,
    listColor: row.list_color,
    title: row.title,
    notes: row.notes,
    plannedMinutes: row.planned_minutes,
    focusedMs: row.focused_ms,
    dueDate: row.due_date,
    startTime: row.start_time,
    endTime: row.end_time,
    priority: row.priority,
    status: row.status === 'done' ? 'done' : 'open',
    completedAt: row.completed_at,
    sortKey: row.sort_key,
    tags: [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function attachTags(handle: DbHandle, items: TaskItem[]): TaskItem[] {
  const tagsByTask = getTagsForTaskIds(
    handle,
    items.map((item) => item.id),
  )
  for (const item of items) {
    item.tags = tagsByTask.get(item.id) ?? []
  }
  return items
}

export function getAllTaskItems(handle: DbHandle): TaskItem[] {
  const rows = handle.sqlite.prepare(TASK_SELECT).all() as TaskRow[]
  return attachTags(handle, rows.map(mapTaskRow))
}

export function getTaskById(handle: DbHandle, id: string): TaskItem {
  const row = handle.sqlite
    .prepare(`${TASK_SELECT} AND t.id = ?`)
    .get(id) as TaskRow | undefined

  if (!row) {
    throw new ServiceError('NOT_FOUND', '任务不存在，可能已被删除')
  }

  return attachTags(handle, [mapTaskRow(row)])[0]
}

function assertListExists(handle: DbHandle, listId: string): void {
  const row = handle.sqlite
    .prepare('SELECT id FROM lists WHERE id = ? AND deleted_at IS NULL')
    .get(listId) as { id: string } | undefined

  if (!row) {
    throw new ServiceError('NOT_FOUND', '目标清单不存在')
  }
}

let lastSortValue = 0

/**
 * 任务排序键严格递增，保证新任务总是追加到列表末尾。
 * 统一使用 15 位补零数字，和迁移/拖拽重排后的键格式一致。
 */
function createSortKey(): string {
  lastSortValue = Math.max(Date.now(), lastSortValue + 1)
  return String(lastSortValue).padStart(15, '0')
}

function validateTimeWindow(
  startTime: string | null,
  endTime: string | null,
): void {
  if ((startTime === null) !== (endTime === null)) {
    throw new ServiceError('VALIDATION', '开始时间和结束时间需要同时填写')
  }
  if (startTime !== null && endTime !== null && endTime <= startTime) {
    throw new ServiceError('VALIDATION', '结束时间需要晚于开始时间')
  }
}

function sortOpen(items: TaskItem[]): TaskItem[] {
  return [...items].sort((a, b) => {
    const bySort = a.sortKey.localeCompare(b.sortKey)
    if (bySort !== 0) return bySort
    const dueA = a.dueDate ?? '9999-12-31'
    const dueB = b.dueDate ?? '9999-12-31'
    if (dueA !== dueB) return dueA.localeCompare(dueB)
    if (a.priority !== b.priority) return b.priority - a.priority
    return a.createdAt.localeCompare(b.createdAt)
  })
}

function sortDone(items: TaskItem[]): TaskItem[] {
  return [...items].sort((a, b) =>
    (b.completedAt ?? '').localeCompare(a.completedAt ?? ''),
  )
}

export function listTasks(handle: DbHandle, input: TaskListInput): TaskItem[] {
  const allTasks = getAllTaskItems(handle)
  const all = input.tagId
    ? allTasks.filter((task) => task.tags.some((tag) => tag.id === input.tagId))
    : allTasks
  const open = all.filter((task) => task.status === 'open')
  const done = all.filter((task) => task.status === 'done')
  const today = todayDateKey()
  const tomorrow = tomorrowDateKey()
  const week = currentWeekRange()

  switch (input.view) {
    case 'today': {
      const dueToday = open.filter(
        (task) => task.dueDate !== null && task.dueDate <= today,
      )
      const completedToday = done.filter(
        (task) => isoToLocalDateKey(task.completedAt) === today,
      )
      return [...sortOpen(dueToday), ...sortDone(completedToday)]
    }
    case 'tomorrow':
      return sortOpen(open.filter((task) => task.dueDate === tomorrow))
    case 'week':
      return sortOpen(
        open.filter(
          (task) =>
            task.dueDate !== null &&
            task.dueDate >= week.start &&
            task.dueDate <= week.end,
        ),
      )
    case 'planned':
      return sortOpen(open.filter((task) => task.dueDate !== null))
    case 'completed':
      return sortDone(done)
    case 'tasks':
      return [...sortOpen(open), ...sortDone(done)]
    case 'tag':
      return [...sortOpen(open), ...sortDone(done)]
    case 'list': {
      if (!input.listId) {
        throw new ServiceError('VALIDATION', '清单视图缺少 listId')
      }
      const listTasks = all.filter((task) => task.listId === input.listId)
      return [
        ...sortOpen(listTasks.filter((task) => task.status === 'open')),
        ...sortDone(listTasks.filter((task) => task.status === 'done')),
      ]
    }
    case 'search': {
      const query = input.query?.trim().toLocaleLowerCase()
      if (!query) return []
      const matches = all.filter((task) =>
        [task.title, task.notes, task.listName].some((value) =>
          value.toLocaleLowerCase().includes(query),
        ),
      )
      return [
        ...sortOpen(matches.filter((task) => task.status === 'open')),
        ...sortDone(matches.filter((task) => task.status === 'done')),
      ]
    }
    default:
      return sortOpen(open)
  }
}

export function createTask(
  handle: DbHandle,
  input: CreateTaskInput,
): TaskItem {
  const id = randomUUID()
  const now = new Date().toISOString()
  const title = input.title.trim()
  const dueDate = input.dueDate ?? todayDateKey()
  const startTime = input.startTime ?? null
  const endTime = input.endTime ?? null

  if (!title) {
    throw new ServiceError('VALIDATION', '任务标题不能为空')
  }

  validateTimeWindow(startTime, endTime)

  // 没有指定清单时，自动落到当天的日期清单（例如「2026.10.24」）。
  const listId = input.listId ?? ensureDailyList(handle, dueDate).id
  assertListExists(handle, listId)

  const tagIds = assertTagsExist(handle, input.tagIds ?? [])
  const create = handle.sqlite.transaction(() => {
    handle.db
      .insert(tasks)
      .values({
        id,
        listId,
        title,
        notes: input.notes ?? '',
        plannedMinutes: input.plannedMinutes ?? 30,
        focusedMs: 0,
        dueDate,
        startTime,
        endTime,
        priority: input.priority ?? 0,
        status: 'open',
        completedAt: null,
        sortKey: createSortKey(),
        createdAt: now,
        updatedAt: now,
      })
      .run()
    if (tagIds.length > 0) {
      replaceTaskTags(handle, id, tagIds)
    }
  })
  create()

  return getTaskById(handle, id)
}

export function updateTask(
  handle: DbHandle,
  input: UpdateTaskInput,
): TaskItem {
  const current = getTaskById(handle, input.id)

  if (input.patch.listId !== undefined) {
    assertListExists(handle, input.patch.listId)
  }

  const nextStartTime =
    input.patch.startTime !== undefined
      ? input.patch.startTime
      : current.startTime
  const nextEndTime =
    input.patch.endTime !== undefined ? input.patch.endTime : current.endTime
  if (input.patch.startTime !== undefined || input.patch.endTime !== undefined) {
    validateTimeWindow(nextStartTime, nextEndTime)
  }

  const updates: {
    title?: string
    listId?: string
    plannedMinutes?: number
    dueDate?: string | null
    startTime?: string | null
    endTime?: string | null
    priority?: number
    notes?: string
    updatedAt: string
  } = { updatedAt: new Date().toISOString() }

  if (input.patch.title !== undefined) {
    const title = input.patch.title.trim()
    if (!title) {
      throw new ServiceError('VALIDATION', '任务标题不能为空')
    }
    updates.title = title
  }
  if (input.patch.listId !== undefined) updates.listId = input.patch.listId
  if (input.patch.plannedMinutes !== undefined) {
    updates.plannedMinutes = input.patch.plannedMinutes
  }
  if (input.patch.dueDate !== undefined) updates.dueDate = input.patch.dueDate
  if (input.patch.startTime !== undefined) updates.startTime = nextStartTime
  if (input.patch.endTime !== undefined) updates.endTime = nextEndTime
  if (input.patch.priority !== undefined) updates.priority = input.patch.priority
  if (input.patch.notes !== undefined) updates.notes = input.patch.notes

  const tagIds =
    input.patch.tagIds !== undefined
      ? assertTagsExist(handle, input.patch.tagIds)
      : null

  const apply = handle.sqlite.transaction(() => {
    handle.db.update(tasks).set(updates).where(eq(tasks.id, current.id)).run()
    if (tagIds !== null) {
      replaceTaskTags(handle, current.id, tagIds)
    }
  })
  apply()

  return getTaskById(handle, current.id)
}

export function setTaskDone(
  handle: DbHandle,
  input: { id: string; done: boolean },
): TaskItem {
  const current = getTaskById(handle, input.id)
  const now = new Date().toISOString()

  handle.db
    .update(tasks)
    .set({
      status: input.done ? 'done' : 'open',
      completedAt: input.done ? (current.completedAt ?? now) : null,
      updatedAt: now,
    })
    .where(eq(tasks.id, current.id))
    .run()

  return getTaskById(handle, current.id)
}

export function removeTask(handle: DbHandle, id: string): void {
  getTaskById(handle, id)
  const now = new Date().toISOString()

  handle.db
    .update(tasks)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(tasks.id, id))
    .run()
}

export function reorderTask(handle: DbHandle, input: ReorderInput): void {
  getTaskById(handle, input.id)
  getTaskById(handle, input.targetId)
  if (input.id === input.targetId) return

  const rows = handle.sqlite
    .prepare(
      `SELECT id FROM tasks
       WHERE deleted_at IS NULL
       ORDER BY sort_key ASC, created_at ASC`,
    )
    .all() as Array<{ id: string }>
  const ids = rows.map((row) => row.id)
  const sourceIndex = ids.indexOf(input.id)
  const targetIndex = ids.indexOf(input.targetId)
  if (sourceIndex === -1 || targetIndex === -1) return

  const [moved] = ids.splice(sourceIndex, 1)
  const insertAt =
    input.position === 'before'
      ? targetIndex > sourceIndex
        ? targetIndex - 1
        : targetIndex
      : targetIndex >= sourceIndex
        ? targetIndex
        : targetIndex + 1
  ids.splice(insertAt, 0, moved)

  const now = new Date().toISOString()
  const update = handle.sqlite.prepare(
    'UPDATE tasks SET sort_key = ?, updated_at = ? WHERE id = ?',
  )
  const apply = handle.sqlite.transaction(() => {
    ids.forEach((id, index) => {
      const key = String(index + 1).padStart(15, '0')
      update.run(key, now, id)
    })
  })
  apply()
}
