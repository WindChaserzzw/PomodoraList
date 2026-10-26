import { randomUUID } from 'node:crypto'
import log from 'electron-log/main'
import type {
  MilestoneEvent,
  TaskItem,
  TimerEndReason,
  TimerSnapshot,
  TimerStatus,
} from '../../shared/contracts'
import type { DbHandle } from '../db/client'
import { localDateKey } from './dateUtils'
import { ServiceError } from './errors'
import { getTaskById } from './taskService'

const DEFAULT_TOTAL_MS = 30 * 60 * 1000
const MIN_MS = 1_000
const MAX_MS = 3_599_999_000
const TICK_MS = 250
const CHECKPOINT_MS = 5_000

type TimerListener = (snapshot: TimerSnapshot) => void
type MilestoneListener = (event: MilestoneEvent) => void

interface TaskContext {
  id: string
  title: string
  plannedMinutes: number
  totalMs: number
  taskFocusedMs: number
}

interface PersistedTimer {
  version: 1
  status: TimerStatus
  taskId: string | null
  totalMs: number
  remainingMs: number
  resetRemainingMs?: number
  focusedMs: number
  sessionId: string | null
  startedAt: string | null
  endReason: TimerEndReason
  updatedAt: string
}

interface FocusSessionCheckpointRow {
  id: string
  task_id: string | null
  focused_ms: number
}

export class TimerService {
  private status: TimerStatus = 'idle'
  private task: TaskContext | null = null
  private defaultTotalMs: number
  private resetRemainingMs: number
  private totalMs: number
  private remainingMs: number
  private focusedMs = 0
  private endReason: TimerEndReason = null
  private sessionId: string | null = null
  private sessionStartedAt: string | null = null
  private segmentStartedAt: number | null = null
  private remainingAtSegmentStart = 0
  private focusedAtSegmentStart = 0
  private ticker: NodeJS.Timeout | null = null
  private lastBroadcastSecond = -1
  private lastCheckpointAt = 0
  private milestoneMode: 'off' | 'toast'
  private lastMilestone = 0
  private readonly listeners = new Set<TimerListener>()
  private readonly milestoneListeners = new Set<MilestoneListener>()
  private readonly finishedListeners = new Set<TimerListener>()

  constructor(
    private readonly handle: DbHandle,
    defaultTotalMs = DEFAULT_TOTAL_MS,
    milestoneMode: 'off' | 'toast' = 'off',
  ) {
    this.defaultTotalMs = Math.max(MIN_MS, defaultTotalMs)
    this.resetRemainingMs = this.defaultTotalMs
    this.totalMs = this.defaultTotalMs
    this.remainingMs = this.defaultTotalMs
    this.milestoneMode = milestoneMode
    this.recover()
  }

