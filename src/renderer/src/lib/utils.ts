import { clsx, type ClassValue } from 'clsx'
import { addDays, format, parseISO } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

export function dateKey(date = new Date()): string {
  return format(date, 'yyyy-MM-dd')
}

export function todayDateKey(): string {
  return dateKey()
}

export function tomorrowDateKey(): string {
  return dateKey(addDays(new Date(), 1))
}

/** 日期清单名：2026-10-24 -> 2026.10.24 */
export function dailyListName(dateKeyValue = todayDateKey()): string {
  return dateKeyValue.replaceAll('-', '.')
}

export function isDailyListName(name: string): boolean {
  return /^\d{4}\.\d{2}\.\d{2}$/.test(name)
}

export function formatTimeRange(
  startTime: string | null,
  endTime: string | null,
): string {
  if (!startTime || !endTime) return ''
  return `${startTime} – ${endTime}`
}

/** 返回时段分钟数；时间不合法或结束不晚于开始时返回 null。 */
export function timeRangeMinutes(
  startTime: string | null,
  endTime: string | null,
): number | null {
  if (!startTime || !endTime) return null
  const [startHour, startMinute] = startTime.split(':').map(Number)
  const [endHour, endMinute] = endTime.split(':').map(Number)
  if (
    !Number.isFinite(startHour) ||
    !Number.isFinite(startMinute) ||
    !Number.isFinite(endHour) ||
    !Number.isFinite(endMinute)
  ) {
    return null
  }
  const minutes =
    endHour * 60 + endMinute - (startHour * 60 + startMinute)
  return minutes > 0 ? minutes : null
}

export function currentTimeKey(date = new Date()): string {
  return format(date, 'HH:mm')
}

export function todayLabel(date = new Date()): string {
  return format(date, 'M月d日 EEEE', { locale: zhCN })
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}分钟`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours}小时` : `${hours}小时${rest}分钟`
}

export function formatShortDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`
}

export function formatDueDateLabel(dueDate: string | null): string {
  if (!dueDate) return '无日期'
  if (dueDate === todayDateKey()) return '今天'
  if (dueDate === tomorrowDateKey()) return '明天'
  if (dueDate < todayDateKey()) {
    return `逾期 · ${format(parseISO(dueDate), 'M月d日')}`
  }
  return format(parseISO(dueDate), 'M月d日')
}

export function formatDayHeader(date: string): string {
  return format(parseISO(date), 'M月d日 EEEE', { locale: zhCN })
}

export function completedDateKey(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return format(date, 'yyyy-MM-dd')
}

export function isOverdue(dueDate: string | null): boolean {
  return Boolean(dueDate && dueDate < todayDateKey())
}

export function priorityLabel(priority: number): string {
  return ['无', '低', '中', '高'][priority] ?? '无'
}

export function priorityColor(priority: number): string {
  if (priority === 1) return '#34A853'
  if (priority === 2) return '#E7A83E'
  if (priority === 3) return '#EA615A'
  return '#B9BBC0'
}
