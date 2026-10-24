import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core'

const timestamps = {
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
}

export const lists = sqliteTable(
  'lists',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    color: text('color').notNull().default('#EA615A'),
    icon: text('icon'),
    sortKey: text('sort_key').notNull(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
    deletedAt: text('deleted_at'),
  },
  (table) => [index('idx_lists_sort').on(table.sortKey)],
)

export const tasks = sqliteTable(
  'tasks',
  {
    id: text('id').primaryKey(),
    listId: text('list_id')
      .notNull()
      .references(() => lists.id),
    title: text('title').notNull(),
    notes: text('notes').notNull().default(''),
    // 旧版番茄模型字段保留，仅用于兼容历史数据；新逻辑以 plannedMinutes 为准。
    estimatePomodoros: integer('estimate_pomodoros').notNull().default(1),
    focusMinutes: integer('focus_minutes').notNull().default(30),
    plannedMinutes: integer('planned_minutes').notNull().default(30),
    focusedMs: integer('focused_ms').notNull().default(0),
    dueDate: text('due_date'),
    startTime: text('start_time'),
    endTime: text('end_time'),
    priority: integer('priority').notNull().default(0),
    status: text('status').notNull().default('open'),
    completedAt: text('completed_at'),
    sortKey: text('sort_key').notNull(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
    deletedAt: text('deleted_at'),
  },
  (table) => [
    index('idx_tasks_view').on(table.status, table.dueDate, table.deletedAt),
    index('idx_tasks_list').on(table.listId, table.status, table.sortKey),
  ],
)

export const focusSessions = sqliteTable(
  'focus_sessions',
  {
    id: text('id').primaryKey(),
    taskId: text('task_id').references(() => tasks.id),
    mode: text('mode').notNull(),
    plannedMs: integer('planned_ms').notNull(),
    focusedMs: integer('focused_ms').notNull(),
    startedAt: text('started_at').notNull(),
    endedAt: text('ended_at'),
    endReason: text('end_reason'),
    localDate: text('local_date').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    index('idx_sessions_date').on(table.localDate),
    index('idx_sessions_task').on(table.taskId, table.startedAt),
  ],
)

export const tags = sqliteTable('tags', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  color: text('color').notNull(),
  createdAt: text('created_at').notNull(),
})

export const taskTags = sqliteTable(
  'task_tags',
  {
    taskId: text('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    tagId: text('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.taskId, table.tagId] })],
)

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  valueJson: text('value_json').notNull(),
  updatedAt: text('updated_at').notNull(),
})

export const timerRuntime = sqliteTable('timer_runtime', {
  id: integer('id').primaryKey(),
  stateJson: text('state_json').notNull(),
  updatedAt: text('updated_at').notNull(),
})

export type ListRow = typeof lists.$inferSelect
export type TaskRow = typeof tasks.$inferSelect
export type FocusSessionRow = typeof focusSessions.$inferSelect
export type SettingRow = typeof settings.$inferSelect
