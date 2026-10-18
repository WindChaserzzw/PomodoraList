import { randomUUID } from 'node:crypto'
import type { CreateTagInput, TagItem } from '../../shared/contracts'
import type { DbHandle } from '../db/client'
import { ServiceError } from './errors'

const DEFAULT_TAG_COLOR = '#5B8DEF'

interface TagRow {
  id: string
  name: string
  color: string
  task_count: number
}

const TAG_SELECT = `
  SELECT
    t.id,
    t.name,
    t.color,
    (
      SELECT COUNT(*)
      FROM task_tags tt
      JOIN tasks task ON task.id = tt.task_id
      WHERE tt.tag_id = t.id
        AND task.status = 'open'
        AND task.deleted_at IS NULL
    ) AS task_count
  FROM tags t
`

function mapTag(row: TagRow): TagItem {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    taskCount: row.task_count,
  }
}

export function listTags(handle: DbHandle): TagItem[] {
  const rows = handle.sqlite
    .prepare(`${TAG_SELECT} ORDER BY t.created_at ASC`)
    .all() as TagRow[]
  return rows.map(mapTag)
}

export function createTag(handle: DbHandle, input: CreateTagInput): TagItem {
  const name = input.name.trim()
  if (!name) {
    throw new ServiceError('VALIDATION', '标签名称不能为空')
  }

  const existing = handle.sqlite
    .prepare('SELECT id FROM tags WHERE name = ? COLLATE NOCASE')
    .get(name) as { id: string } | undefined
  if (existing) {
    throw new ServiceError('CONFLICT', '这个标签已经存在')
  }

  const id = randomUUID()
  handle.sqlite
    .prepare('INSERT INTO tags (id, name, color, created_at) VALUES (?, ?, ?, ?)')
    .run(id, name, input.color ?? DEFAULT_TAG_COLOR, new Date().toISOString())

  const row = handle.sqlite
    .prepare(`${TAG_SELECT} WHERE t.id = ?`)
    .get(id) as TagRow
  return mapTag(row)
}

export function removeTag(handle: DbHandle, id: string): void {
  const existing = handle.sqlite
    .prepare('SELECT id FROM tags WHERE id = ?')
    .get(id) as { id: string } | undefined
  if (!existing) {
    throw new ServiceError('NOT_FOUND', '标签不存在')
  }
  handle.sqlite.prepare('DELETE FROM tags WHERE id = ?').run(id)
}

export function getTagsForTaskIds(
  handle: DbHandle,
  taskIds: string[],
): Map<string, TagItem[]> {
  const result = new Map<string, TagItem[]>()
  if (taskIds.length === 0) return result

  const placeholders = taskIds.map(() => '?').join(', ')
  const rows = handle.sqlite
    .prepare(
      `
        SELECT tt.task_id, t.id, t.name, t.color
        FROM task_tags tt
        JOIN tags t ON t.id = tt.tag_id
        WHERE tt.task_id IN (${placeholders})
        ORDER BY t.created_at ASC
      `,
    )
    .all(...taskIds) as Array<{
    task_id: string
    id: string
    name: string
    color: string
  }>

  for (const row of rows) {
    const list = result.get(row.task_id) ?? []
    list.push({
      id: row.id,
      name: row.name,
      color: row.color,
      taskCount: 0,
    })
    result.set(row.task_id, list)
  }
  return result
}

export function assertTagsExist(handle: DbHandle, tagIds: string[]): string[] {
  const unique = [...new Set(tagIds)]
  if (unique.length === 0) return []
  const placeholders = unique.map(() => '?').join(', ')
  const rows = handle.sqlite
    .prepare(`SELECT id FROM tags WHERE id IN (${placeholders})`)
    .all(...unique) as Array<{ id: string }>
  if (rows.length !== unique.length) {
    throw new ServiceError('VALIDATION', '包含不存在的标签')
  }
  return unique
}

export function replaceTaskTags(
  handle: DbHandle,
  taskId: string,
  tagIds: string[],
): void {
  handle.sqlite.prepare('DELETE FROM task_tags WHERE task_id = ?').run(taskId)
  const insert = handle.sqlite.prepare(
    'INSERT INTO task_tags (task_id, tag_id) VALUES (?, ?)',
  )
  for (const tagId of tagIds) {
    insert.run(taskId, tagId)
  }
}
