import { addDays, endOfWeek, format, startOfWeek } from 'date-fns'

export function localDateKey(date = new Date()): string {
  return format(date, 'yyyy-MM-dd')
}

export function todayDateKey(): string {
  return localDateKey()
}

export function tomorrowDateKey(): string {
  return localDateKey(addDays(new Date(), 1))
}

export function currentWeekRange(): { start: string; end: string } {
  const now = new Date()
  return {
    start: localDateKey(startOfWeek(now, { weekStartsOn: 1 })),
    end: localDateKey(endOfWeek(now, { weekStartsOn: 1 })),
  }
}

export function isoToLocalDateKey(iso: string | null | undefined): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return localDateKey(date)
}

export function remainingMinutes(task: {
  plannedMinutes: number
  focusedMs: number
}): number {
  const totalMs = task.plannedMinutes * 60_000
  return Math.max(0, Math.ceil((totalMs - task.focusedMs) / 60_000))
}

/** 每日清单名：2026-10-24 -> 2026.10.24 */
export function dailyListName(dateKey = todayDateKey()): string {
  return dateKey.replaceAll('-', '.')
}

const DAILY_LIST_NAME_PATTERN = /^\d{4}\.\d{2}\.\d{2}$/

export function isDailyListName(name: string): boolean {
  return DAILY_LIST_NAME_PATTERN.test(name)
}
