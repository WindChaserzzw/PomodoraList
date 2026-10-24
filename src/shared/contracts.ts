import { z } from 'zod'

export const milestoneReminderSchema = z.enum(['off', 'toast'])
export type MilestoneReminder = z.infer<typeof milestoneReminderSchema>

export const appSettingsSchema = z.object({
  focusMinutes: z.number().int().min(1).max(180),
  shortBreakMinutes: z.number().int().min(1).max(60),
  longBreakMinutes: z.number().int().min(1).max(120),
  milestoneReminder: milestoneReminderSchema,
  hideCompleted: z.boolean(),
  focusBackground: z.enum(['fern', 'forest', 'dusk']),
  autoStartBreak: z.boolean(),
  autoStartNext: z.boolean(),
  theme: z.enum(['light', 'system']),
})

export type AppSettings = z.infer<typeof appSettingsSchema>
export const updateSettingsInputSchema = appSettingsSchema.partial()
export type UpdateSettingsInput = z.infer<typeof updateSettingsInputSchema>

export const DEFAULT_SETTINGS: AppSettings = {
  focusMinutes: 30,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  milestoneReminder: 'off',
  hideCompleted: false,
  focusBackground: 'fern',
  autoStartBreak: false,
  autoStartNext: false,
  theme: 'light',
}

export interface TaskListSummary {
  id: string
  name: string
  color: string
  icon: string | null
  openTaskCount: number
}

export interface TagItem {
  id: string
  name: string
  color: string
  taskCount: number
}

export interface DatabaseInfo {
  path: string
  sqliteVersion: string
  migrationsApplied: number
  lists: number
}

export interface SystemInfo {
  appVersion: string
  electronVersion: string
  chromeVersion: string
  nodeVersion: string
  platform: string
  arch: string
  isPackaged: boolean
  database: DatabaseInfo
}

export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished'
export type TimerEndReason = 'completed' | 'stopped' | null

export interface TimerSnapshot {
  status: TimerStatus
  taskId: string | null
  taskTitle: string | null
  taskPlannedMinutes: number | null
  totalMs: number
  remainingMs: number
  focusedMs: number
  endReason: TimerEndReason
  updatedAt: number
}

export interface MilestoneEvent {
  taskId: string
  taskTitle: string
  milestone: number
  focusedMinutes: number
}

export interface FocusSessionItem {
  id: string
  taskId: string | null
  taskTitle: string
  mode: string
  focusedMs: number
  startedAt: string
  endedAt: string | null
  endReason: string | null
}

export interface FocusTodayStats {
  totalMinutes: number
  sessions: FocusSessionItem[]
}

export const timerLoadTaskInputSchema = z.object({
  taskId: z.string().min(1),
})

export const taskSessionsInputSchema = z.object({
  taskId: z.string().min(1),
})
export type TaskSessionsInput = z.infer<typeof taskSessionsInputSchema>

export const timerSeekInputSchema = z.object({
  remainingMs: z.number().int().min(1_000).max(3_599_999_000),
})

export const taskViewSchema = z.enum([
  'today',
  'tomorrow',
  'week',
  'planned',
  'completed',
  'tasks',
  'list',
  'tag',
  'search',
])
export type TaskView = z.infer<typeof taskViewSchema>

export const taskStatusSchema = z.enum(['open', 'done'])
export type TaskStatus = z.infer<typeof taskStatusSchema>

export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式必须为 YYYY-MM-DD')
export const timeStringSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, '时间格式必须为 HH:mm')
export const prioritySchema = z.number().int().min(0).max(3)
export type Priority = 0 | 1 | 2 | 3

export const ensureDailyListInputSchema = z.object({
  date: dateStringSchema,
})
export type EnsureDailyListInput = z.infer<typeof ensureDailyListInputSchema>

export const taskListInputSchema = z.object({
  view: taskViewSchema,
  listId: z.string().min(1).optional(),
  tagId: z.string().min(1).optional(),
  query: z.string().trim().max(100).optional(),
})
export type TaskListInput = z.infer<typeof taskListInputSchema>

export const createTaskInputSchema = z.object({
  title: z.string().trim().min(1, '任务标题不能为空').max(200, '标题太长'),
  listId: z.string().min(1).optional(),
  plannedMinutes: z.number().int().min(1).max(720).optional(),
  dueDate: dateStringSchema.nullable().optional(),
  startTime: timeStringSchema.nullable().optional(),
  endTime: timeStringSchema.nullable().optional(),
  priority: prioritySchema.optional(),
  notes: z.string().max(5000, '备注太长').optional(),
  tagIds: z.array(z.string().min(1)).max(12).optional(),
})
export type CreateTaskInput = z.infer<typeof createTaskInputSchema>

export const updateTaskInputSchema = z.object({
  id: z.string().min(1),
  patch: z
    .object({
      title: z.string().trim().min(1, '任务标题不能为空').max(200, '标题太长').optional(),
      listId: z.string().min(1).optional(),
      plannedMinutes: z.number().int().min(1).max(720).optional(),
      dueDate: dateStringSchema.nullable().optional(),
      startTime: timeStringSchema.nullable().optional(),
      endTime: timeStringSchema.nullable().optional(),
      priority: prioritySchema.optional(),
      notes: z.string().max(5000, '备注太长').optional(),
      tagIds: z.array(z.string().min(1)).max(12).optional(),
    })
    .refine((patch) => Object.keys(patch).length > 0, '至少修改一个字段'),
})
export type UpdateTaskInput = z.infer<typeof updateTaskInputSchema>

