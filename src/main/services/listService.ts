import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type {
  CreateListInput,
  TaskListSummary,
  UpdateListInput,
  ReorderInput,
} from '../../shared/contracts'
import type { DbHandle } from '../db/client'
import { lists } from '../db/schema'
import { ServiceError } from './errors'

const INBOX_ID = 'inbox'
const DEFAULT_LIST_COLOR = '#EA615A'

interface ListSummaryRow {
  id: string
  name: string
  color: string
  icon: string | null
  open_task_count: number
}

const LIST_SUMMARY_SELECT = `
  SELECT
    l.id,
    l.name,
    l.color,
    l.icon,
    (
      SELECT COUNT(*)
      FROM tasks t
      WHERE t.list_id = l.id
        AND t.status = 'open'
        AND t.deleted_at IS NULL
    ) AS open_task_count
  FROM lists l
  WHERE l.deleted_at IS NULL
`

function mapSummary(row: ListSummaryRow): TaskListSummary {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    icon: row.icon,
    openTaskCount: row.open_task_count,
  }
}

export function listListSummaries(handle: DbHandle): TaskListSummary[] {
  const rows = handle.sqlite
    .prepare(`${LIST_SUMMARY_SELECT} ORDER BY l.sort_key ASC`)
    .all() as ListSummaryRow[]

  return rows.map(mapSummary)
}

export function getListSummaryById(
  handle: DbHandle,
  id: string,
): TaskListSummary {
  const row = handle.sqlite
    .prepare(`${LIST_SUMMARY_SELECT} AND l.id = ?`)
    .get(id) as ListSummaryRow | undefined

  if (!row) {
    throw new ServiceError('NOT_FOUND', '清单不存在，可能已被删除')
  }

  return mapSummary(row)
}

function createSortKey(): string {
  return `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`
}

export function createList(
  handle: DbHandle,
  input: CreateListInput,
): TaskListSummary {
  const now = new Date().toISOString()
  const id = randomUUID()

  handle.db
    .insert(lists)
    .values({
      id,
      name: input.name,
      color: input.color ?? DEFAULT_LIST_COLOR,
      icon: input.icon ?? 'tray',
      sortKey: createSortKey(),
      createdAt: now,
      updatedAt: now,
    })
    .run()

  return getListSummaryById(handle, id)
}

export function updateList(
  handle: DbHandle,
  input: UpdateListInput,
): TaskListSummary {
  getListSummaryById(handle, input.id)

  const updates: {
    name?: string
    color?: string
    icon?: string | null
    updatedAt: string
  } = { updatedAt: new Date().toISOString() }

  if (input.patch.name !== undefined) updates.name = input.patch.name
  if (input.patch.color !== undefined) updates.color = input.patch.color
  if (input.patch.icon !== undefined) updates.icon = input.patch.icon

  handle.db.update(lists).set(updates).where(eq(lists.id, input.id)).run()

  return getListSummaryById(handle, input.id)
}

export function removeList(handle: DbHandle, id: string): void {
  if (id === INBOX_ID) {
    throw new ServiceError('CONFLICT', '收件箱不能删除')
  }

  getListSummaryById(handle, id)

  const now = new Date().toISOString()
  const remove = handle.sqlite.transaction(() => {
    handle.sqlite
      .prepare(
        `UPDATE tasks
         SET list_id = ?, updated_at = ?
         WHERE list_id = ? AND deleted_at IS NULL`,
      )
      .run(INBOX_ID, now, id)
    handle.sqlite
      .prepare(
        `UPDATE lists
         SET deleted_at = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(now, now, id)
  })

  remove()
}

export function reorderList(handle: DbHandle, input: ReorderInput): void {
  getListSummaryById(handle, input.id)
  getListSummaryById(handle, input.targetId)
  if (input.id === input.targetId) return

  const rows = handle.sqlite
    .prepare(
      `SELECT id FROM lists
       WHERE deleted_at IS NULL
       ORDER BY sort_key ASC`,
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

  const width = Math.max(8, String(ids.length).length)
  const now = new Date().toISOString()
  const update = handle.sqlite.prepare(
    'UPDATE lists SET sort_key = ?, updated_at = ? WHERE id = ?',
  )
  const apply = handle.sqlite.transaction(() => {
    ids.forEach((id, index) => {
      const key = String(index + 1).padStart(width, '0')
      update.run(key, now, id)
    })
  })
  apply()
}