  onChange(listener: TimerListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  onMilestone(listener: MilestoneListener): () => void {
    this.milestoneListeners.add(listener)
    return () => this.milestoneListeners.delete(listener)
  }

  onFinished(listener: TimerListener): () => void {
    this.finishedListeners.add(listener)
    return () => this.finishedListeners.delete(listener)
  }

  setMilestoneMode(mode: 'off' | 'toast'): void {
    this.milestoneMode = mode
  }

  setDefaultDuration(totalMs: number): void {
    if (!Number.isFinite(totalMs) || totalMs < MIN_MS) return
    const changed = this.defaultTotalMs !== totalMs
    this.defaultTotalMs = totalMs

    // 其他设置项（背景、提醒等）保存时也会走到这里，值没变就不要重置计时器。
    if (!changed) return

    // 独立专注空闲或刚结束时，立即同步新的番茄时长；
    // 正在运行/暂停的会话保持原时长，避免打断当前专注。
    if (!this.task && this.status !== 'running' && this.status !== 'paused') {
      this.status = 'idle'
      this.resetRemainingMs = totalMs
      this.totalMs = totalMs
      this.remainingMs = totalMs
      this.focusedMs = 0
      this.endReason = null
      this.sessionId = null
      this.sessionStartedAt = null
      this.segmentStartedAt = null
      this.lastBroadcastSecond = -1
      this.lastMilestone = 0
      this.stopTicker()
      this.persist()
      this.emit()
    }
  }

  getSnapshot(): TimerSnapshot {
    let remainingMs = this.remainingMs
    let focusedMs = this.focusedMs

    if (this.status === 'running' && this.segmentStartedAt !== null) {
      const elapsed = Math.max(0, Date.now() - this.segmentStartedAt)
      remainingMs = Math.max(0, this.remainingAtSegmentStart - elapsed)
      focusedMs =
        this.focusedAtSegmentStart +
        Math.min(elapsed, this.remainingAtSegmentStart)
    }

    return {
      status: this.status,
      taskId: this.task?.id ?? null,
      taskTitle: this.task?.title ?? null,
      taskPlannedMinutes: this.task?.plannedMinutes ?? null,
      totalMs: this.totalMs,
      remainingMs,
      focusedMs,
      endReason: this.endReason,
      updatedAt: Date.now(),
    }
  }

  loadTask(taskId: string): TimerSnapshot {
    if (!taskId) {
      throw new ServiceError('VALIDATION', '缺少任务')
    }

    const isSameTask = this.task?.id === taskId
    const task = getTaskById(this.handle, taskId)
    if (task.status === 'done') {
      throw new ServiceError('CONFLICT', '这个任务已经完成')
    }

    // 同任务重新载入时，当前未结算的专注时间也要计入剩余时长。
    const pendingFocusedMs = isSameTask
      ? this.status === 'running'
        ? this.getSnapshot().focusedMs
        : this.status === 'paused'
          ? this.focusedMs
          : 0
      : 0
    const totalMs = task.plannedMinutes * 60_000
    const effectiveFocusedMs = task.focusedMs + pendingFocusedMs
    const remaining = Math.max(0, totalMs - effectiveFocusedMs)
    if (remaining <= 0) {
      throw new ServiceError('CONFLICT', '这个任务没有剩余专注时间')
    }

    const context: TaskContext = {
      id: task.id,
      title: task.title,
      plannedMinutes: task.plannedMinutes,
      totalMs,
      taskFocusedMs: effectiveFocusedMs,
    }

    // 先验证目标任务，再结束当前会话；切换失败时不会破坏正在进行的专注。
    if (this.status === 'running') {
      this.commitSegment()
    }
    if (this.sessionId) {
      this.finalizeSession('stopped')
    }
    this.stopTicker()

    this.task = context
    this.resetRemainingMs = remaining
    this.status = 'idle'
    this.totalMs = remaining
    this.remainingMs = remaining
    this.focusedMs = 0
    this.endReason = null
    this.sessionId = null
    this.sessionStartedAt = null
    this.segmentStartedAt = null
    this.lastBroadcastSecond = -1
    this.lastMilestone = Math.floor(
      context.taskFocusedMs / this.milestoneIntervalMs(),
    )
    this.persist()
    this.emit()
    return this.getSnapshot()
  }

  /**
   * 从任务专注切回「独立专注」：结束当前记录，并把倒计时恢复为默认专注时长。
   */
  detachTask(): TimerSnapshot {
    if (this.status === 'running') {
      this.commitSegment()
    }
    if (this.sessionId) {
      this.finalizeSession('stopped')
    }
    this.stopTicker()

    const total = Math.max(MIN_MS, this.defaultTotalMs)
    this.task = null
    this.status = 'idle'
    this.resetRemainingMs = total
    this.totalMs = total
    this.remainingMs = total
    this.focusedMs = 0
    this.endReason = null
    this.sessionId = null
    this.sessionStartedAt = null
    this.segmentStartedAt = null
    this.lastBroadcastSecond = -1
    this.lastMilestone = 0
    this.persist()
    this.emit()
    return this.getSnapshot()
  }

  start(): TimerSnapshot {
    if (this.status === 'running') {
      return this.getSnapshot()
    }

    if (this.status === 'finished') {
      if (this.task) {
        this.reloadTaskForNextSession()
      } else {
        const next = Math.max(
          MIN_MS,
          this.resetRemainingMs || this.defaultTotalMs,
        )
        this.totalMs = next
        this.remainingMs = next
        this.focusedMs = 0
        this.endReason = null
        this.sessionId = null
        this.sessionStartedAt = null
        this.segmentStartedAt = null
        this.status = 'idle'
        this.lastMilestone = 0
      }
    }

    if (this.remainingMs <= 0) {
      throw new ServiceError(
        'CONFLICT',
        this.task
          ? '这个任务没有剩余专注时间'
          : '倒计时没有剩余时间，请先重置',
      )
    }

    if (!this.sessionId) {
      this.createSession()
    }

    this.status = 'running'
    this.segmentStartedAt = Date.now()
    this.remainingAtSegmentStart = this.remainingMs
    this.focusedAtSegmentStart = this.focusedMs
    this.lastBroadcastSecond = Math.ceil(this.remainingMs / 1000)
    this.lastCheckpointAt = Date.now()
    this.startTicker()
    this.persist()
    this.emit()
    return this.getSnapshot()
  }

  pause(): TimerSnapshot {
    if (this.status !== 'running') {
      return this.getSnapshot()
    }

    this.commitSegment()
    this.status = 'paused'
    this.stopTicker()
    this.checkpointSession()
    this.persist()
    this.emit()
    return this.getSnapshot()
  }

  toggle(): TimerSnapshot {
    if (this.status === 'running') {
      return this.pause()
    }
    return this.start()
  }

  seek(remainingMs: number): TimerSnapshot {
    if (!Number.isFinite(remainingMs) || remainingMs < MIN_MS) {
      throw new ServiceError('VALIDATION', '倒计时至少为 1 秒')
    }
    if (remainingMs > MAX_MS) {
      throw new ServiceError('VALIDATION', '倒计时不能超过 999:59')
    }
    if (this.status === 'running') {
      this.pause()
    }

    if (!this.task) {
      this.remainingMs = Math.round(remainingMs)
      this.totalMs = this.remainingMs
      this.endReason = null
      if (this.sessionId) {
        this.status = 'paused'
      } else {
        this.focusedMs = 0
        this.status = 'idle'
        this.resetRemainingMs = this.remainingMs
      }
      this.segmentStartedAt = null
      this.persist()
      this.emit()
      return this.getSnapshot()
    }

    this.remainingMs = Math.round(remainingMs)
    if (this.status === 'finished') {
      this.status = 'paused'
      this.endReason = null
    }
    if (this.totalMs < this.remainingMs) {
      this.totalMs = this.remainingMs
    }
    this.persist()
    this.emit()
    return this.getSnapshot()
  }

  reset(): TimerSnapshot {
    if (this.status === 'running') {
      this.commitSegment()
    }
    if (this.sessionId) {
      this.finalizeSession('stopped')
    }
    this.stopTicker()

    if (!this.task) {
      const target = Math.max(
        MIN_MS,
        this.resetRemainingMs || this.defaultTotalMs,
      )
      this.status = 'idle'
      this.totalMs = target
      this.remainingMs = target
      this.focusedMs = 0
      this.endReason = null
      this.sessionId = null
      this.segmentStartedAt = null
      this.persist()
      this.emit()
      return this.getSnapshot()
    }

    const task = this.safeGetTask(this.task.id)
    if (!task) {
      this.clearTask()
      return this.getSnapshot()
    }

    const context = this.createTaskContext(task)
    const target =
      task.status === 'done'
        ? 0
        : Math.max(0, Math.min(this.resetRemainingMs, context.totalMs))
    this.task = context
    this.resetRemainingMs = target
    this.totalMs = target
    this.remainingMs = target
    this.focusedMs = 0
    this.endReason = target > 0 ? null : 'completed'
    this.status = target > 0 ? 'idle' : 'finished'
    this.sessionId = null
    this.sessionStartedAt = null
    this.segmentStartedAt = null
    this.lastMilestone = Math.floor(
      context.taskFocusedMs / this.milestoneIntervalMs(),
    )
    this.persist()
    this.emit()
    return this.getSnapshot()
  }

  stop(): TimerSnapshot {
    if (this.status === 'running') {
      this.commitSegment()
    }

    if (this.sessionId) {
      this.finalizeSession('stopped')
    }

    this.stopTicker()
    this.segmentStartedAt = null
    this.status = 'finished'
    this.endReason = 'stopped'
    this.remainingMs = 0
    this.persist()
    this.emit()
    return this.getSnapshot()
  }

  /**
   * 停止当前专注，并把绑定的任务直接标记为已完成（提前完成）。
   * 会话按 completed 结算，方便专注记录与统计保持一致。
   */
  completeTask(): TimerSnapshot {
    if (!this.task) {
      throw new ServiceError('CONFLICT', '当前没有绑定任务')
    }
    if (this.status === 'finished' && this.endReason === 'completed') {
      return this.getSnapshot()
    }
    return this.finishTask({ forceTaskComplete: true, notify: false })
  }

  /** 应用退出时先暂停、结算并持久化，下一次启动恢复为暂停状态。 */
  shutdown(): void {
    try {
      if (this.status === 'running') {
        this.commitSegment()
      }
      if (this.sessionId) {
        this.finalizeSession('stopped')
      }

      const task = this.task ? this.safeGetTask(this.task.id) : null
      if (task) {
        const context = this.createTaskContext(task)
        const remaining = Math.max(0, context.totalMs - context.taskFocusedMs)
        this.task = context
        this.resetRemainingMs = remaining
        this.totalMs = remaining
        this.remainingMs = remaining
        this.focusedMs = 0
        this.status = remaining > 0 ? 'paused' : 'finished'
        this.endReason = remaining > 0 ? null : 'completed'
      } else {
        // Standalone timer: keep the selected duration and restore as paused
        // unless the app was already idle/finished.
        this.focusedMs = 0
        this.sessionId = null
        this.sessionStartedAt = null
        if (this.remainingMs <= 0) {
          this.status = 'finished'
          this.endReason = this.endReason ?? 'completed'
        } else if (this.status === 'idle') {
          this.status = 'idle'
          this.endReason = null
        } else {
          this.status = 'paused'
          this.endReason = null
        }
        this.resetRemainingMs = Math.max(
          MIN_MS,
          this.resetRemainingMs || this.defaultTotalMs,
        )
      }

      this.stopTicker()
      this.segmentStartedAt = null
      this.persist()
    } catch (error) {
      log.error('[timer] shutdown failed', error)
    }
  }

  dispose(): void {
    this.stopTicker()
    this.listeners.clear()
    this.milestoneListeners.clear()
    this.finishedListeners.clear()
  }

  private createTaskContext(task: TaskItem): TaskContext {
    return {
      id: task.id,
      title: task.title,
      plannedMinutes: task.plannedMinutes,
      totalMs: task.plannedMinutes * 60_000,
      taskFocusedMs: task.focusedMs,
    }
  }

  /** 里程碑间隔跟随设置的默认专注时长。 */
  private milestoneIntervalMs(): number {
    return Math.max(60_000, this.defaultTotalMs)
  }

  private safeGetTask(taskId: string): TaskItem | null {
    try {
      return getTaskById(this.handle, taskId)
    } catch {
      return null
    }
  }

  private clearTask(): void {
    this.task = null
    this.status = 'idle'
    this.resetRemainingMs = this.defaultTotalMs
    this.totalMs = this.defaultTotalMs
    this.remainingMs = this.defaultTotalMs
    this.focusedMs = 0
    this.endReason = null
    this.sessionId = null
    this.sessionStartedAt = null
    this.segmentStartedAt = null
    this.persist()
    this.emit()
  }

  private reloadTaskForNextSession(): void {
    if (!this.task) return
    const task = this.safeGetTask(this.task.id)
    if (!task || task.status === 'done') {
      throw new ServiceError('CONFLICT', '这个任务已经完成')
    }
    const context = this.createTaskContext(task)
    const remaining = Math.max(0, context.totalMs - context.taskFocusedMs)
    if (remaining <= 0) {
      throw new ServiceError('CONFLICT', '这个任务没有剩余专注时间')
    }

    this.task = context
    this.resetRemainingMs = remaining
    this.totalMs = remaining
    this.remainingMs = remaining
    this.focusedMs = 0
    this.endReason = null
    this.sessionId = null
    this.sessionStartedAt = null
    this.segmentStartedAt = null
    this.status = 'idle'
    this.lastMilestone = Math.floor(
      context.taskFocusedMs / this.milestoneIntervalMs(),
    )
    this.persist()
  }

  private createSession(): void {
    const now = new Date()
    const sessionId = randomUUID()
    const plannedMs = this.remainingMs
    const startedAt = now.toISOString()
    const mode = this.task ? 'task-total' : 'standalone'

    this.handle.sqlite
      .prepare(
        `INSERT INTO focus_sessions (
          id, task_id, mode, planned_ms, focused_ms,
          started_at, ended_at, end_reason, local_date, created_at
        ) VALUES (?, ?, ?, ?, 0, ?, NULL, NULL, ?, ?)`,
      )
      .run(
        sessionId,
        this.task?.id ?? null,
        mode,
        plannedMs,
        startedAt,
        localDateKey(now),
        startedAt,
      )

    this.sessionId = sessionId
    this.sessionStartedAt = startedAt
  }

  private commitSegment(): void {
    if (this.segmentStartedAt === null) return

    const elapsed = Math.max(0, Date.now() - this.segmentStartedAt)
    const remaining = Math.max(0, this.remainingAtSegmentStart - elapsed)
    this.focusedMs =
      this.focusedAtSegmentStart +
      Math.min(elapsed, this.remainingAtSegmentStart)
    this.remainingMs = remaining
    this.segmentStartedAt = null
    this.lastBroadcastSecond = -1
  }

  private startTicker(): void {
    this.stopTicker()
    this.ticker = setInterval(() => this.tick(), TICK_MS)
  }

  private stopTicker(): void {
    if (this.ticker) {
      clearInterval(this.ticker)
      this.ticker = null
    }
  }

  private tick(): void {
    if (this.status !== 'running' || this.segmentStartedAt === null) return

    const snapshot = this.getSnapshot()
    if (snapshot.remainingMs <= 0) {
      this.complete()
      return
    }

    const second = Math.ceil(snapshot.remainingMs / 1000)
    if (second !== this.lastBroadcastSecond) {
      this.lastBroadcastSecond = second
      this.checkMilestones(snapshot)
      this.emit()
    }

    if (Date.now() - this.lastCheckpointAt >= CHECKPOINT_MS) {
      this.lastCheckpointAt = Date.now()
      this.checkpointSession(snapshot.focusedMs)
      this.persist()
    }
  }

  private checkMilestones(snapshot: TimerSnapshot): void {
    if (!this.task) return
    const perMilestone = this.milestoneIntervalMs()
    if (perMilestone <= 0) return

    const cumulative = this.task.taskFocusedMs + snapshot.focusedMs
    const milestone = Math.floor(cumulative / perMilestone)
    if (milestone <= this.lastMilestone) return

    while (this.lastMilestone < milestone) {
      this.lastMilestone += 1
      if (this.milestoneMode === 'toast') {
        this.emitMilestone({
          taskId: this.task.id,
          taskTitle: this.task.title,
          milestone: this.lastMilestone,
          focusedMinutes: Math.round(cumulative / 60_000),
        })
      }
    }
  }

  private complete(): void {
    if (this.status !== 'running') return
    this.finishTask({ forceTaskComplete: false, notify: true })
  }

  private finishTask(options: {
    forceTaskComplete: boolean
    notify: boolean
  }): TimerSnapshot {
    if (this.status === 'running') {
      this.commitSegment()
    }

    const snapshot = this.getSnapshot()
    this.checkMilestones(snapshot)
    this.remainingMs = 0
    this.status = 'finished'
    this.endReason = 'completed'
    this.stopTicker()

    if (this.sessionId) {
      this.finalizeSession('completed', options.forceTaskComplete)
    } else if (options.forceTaskComplete && this.task) {
      this.markTaskDone(this.task.id)
    }

    this.persist()
    this.emit()
    if (options.notify) {
      for (const listener of this.finishedListeners) {
        listener(this.getSnapshot())
      }
    }
    return this.getSnapshot()
  }

  private markTaskDone(taskId: string): void {
    const now = new Date().toISOString()
    this.handle.sqlite
      .prepare(
        `UPDATE tasks
         SET status = 'done',
             completed_at = COALESCE(completed_at, ?),
             updated_at = ?
         WHERE id = ? AND status = 'open'`,
      )
      .run(now, now, taskId)

    const updated = this.safeGetTask(taskId)
    if (updated) this.task = this.createTaskContext(updated)
  }

  private checkpointSession(focusedMs = this.getSnapshot().focusedMs): void {
    if (!this.sessionId) return
    this.handle.sqlite
      .prepare(
        `UPDATE focus_sessions
         SET focused_ms = ?
         WHERE id = ? AND ended_at IS NULL`,
      )
      .run(Math.round(focusedMs), this.sessionId)
  }

  private finalizeSession(
    reason: 'completed' | 'stopped',
    forceTaskComplete = false,
  ): void {
    if (!this.sessionId) return

    const sessionId = this.sessionId
    const task = this.task
    const focusedMs = Math.round(this.focusedMs)
    const now = new Date().toISOString()

    this.stopTicker()

    const finalize = this.handle.sqlite.transaction(() => {
      this.handle.sqlite
        .prepare(
          `UPDATE focus_sessions
           SET ended_at = ?, focused_ms = ?, end_reason = ?
           WHERE id = ? AND ended_at IS NULL`,
        )
        .run(now, focusedMs, reason, sessionId)

      if (task) {
        const row = this.handle.sqlite
          .prepare(
            'SELECT planned_minutes, focused_ms, status FROM tasks WHERE id = ?',
          )
          .get(task.id) as
          | {
              planned_minutes: number
              focused_ms: number
              status: string
            }
          | undefined

        if (row) {
          const nextFocusedMs = row.focused_ms + Math.max(0, focusedMs)
          const totalMs = row.planned_minutes * 60_000
          const completed =
            row.status === 'open' &&
            (forceTaskComplete || nextFocusedMs >= totalMs)
          this.handle.sqlite
            .prepare(
              `UPDATE tasks
               SET focused_ms = ?, status = ?, completed_at = ?, updated_at = ?
               WHERE id = ?`,
            )
            .run(
              nextFocusedMs,
              completed ? 'done' : row.status,
              completed ? now : null,
              now,
              task.id,
            )
        }
      }
    })

    finalize()
    this.sessionId = null
    this.sessionStartedAt = null
    this.segmentStartedAt = null

    if (task) {
      const updated = this.safeGetTask(task.id)
      if (updated) {
        this.task = this.createTaskContext(updated)
      } else {
        this.task = null
      }
    }
  }

  private persist(): void {
    const state: PersistedTimer = {
      version: 1,
      status: this.status,
      taskId: this.task?.id ?? null,
      totalMs: this.totalMs,
      remainingMs: Math.round(this.remainingMs),
      resetRemainingMs: Math.round(this.resetRemainingMs),
      focusedMs: Math.round(this.focusedMs),
      sessionId: this.sessionId,
      startedAt: this.sessionStartedAt,
      endReason: this.endReason,
      updatedAt: new Date().toISOString(),
    }

    const now = new Date().toISOString()
    this.handle.sqlite
      .prepare(
        `INSERT INTO timer_runtime (id, state_json, updated_at)
         VALUES (1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           state_json = excluded.state_json,
           updated_at = excluded.updated_at`,
      )
      .run(JSON.stringify(state), now)
  }

  private emit(): void {
    const snapshot = this.getSnapshot()
    for (const listener of this.listeners) {
      listener(snapshot)
    }
  }

  private emitMilestone(event: MilestoneEvent): void {
    for (const listener of this.milestoneListeners) {
      listener(event)
    }
  }

  private recover(): void {
    const now = new Date().toISOString()

    try {
      const openSessions = this.handle.sqlite
        .prepare(
          `SELECT id, task_id, focused_ms
           FROM focus_sessions
           WHERE ended_at IS NULL`,
        )
        .all() as FocusSessionCheckpointRow[]

      for (const session of openSessions) {
        const apply = this.handle.sqlite.transaction(() => {
          this.handle.sqlite
            .prepare(
              `UPDATE focus_sessions
               SET ended_at = ?, end_reason = 'crashed'
               WHERE id = ?`,
            )
            .run(now, session.id)

          if (session.task_id) {
            const task = this.handle.sqlite
              .prepare(
                'SELECT planned_minutes, focused_ms, status FROM tasks WHERE id = ?',
              )
              .get(session.task_id) as
              | {
                  planned_minutes: number
                  focused_ms: number
                  status: string
                }
              | undefined
            if (task) {
              const nextFocusedMs = task.focused_ms + Math.max(0, session.focused_ms)
              const totalMs = task.planned_minutes * 60_000
              const completed = nextFocusedMs >= totalMs && task.status === 'open'
              this.handle.sqlite
                .prepare(
                  `UPDATE tasks
                   SET focused_ms = ?, status = ?, completed_at = ?, updated_at = ?
                   WHERE id = ?`,
                )
                .run(
                  nextFocusedMs,
                  completed ? 'done' : task.status,
                  completed ? now : null,
                  now,
                  session.task_id,
                )
            }
          }
        })
        apply()
      }
    } catch (error) {
      log.error('[timer] failed to recover open sessions', error)
    }

    try {
      const row = this.handle.sqlite
        .prepare('SELECT state_json FROM timer_runtime WHERE id = 1')
        .get() as { state_json: string } | undefined
      if (!row) {
        this.persist()
        return
      }

      const state = JSON.parse(row.state_json) as PersistedTimer
      if (!state.taskId) {
        const storedRemaining = Number(state.remainingMs)
        const restoredRemaining = Number.isFinite(storedRemaining)
          ? Math.max(0, Math.min(storedRemaining, MAX_MS))
          : this.defaultTotalMs
        this.task = null
        this.remainingMs = restoredRemaining
        this.totalMs = Math.max(
          restoredRemaining,
          Math.min(Number(state.totalMs) || restoredRemaining, MAX_MS),
        )
        this.resetRemainingMs = Math.max(
          MIN_MS,
          Number(state.resetRemainingMs) ||
            restoredRemaining ||
            this.defaultTotalMs,
        )
        this.focusedMs = 0
        this.sessionId = null
        this.sessionStartedAt = null
        this.segmentStartedAt = null
        this.lastMilestone = 0
        if (restoredRemaining <= 0) {
          this.status = 'finished'
          this.endReason = state.endReason ?? 'completed'
        } else {
          this.status = state.status === 'running' ? 'paused' : state.status
          this.endReason = null
        }
        this.persist()
        return
      }

      const task = this.safeGetTask(state.taskId)
      if (!task) {
        this.clearTask()
        return
      }

      const context = this.createTaskContext(task)
      const taskRemaining = Math.max(0, context.totalMs - context.taskFocusedMs)
      // 提前完成任务时 remainingMs 会被写成 0，但计划时长仍有剩余；
      // 只要任务已经是 done，就必须恢复为 finished，而不是 paused。
      const restoredRemaining =
        task.status === 'done'
          ? 0
          : Math.max(
              0,
              Math.min(
                taskRemaining,
                Number(state.remainingMs) || taskRemaining,
              ),
            )

      this.task = context
      this.resetRemainingMs = Math.max(
        MIN_MS,
        Number(state.resetRemainingMs) || restoredRemaining,
      )
      this.totalMs = Math.max(
        restoredRemaining,
        Math.min(Number(state.totalMs) || restoredRemaining, MAX_MS),
      )
      this.remainingMs = restoredRemaining
      this.focusedMs = 0
      this.endReason = restoredRemaining > 0 ? null : 'completed'
      this.status = restoredRemaining > 0 ? 'paused' : 'finished'
      this.sessionId = null
      this.sessionStartedAt = null
      this.segmentStartedAt = null
      this.lastMilestone = Math.floor(
        context.taskFocusedMs / this.milestoneIntervalMs(),
      )
      this.persist()
    } catch (error) {
      log.error('[timer] failed to restore timer runtime', error)
      this.clearTask()
    }
  }
}
