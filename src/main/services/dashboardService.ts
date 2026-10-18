import type { DashboardStats, TaskItem, ViewCount } from '../../shared/contracts'
import type { DbHandle } from '../db/client'
import {
  currentWeekRange,
  isoToLocalDateKey,
  remainingMinutes,
  todayDateKey,
  tomorrowDateKey,
} from './dateUtils'
import { getAllTaskItems } from './taskService'

function summarize(items: TaskItem[]): ViewCount {
  return {
    minutes: items.reduce((total, task) => total + remainingMinutes(task), 0),
    count: items.length,
  }
}

export function getDashboardStats(handle: DbHandle): DashboardStats {
  const tasks = getAllTaskItems(handle)
  const open = tasks.filter((task) => task.status === 'open')
  const done = tasks.filter((task) => task.status === 'done')
  const today = todayDateKey()
  const tomorrow = tomorrowDateKey()
  const week = currentWeekRange()

  const todayOpen = open.filter(
    (task) => task.dueDate !== null && task.dueDate <= today,
  )
  const tomorrowOpen = open.filter((task) => task.dueDate === tomorrow)
  const weekOpen = open.filter(
    (task) =>
      task.dueDate !== null &&
      task.dueDate >= week.start &&
      task.dueDate <= week.end,
  )
  const plannedOpen = open.filter((task) => task.dueDate !== null)
  const completedToday = done.filter(
    (task) => isoToLocalDateKey(task.completedAt) === today,
  )

  const focusRow = handle.sqlite
    .prepare(
      `SELECT COALESCE(SUM(focused_ms), 0) AS focused_ms
       FROM focus_sessions
       WHERE local_date = ?`,
    )
    .get(today) as { focused_ms: number }

  const todaySummary = summarize(todayOpen)

  return {
    today: {
      expectedMinutes: todaySummary.minutes,
      pendingCount: todaySummary.count,
      focusedMinutes: Math.round(focusRow.focused_ms / 60_000),
      completedCount: completedToday.length,
    },
    counts: {
      today: todaySummary,
      tomorrow: summarize(tomorrowOpen),
      week: summarize(weekOpen),
      planned: summarize(plannedOpen),
      tasks: summarize(open),
      completed: { minutes: 0, count: done.length },
    },
  }
}