export const taskIdInputSchema = z.object({ id: z.string().min(1) })
export const setTaskDoneInputSchema = z.object({
  id: z.string().min(1),
  done: z.boolean(),
})

export const reorderInputSchema = z.object({
  id: z.string().min(1),
  targetId: z.string().min(1),
  position: z.enum(['before', 'after']),
})
export type ReorderInput = z.infer<typeof reorderInputSchema>

export const createTagInputSchema = z.object({
  name: z.string().trim().min(1, '标签名称不能为空').max(24, '标签名称太长'),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, '颜色格式不正确')
    .optional(),
})
export type CreateTagInput = z.infer<typeof createTagInputSchema>

export const tagIdInputSchema = z.object({ id: z.string().min(1) })

export const createListInputSchema = z.object({
  name: z.string().trim().min(1, '清单名称不能为空').max(30, '清单名称太长'),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, '颜色格式不正确')
    .optional(),
  icon: z.string().max(30).optional(),
})
export type CreateListInput = z.infer<typeof createListInputSchema>

export const updateListInputSchema = z.object({
  id: z.string().min(1),
  patch: z
    .object({
      name: z.string().trim().min(1, '清单名称不能为空').max(30, '清单名称太长').optional(),
      color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, '颜色格式不正确').optional(),
      icon: z.string().max(30).nullable().optional(),
    })
    .refine((patch) => Object.keys(patch).length > 0, '至少修改一个字段'),
})
export type UpdateListInput = z.infer<typeof updateListInputSchema>

export type TaskItem = {
  id: string
  listId: string
  listName: string
  listColor: string
  title: string
  notes: string
  plannedMinutes: number
  focusedMs: number
  dueDate: string | null
  startTime: string | null
  endTime: string | null
  priority: number
  status: TaskStatus
  completedAt: string | null
  sortKey: string
  tags: TagItem[]
  createdAt: string
  updatedAt: string
}

export interface TodayStats {
  expectedMinutes: number
  pendingCount: number
  focusedMinutes: number
  completedCount: number
}

export interface ViewCount {
  minutes: number
  count: number
}

export interface DashboardStats {
  today: TodayStats
  counts: {
    today: ViewCount
    tomorrow: ViewCount
    week: ViewCount
    planned: ViewCount
    tasks: ViewCount
    completed: ViewCount
  }
}

export interface DailyFocus {
  date: string
  minutes: number
}

export interface TopTaskFocus {
  taskId: string | null
  title: string
  minutes: number
}

export interface StatsOverview {
  days: DailyFocus[]
  totalMinutes: number
  sessionCount: number
  completedTasks: number
  topTasks: TopTaskFocus[]
}

export interface ExportResult {
  path: string
}

export interface BackupResult {
  path: string
}

export interface Api {
  system: {
    getInfo(): Promise<SystemInfo>
  }
  lists: {
    list(): Promise<TaskListSummary[]>
    create(input: CreateListInput): Promise<TaskListSummary>
    update(input: UpdateListInput): Promise<TaskListSummary>
    remove(input: { id: string }): Promise<void>
    reorder(input: ReorderInput): Promise<void>
    ensureDaily(input: EnsureDailyListInput): Promise<TaskListSummary>
  }
  tasks: {
    list(input: TaskListInput): Promise<TaskItem[]>
    create(input: CreateTaskInput): Promise<TaskItem>
    update(input: UpdateTaskInput): Promise<TaskItem>
    setDone(input: { id: string; done: boolean }): Promise<TaskItem>
    remove(input: { id: string }): Promise<void>
    reorder(input: ReorderInput): Promise<void>
  }
  tags: {
    list(): Promise<TagItem[]>
    create(input: CreateTagInput): Promise<TagItem>
    remove(input: { id: string }): Promise<void>
  }
  stats: {
    dashboard(): Promise<DashboardStats>
    focusToday(): Promise<FocusTodayStats>
    overview(): Promise<StatsOverview>
  }
  settings: {
    get(): Promise<AppSettings>
    update(input: UpdateSettingsInput): Promise<AppSettings>
  }
  focus: {
    taskSessions(input: TaskSessionsInput): Promise<FocusSessionItem[]>
  }
  window: {
    toggleFullscreen(): Promise<boolean>
  }
  data: {
    exportJson(): Promise<ExportResult | null>
    backup(): Promise<BackupResult>
    openFolder(): Promise<void>
  }
  timer: {
    get(): Promise<TimerSnapshot>
    loadTask(input: { taskId: string }): Promise<TimerSnapshot>
    detach(): Promise<TimerSnapshot>
    start(): Promise<TimerSnapshot>
    pause(): Promise<TimerSnapshot>
    toggle(): Promise<TimerSnapshot>
    reset(): Promise<TimerSnapshot>
    seek(input: { remainingMs: number }): Promise<TimerSnapshot>
    completeTask(): Promise<TimerSnapshot>
    stop(): Promise<TimerSnapshot>
    onChanged(callback: (snapshot: TimerSnapshot) => void): () => void
    onMilestone(callback: (event: MilestoneEvent) => void): () => void
  }
}
