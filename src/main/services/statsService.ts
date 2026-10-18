import { subDays } from 'date-fns'
import type {
  DailyFocus,
  StatsOverview,
  TopTaskFocus,
} from '../../shared/contracts'
import type { DbHandle } from '../db/client'
import { isoToLocalDateKey, localDateKey } from './dateUtils'

interface SessionRow {
  local_date: string
  task_id: string | null
  task_title: string | null
  focused_ms: number
}

export function getStatsOverview(handle: DbHandle): StatsOverview {
  const today = new Date()
  const days: DailyFocus[] = Array.from({ length: 7 }, (_, index) => ({
    date: localDateKey(subDays(today, 6 - index)),
    minutes: 0,
  }))
  const startDate = days[0]?.date ?? localDateKey(today)

  const sessions = handle.sqlite
    .prepare(
      `
        SELECT
          s.local_date,
          s.task_id,
          t.title AS task_title,
          s.focused_ms
        FROM focus_sessions s
        LEFT JOIN tasks t ON t.id = s.task_id
        WHERE s.local_date >= ?
        ORDER BY s.started_at ASC
      `,
    )
    .all(startDate) as SessionRow[]

  const dayMap = new Map(days.map((day) => [day.date, day]))
  const taskMap = new Map<string, TopTaskFocus>()
  let totalMs = 0

  for (const session of sessions) {
    totalMs += session.focused_ms
    const day = dayMap.get(session.local_date)
    if (day) day.minutes += session.focused_ms / 60_000

    const title =
      session.task_title ??
      (session.task_id === null ? '独立专注' : '已删除任务')
    const key = session.task_id ?? `standalone:${title}`
    const task = taskMap.get(key)
    if (task) {
      task.minutes += session.focused_ms / 60_000
    } else {
      taskMap.set(key, {
        taskId: session.task_id,
        title,
        minutes: session.focused_ms / 60_000,
      })
    }
  }

  for (const day of days) {
    day.minutes = Math.round(day.minutes)
  }

  const completedRows = handle.sqlite
    .prepare(
      `SELECT completed_at FROM tasks
       WHERE status = 'done' AND completed_at IS NOT NULL`,
    )
    .all() as Array<{ completed_at: string }>
  const startKey = days[0]?.date ?? startDate
  const completedTasks = completedRows.filter((row) => {
    const key = isoToLocalDateKey(row.completed_at)
    return key !== null && key >= startKey
  }).length

  const topTasks = [...taskMap.values()]
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 5)
    .map((task) => ({
      ...task,
      minutes: Math.max(1, Math.round(task.minutes)),
    }))

  return {
    days,
    totalMinutes: Math.round(totalMs / 60_000),
    sessionCount: sessions.length,
    completedTasks,
    topTasks,
  }
}
