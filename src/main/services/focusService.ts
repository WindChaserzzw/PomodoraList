import type {
  FocusSessionItem,
  FocusTodayStats,
} from '../../shared/contracts'
import type { DbHandle } from '../db/client'
import { todayDateKey } from './dateUtils'

interface FocusSessionRow {
  id: string
  task_id: string | null
  task_title: string | null
  mode: string
  focused_ms: number
  started_at: string
  ended_at: string | null
  end_reason: string | null
}

export function getFocusToday(handle: DbHandle): FocusTodayStats {
  const rows = handle.sqlite
    .prepare(
      `
        SELECT
          s.id,
          s.task_id,
          t.title AS task_title,
          s.mode,
          s.focused_ms,
          s.started_at,
          s.ended_at,
          s.end_reason
        FROM focus_sessions s
        LEFT JOIN tasks t ON t.id = s.task_id
        WHERE s.local_date = ?
        ORDER BY s.started_at DESC
      `,
    )
    .all(todayDateKey()) as FocusSessionRow[]

  const sessions: FocusSessionItem[] = rows.map((row) => ({
    id: row.id,
    taskId: row.task_id,
    taskTitle:
      row.task_title ??
      (row.task_id === null ? '独立专注' : '已删除任务'),
    mode: row.mode,
    focusedMs: row.focused_ms,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    endReason: row.end_reason,
  }))

  const totalMs = sessions.reduce((sum, session) => sum + session.focusedMs, 0)

  return {
    totalMinutes:
      totalMs > 0 ? Math.max(1, Math.round(totalMs / 60_000)) : 0,
    sessions,
  }
}


export function getTaskFocusSessions(
  handle: DbHandle,
  taskId: string,
  limit = 8,
): FocusSessionItem[] {
  const rows = handle.sqlite
    .prepare(
      `
        SELECT
          s.id,
          s.task_id,
          t.title AS task_title,
          s.mode,
          s.focused_ms,
          s.started_at,
          s.ended_at,
          s.end_reason
        FROM focus_sessions s
        LEFT JOIN tasks t ON t.id = s.task_id
        WHERE s.task_id = ?
        ORDER BY s.started_at DESC
        LIMIT ?
      `,
    )
    .all(taskId, limit) as FocusSessionRow[]

  return rows.map((row) => ({
    id: row.id,
    taskId: row.task_id,
    taskTitle:
      row.task_title ??
      (row.task_id === null ? '独立专注' : '已删除任务'),
    mode: row.mode,
    focusedMs: row.focused_ms,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    endReason: row.end_reason,
  }))
}
