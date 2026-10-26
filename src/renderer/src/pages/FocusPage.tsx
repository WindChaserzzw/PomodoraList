import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { format } from 'date-fns'
import {
  ArrowLeft,
  ArrowCounterClockwise,
  ArrowsOut,
  Check,
  CheckCircle,
  Clock,
  Pause,
  Play,
  Stop,
} from '@phosphor-icons/react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { TaskItem } from '@shared/contracts'
import { BackgroundPopover } from '@renderer/components/focus/BackgroundPopover'
import { FocusProgressRing } from '@renderer/components/focus/FocusProgressRing'
import { FocusTaskPicker } from '@renderer/components/focus/FocusTaskPicker'
import { PomodoroDurationPopover } from '@renderer/components/focus/PomodoroDurationPopover'
import { WhiteNoisePopover } from '@renderer/components/focus/WhiteNoisePopover'
import { TomatoDots } from '@renderer/components/icons/TomatoMark'
import {
  invalidateTaskData,
  useFocusToday,
  useSettings,
  useTasks,
} from '@renderer/lib/queries'
import {
  focusBackgroundOption,
  type FocusBackground,
} from '@renderer/lib/focusBackgrounds'
import {
  cn,
  formatDueDateLabel,
  formatMinutes,
  formatTimeRange,
  todayDateKey,
} from '@renderer/lib/utils'
import {
  completeTimerTask,
  detachTimerTask,
  formatTimer,
  loadTimerTask,
  pauseTimer,
  resetTimer,
  seekTimer,
  startTimer,
  useTimerStore,
} from '@renderer/stores/timer'

export function FocusPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTaskId = searchParams.get('taskId')
  const snapshot = useTimerStore((state) => state.snapshot)
  const tasksQuery = useTasks({ view: 'tasks' })
  const focusTodayQuery = useFocusToday()
  const settingsQuery = useSettings()
  const queryClient = useQueryClient()

  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null)
  const [autoAdvanceTaskId, setAutoAdvanceTaskId] = useState<string | null>(
    null,
  )
  const [hoursDraft, setHoursDraft] = useState('')
  const [minutesDraft, setMinutesDraft] = useState('')
  const [secondsDraft, setSecondsDraft] = useState('')
  const hourRef = useRef<HTMLInputElement>(null)
  const minuteRef = useRef<HTMLInputElement>(null)
  const secondRef = useRef<HTMLInputElement>(null)
  const hourOverwriteRef = useRef(true)
  const minuteOverwriteRef = useRef(true)
  const secondOverwriteRef = useRef(true)
  const editorRef = useRef<HTMLDivElement>(null)
  const attemptedTaskRef = useRef<string | null>(null)
  const previousStatusRef = useRef(snapshot.status)
  const previousOpenTasksRef = useRef<TaskItem[]>([])

  const isMac = document.documentElement.dataset.platform === 'darwin'
  const background = focusBackgroundOption(settingsQuery.data?.focusBackground)
  const openTasks = (tasksQuery.data ?? []).filter(
    (task) => task.status === 'open',
  )
  const todayKey = todayDateKey()
  const todayTasks = openTasks.filter((task) => task.dueDate === todayKey)
  const otherTasks = openTasks.filter((task) => task.dueDate !== todayKey)
  const currentTask = openTasks.find((task) => task.id === snapshot.taskId)
  const running = snapshot.status === 'running'
  const paused = snapshot.status === 'paused'
  const finished = snapshot.status === 'finished'
  const progress =
    snapshot.totalMs > 0
      ? Math.min(1, Math.max(0, snapshot.remainingMs / snapshot.totalMs))
      : 0
  const pomodoroMinutes = settingsQuery.data?.focusMinutes ?? 30
  const tomatoCount = Math.max(
    1,
    Math.ceil(snapshot.totalMs / Math.max(1, pomodoroMinutes * 60_000)),
  )
  const taskStillOpen = Boolean(
    snapshot.taskId && openTasks.some((task) => task.id === snapshot.taskId),
  )
  const completed =
    Boolean(snapshot.taskId) &&
    finished &&
    snapshot.endReason === 'completed' &&
    !taskStillOpen
  const canEditTime = !completed
  const canPrimary = !completed

  function refreshAfterSessionChange(): void {
    invalidateTaskData(queryClient)
    void queryClient.invalidateQueries({ queryKey: ['stats', 'focus-today'] })
  }

  useEffect(() => {
    if (!requestedTaskId || tasksQuery.isLoading || !tasksQuery.isSuccess) {
      return
    }
    if (snapshot.taskId === requestedTaskId) return
    if (!openTasks.some((task) => task.id === requestedTaskId)) return
    if (attemptedTaskRef.current === requestedTaskId) return

    attemptedTaskRef.current = requestedTaskId
    setError(null)
    void loadTimerTask(requestedTaskId).then((result) => {
      if (!result) {
        setError('无法载入任务，可能已经完成或没有剩余时间。')
        return
      }
      refreshAfterSessionChange()
    })
  // 只在 URL 或任务列表变化时处理；不要把 snapshot 放进依赖，
  // 否则切换任务/切回独立专注过程中会被旧的 taskId 再次载入。
  }, [
    openTasks,
    requestedTaskId,
    tasksQuery.isLoading,
    tasksQuery.isSuccess,
  ])

  // 记录「刚完成」的瞬间：只有从运行/暂停自然或手动结束时才自动切换，
  // 页面首次打开就是 finished 的恢复场景不会触发。
  useEffect(() => {
    const previousStatus = previousStatusRef.current
    previousStatusRef.current = snapshot.status
    if (
      snapshot.taskId &&
      snapshot.endReason === 'completed' &&
      snapshot.status === 'finished' &&
      (previousStatus === 'running' || previousStatus === 'paused')
    ) {
      setAutoAdvanceTaskId(snapshot.taskId)
    }
  }, [snapshot.endReason, snapshot.status, snapshot.taskId])

  // 保留完成前的任务顺序，用于找到「下一个」任务。
  useEffect(() => {
    if (autoAdvanceTaskId) return
    if (
      snapshot.taskId &&
      openTasks.some((task) => task.id === snapshot.taskId)
    ) {
      previousOpenTasksRef.current = openTasks
    }
  }, [autoAdvanceTaskId, openTasks, snapshot.taskId])

  // 用户手动切换任务时取消待执行的自动切换。
  useEffect(() => {
    if (!autoAdvanceTaskId) return
    if (snapshot.taskId !== autoAdvanceTaskId) {
      setAutoAdvanceTaskId(null)
    }
  }, [autoAdvanceTaskId, snapshot.taskId])

  // 等任务列表刷新、完成的任务从 openTasks 移除后，自动载入下一个任务；
  // 没有剩余任务时切回独立专注。
  useEffect(() => {
    if (!autoAdvanceTaskId) return
    if (snapshot.taskId !== autoAdvanceTaskId) return
    if (!tasksQuery.isSuccess) return
    if (openTasks.some((task) => task.id === autoAdvanceTaskId)) return

    const handle = window.setTimeout(() => {
      const remaining = openTasks.filter(
        (task) => task.id !== autoAdvanceTaskId,
      )
      const previousTasks = previousOpenTasksRef.current
      const completedIndex = previousTasks.findIndex(
        (task) => task.id === autoAdvanceTaskId,
      )
      const nextTask =
        (completedIndex >= 0
          ? previousTasks
              .slice(completedIndex + 1)
              .find((task) => remaining.some((item) => item.id === task.id))
          : undefined) ?? remaining[0]

      setAutoAdvanceTaskId(null)
      if (nextTask) {
        void selectTask(nextTask.id)
      } else {
        void selectTask('')
      }
    }, 600)

    return () => window.clearTimeout(handle)
  }, [autoAdvanceTaskId, openTasks, snapshot.taskId, tasksQuery.isSuccess])

  async function selectTask(taskId: string): Promise<void> {
    const previousTaskId = snapshot.taskId
    setError(null)
    setEditing(false)

    if (!taskId) {
      if (!snapshot.taskId) return
      // 先清掉 URL 再切换计时器，并暂时标记旧请求，
      // 避免 effect 在 URL 更新前又把旧任务载入回来。
      if (requestedTaskId) attemptedTaskRef.current = requestedTaskId
      const next = new URLSearchParams(searchParams)
      next.delete('taskId')
      setSearchParams(next, { replace: true })
      const detached = await detachTimerTask()
      if (!detached) {
        if (previousTaskId) {
          setSearchParams({ taskId: previousTaskId }, { replace: true })
        }
        setError('无法切换到独立专注，请重试。')
        return
      }
      refreshAfterSessionChange()
      attemptedTaskRef.current = null
      return
    }

    if (taskId === snapshot.taskId) return

    attemptedTaskRef.current = taskId
    setSearchParams({ taskId }, { replace: true })
    const result = await loadTimerTask(taskId)
    if (!result) {
      if (previousTaskId) {
        setSearchParams({ taskId: previousTaskId }, { replace: true })
      } else {
        setSearchParams({}, { replace: true })
      }
      attemptedTaskRef.current = previousTaskId
      setError('无法载入任务，可能已经完成或没有剩余时间。')
      return
    }
    refreshAfterSessionChange()
  }

  async function handleCompleteTask(task: TaskItem): Promise<void> {
    if (completingTaskId) return
    setCompletingTaskId(task.id)
    setError(null)
    try {
      if (task.id === snapshot.taskId) {
        setEditing(false)
        const result = await completeTimerTask()
        if (!result) {
          setError('完成任务失败，请重试。')
          return
        }
        refreshAfterSessionChange()
        // 当前任务可能处于空闲/已完成状态，手动触发后续自动切换。
        setAutoAdvanceTaskId(task.id)
        return
      }

      await window.api.tasks.setDone({ id: task.id, done: true })
      refreshAfterSessionChange()
    } catch (completeError) {
      setError(
        completeError instanceof Error
          ? completeError.message
          : '完成任务失败，请重试。',
      )
    } finally {
      setCompletingTaskId(null)
    }
  }

  async function handlePrimary(): Promise<void> {
    setError(null)
    if (completed) return

    if (running) {
      const result = await pauseTimer()
      if (!result) setError('暂停失败，请重试。')
      return
    }

    const result = await startTimer()
    if (!result) setError('无法开始专注，请重试。')
  }

  async function handleReset(): Promise<void> {
    setEditing(false)
    setError(null)
    const result = await resetTimer()
    if (!result) setError('重置失败，请重试。')
  }

  async function handleStopAndComplete(): Promise<void> {
    if (!snapshot.taskId || (!running && !paused)) return
    setEditing(false)
    setError(null)
    const result = await completeTimerTask()
    if (!result) {
      setError('停止失败，请重试。')
      return
    }
    refreshAfterSessionChange()
  }

  function updateDraft(
    event: ChangeEvent<HTMLInputElement>,
    field: 'hours' | 'minutes' | 'seconds',
  ): void {
    const overwriteRef =
      field === 'hours'
        ? hourOverwriteRef
        : field === 'minutes'
          ? minuteOverwriteRef
          : secondOverwriteRef
    const maxLength = field === 'hours' ? 3 : 2
    const inputData = (event.nativeEvent as InputEvent).data
    const raw =
      overwriteRef.current && inputData
        ? inputData
        : event.target.value
    const next = raw.replace(/\D/g, '').slice(0, maxLength)
    overwriteRef.current = false
    if (field === 'hours') setHoursDraft(next)
    else if (field === 'minutes') setMinutesDraft(next)
    else setSecondsDraft(next)
  }

  async function beginEdit(): Promise<void> {
    if (!canEditTime || editing) return
    if (running) {
      const pausedResult = await pauseTimer()
      if (!pausedResult) {
        setError('暂停失败，无法修改时间。')
        return
      }
    }
    const totalSeconds = Math.max(1, Math.ceil(snapshot.remainingMs / 1000))
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60
    setHoursDraft(String(hours))
    setMinutesDraft(String(minutes))
    setSecondsDraft(String(seconds))
    setError(null)
    hourOverwriteRef.current = true
    minuteOverwriteRef.current = true
    secondOverwriteRef.current = true
    setEditing(true)
    requestAnimationFrame(() => {
      const target = hours > 0 ? hourRef.current : minuteRef.current
      target?.focus()
    })
  }

  async function commitEdit(): Promise<void> {
    if (!editing) return
    const hours = Math.min(999, Math.max(0, Number(hoursDraft) || 0))
    const minutes = Math.min(59, Math.max(0, Number(minutesDraft) || 0))
    const seconds = Math.min(59, Math.max(0, Number(secondsDraft) || 0))
    setEditing(false)

    if (hours === 0 && minutes === 0 && seconds === 0) {
      setError('倒计时至少需要 1 秒。')
      return
    }

    const totalMs = (hours * 3600 + minutes * 60 + seconds) * 1000
    const result = await seekTimer(totalMs)
    if (!result) setError('时间修改失败，请重试。')
  }

  function cancelEdit(): void {
    setEditing(false)
    setError(null)
  }

  function handleEditorBlur(event: FocusEvent<HTMLDivElement>): void {
    const next = event.relatedTarget
    if (next instanceof Node && editorRef.current?.contains(next)) return
    void commitEdit()
  }

  function handleTimeKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault()
      void commitEdit()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      cancelEdit()
    }
  }

  async function changeBackground(next: FocusBackground): Promise<void> {
    try {
      const nextSettings = await window.api.settings.update({
        focusBackground: next,
      })
      queryClient.setQueryData(['settings'], nextSettings)
    } catch (updateError) {
      setError(
        updateError instanceof Error ? updateError.message : '背景保存失败',
      )
    }
  }

  const displayHours = hoursDraft ? hoursDraft.padStart(2, '0') : '00'
  const displayMinutes = minutesDraft
    ? minutesDraft.padStart(2, '0')
    : '00'
  const displaySeconds = secondsDraft
    ? secondsDraft.padStart(2, '0')
    : '00'

  const primaryLabel = running
    ? '暂停'
    : paused
      ? '继续'
      : finished
        ? snapshot.taskId
          ? taskStillOpen
            ? '继续专注'
            : '已完成'
          : '再次专注'
        : '开始专注'

  return (
    <div
      className="relative flex h-screen flex-col overflow-hidden text-white"
      style={{
        backgroundColor: '#070a0a',
        backgroundImage: background.backgroundImage,
      }}
    >
      <div className="pointer-events-none absolute inset-0 bg-black/10" />

      <header
        className={cn(
          'window-drag relative z-20 flex h-14 shrink-0 items-center justify-between pr-5',
          isMac ? 'pl-[82px]' : 'pl-5',
        )}
      >
        <div className="window-no-drag flex items-center gap-2.5">
          <Link
            to="/tasks"
            className="flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 text-[10px] text-white/55 transition-colors hover:bg-white/[0.09] hover:text-white/85"
          >
            <ArrowLeft size={13} />
            返回
          </Link>
          <h1 className="text-[12px] font-medium text-white/70">专注</h1>
          <span className="rounded-full border border-white/10 px-1.5 py-0.5 text-[8px] text-white/35">
            M5
          </span>
        </div>

        <div className="window-no-drag flex items-center gap-2">
          <BackgroundPopover value={background.id} onChange={(id) => void changeBackground(id)} />
          <WhiteNoisePopover />
          <button
            type="button"
            onClick={() => void window.api.window.toggleFullscreen()}
            aria-label="切换全屏"
            title="切换全屏"
            className="flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 text-[10px] text-white/55 transition-colors hover:bg-white/[0.09] hover:text-white/85"
          >
            <ArrowsOut size={14} />
            全屏
          </button>
        </div>
      </header>

      <div className="relative z-10 flex min-h-0 flex-1">
        <div className="mx-auto grid w-full max-w-[1280px] flex-1 gap-8 px-8 pb-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="flex min-h-0 flex-col items-center justify-center">
            <div className="w-full max-w-[420px]">
              <FocusTaskPicker
                tasks={openTasks}
                selectedTaskId={snapshot.taskId}
                selectedTaskTitle={snapshot.taskTitle}
                selectedTaskPlannedMinutes={snapshot.taskPlannedMinutes}
                onSelect={(taskId) => void selectTask(taskId ?? '')}
              />
              {snapshot.taskId && (running || paused) && (
                <p className="mt-2 text-center text-[10px] text-white/25">
                  切换任务会保存当前专注时间
                </p>
              )}
              <div className="mt-2 flex justify-center">
                <PomodoroDurationPopover />
              </div>
            </div>

            <div className="relative mt-7 h-[380px] w-[380px]">
              <FocusProgressRing
                progress={progress}
                running={running}
                paused={paused}
              />
              <div className="absolute inset-0 flex items-center justify-center">
                {editing ? (
                <div
                  ref={editorRef}
                  onBlur={handleEditorBlur}
                  className="timer-digits relative flex select-none items-center rounded-2xl px-3 py-1 text-[76px] leading-none text-white"
                >
                  <span
                    onMouseDown={(event) => {
                      event.preventDefault()
                      hourOverwriteRef.current = true
                      hourRef.current?.focus()
                    }}
                    onClick={() => {
                      hourOverwriteRef.current = true
                      hourRef.current?.focus()
                    }}
                    className="cursor-text"
                  >
                    {displayHours}
                  </span>
                  <span className="text-white/75">:</span>
                  <span
                    onMouseDown={(event) => {
                      event.preventDefault()
                      minuteOverwriteRef.current = true
                      minuteRef.current?.focus()
                    }}
                    onClick={() => {
                      minuteOverwriteRef.current = true
                      minuteRef.current?.focus()
                    }}
                    className="cursor-text"
                  >
                    {displayMinutes}
                  </span>
                  <span className="text-white/75">:</span>
                  <span
                    onMouseDown={(event) => {
                      event.preventDefault()
                      secondOverwriteRef.current = true
                      secondRef.current?.focus()
                    }}
                    onClick={() => {
                      secondOverwriteRef.current = true
                      secondRef.current?.focus()
                    }}
                    className="cursor-text"
                  >
                    {displaySeconds}
                  </span>
                  <input
                    ref={hourRef}
                    aria-label="小时"
                    inputMode="numeric"
                    value={hoursDraft}
                    onChange={(event) => updateDraft(event, 'hours')}
                    onFocus={() => {
                      hourOverwriteRef.current = true
                    }}
                    onKeyDown={handleTimeKeyDown}
                    className="pointer-events-none absolute left-0 top-0 h-px w-px border-0 p-0 opacity-0 outline-none"
                  />
                  <input
                    ref={minuteRef}
                    aria-label="分钟"
                    inputMode="numeric"
                    value={minutesDraft}
                    onChange={(event) => updateDraft(event, 'minutes')}
                    onFocus={() => {
                      minuteOverwriteRef.current = true
                    }}
                    onKeyDown={handleTimeKeyDown}
                    className="pointer-events-none absolute left-0 top-0 h-px w-px border-0 p-0 opacity-0 outline-none"
                  />
                  <input
                    ref={secondRef}
                    aria-label="秒"
                    inputMode="numeric"
                    value={secondsDraft}
                    onChange={(event) => updateDraft(event, 'seconds')}
                    onFocus={() => {
                      secondOverwriteRef.current = true
                    }}
                    onKeyDown={handleTimeKeyDown}
                    className="pointer-events-none absolute right-0 top-0 h-px w-px border-0 p-0 opacity-0 outline-none"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void beginEdit()}
                  disabled={!canEditTime}
                  aria-label="点击修改倒计时"
                  title="点击修改小时、分钟和秒"
                  className="timer-digits rounded-2xl px-3 py-1 text-[76px] leading-none text-white transition-colors hover:bg-white/[0.04] disabled:cursor-default disabled:hover:bg-transparent"
                >
                  {formatTimer(snapshot.remainingMs)}
                </button>
              )}
              </div>
            </div>

            {snapshot.taskTitle && (
              <div
                key={snapshot.taskId ?? 'standalone'}
                className="focus-picker-label mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-white/45"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={12} className="text-white/35" />
                  预计 {formatMinutes(snapshot.taskPlannedMinutes ?? 30)}
                </span>
                {currentTask?.startTime && currentTask.endTime && (
                  <>
                    <span className="text-white/20">·</span>
                    <span className="tabular-nums">
                      {formatTimeRange(
                        currentTask.startTime,
                        currentTask.endTime,
                      )}
                    </span>
                  </>
                )}
              </div>
            )}

            <div
              className={cn(
                'mt-2 text-[10px]',
                editing ? 'text-[var(--focus-mint)]' : 'text-white/25',
              )}
            >
              {completed
                ? '任务已完成 · 可以选择下一个任务'
                : editing
                  ? '修改中，计时已暂停 · Enter 保存 / Esc 取消'
                  : !snapshot.taskId
                    ? running
                      ? '独立专注进行中 · 未绑定任务'
                      : paused
                        ? '独立专注已暂停 · 点击继续'
                        : finished
                          ? '本次独立专注已完成'
                          : '独立专注模式 · 可直接开始或调整时间'
                    : '点击小时、分钟或秒可直接修改，输入会覆盖原数字'}
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handlePrimary()}
                disabled={!canPrimary}
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-[13px] font-semibold text-[#173B22] transition-opacity hover:opacity-90 disabled:cursor-default disabled:opacity-60"
              >
                {completed ? (
                  <CheckCircle size={14} weight="fill" />
                ) : running ? (
                  <Pause size={14} weight="fill" />
                ) : (
                  <Play size={14} weight="fill" />
                )}
                {completed ? '已完成' : primaryLabel}
              </button>
              {snapshot.taskId && (running || paused) && (
                <button
                  type="button"
                  onClick={() => void handleStopAndComplete()}
                  aria-label="停止并完成任务"
                  title="停止并提前完成当前任务"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 px-3 text-[10px] font-medium text-white/55 transition-colors hover:border-[rgba(234,97,90,0.5)] hover:bg-white/[0.06] hover:text-white/90"
                >
                  <Stop size={11} weight="fill" />
                  停止
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleReset()}
                aria-label="重置倒计时"
                title="重置回本次载入的时间"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white/55 transition-colors hover:border-white/30 hover:text-white"
              >
                <ArrowCounterClockwise size={15} />
              </button>
              <span
                data-testid="focus-tomato-count"
                data-count={tomatoCount}
                className="inline-flex items-center gap-1"
                title={`共 ${tomatoCount} 个番茄 · 每个 ${pomodoroMinutes} 分钟`}
              >
                <TomatoDots
                  count={Math.min(tomatoCount, 6)}
                  label={`共 ${tomatoCount} 个番茄`}
                  className="opacity-70"
                />
                {tomatoCount > 6 && (
                  <span className="text-[10px] tabular-nums text-white/35">
                    +{tomatoCount - 6}
                  </span>
                )}
              </span>
            </div>

            {finished && (
              <div className="mt-4 flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-[10px] text-white/55">
                <CheckCircle
                  size={12}
                  weight="fill"
                  className="text-[var(--focus-mint)]"
                />
                {completed
                  ? '本次专注完成，任务已标记完成'
                  : snapshot.endReason === 'completed'
                    ? '本次专注完成，记录已保存'
                    : '本次专注已结束，记录已保存'}
              </div>
            )}

            {error && (
              <p className="mt-3 max-w-[360px] rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-center text-[10px] text-[var(--accent-strong)]">
                {error}
              </p>
            )}

            <div className="mt-6 text-[10px] text-white/20">
              全屏、背景与白噪音已接入 · 计时模式将在后续补充
            </div>
          </section>

          <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto pb-2 pt-1">
            <FocusPanel title="今日专注时间">
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-[28px] font-semibold leading-none text-[var(--accent)] tabular-nums">
                  {focusTodayQuery.data?.totalMinutes ?? 0}
                </span>
                <span className="text-[10px] text-white/45">分钟</span>
              </div>
            </FocusPanel>

            <FocusPanel title="今天">
              <FocusTaskList
                testId="focus-today-tasks"
                tasks={todayTasks}
                currentTaskId={snapshot.taskId}
                completingTaskId={completingTaskId}
                emptyText="暂无今日任务"
                onSelect={(taskId) => void selectTask(taskId)}
                onComplete={(task) => void handleCompleteTask(task)}
              />
            </FocusPanel>

            <FocusPanel title="其他任务">
              <FocusTaskList
                testId="focus-other-tasks"
                tasks={otherTasks}
                currentTaskId={snapshot.taskId}
                completingTaskId={completingTaskId}
                showDueDate
                emptyText="暂无其他日期任务"
                onSelect={(taskId) => void selectTask(taskId)}
                onComplete={(task) => void handleCompleteTask(task)}
              />
            </FocusPanel>

            <FocusPanel title="今日专注记录">
              {focusTodayQuery.data?.sessions.length ? (
                <div className="mt-4 space-y-4">
                  {focusTodayQuery.data.sessions.slice(0, 5).map((session) => (
                    <FocusRecord key={session.id} session={session} />
                  ))}
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="flex items-center gap-3 text-[10px] text-white/25">
                    <span className="w-9 tabular-nums">15:00</span>
                    <span className="h-px flex-1 bg-white/10" />
                  </div>
                  <div className="flex items-center gap-3 text-[10px] text-white/25">
                    <span className="w-9 tabular-nums">16:00</span>
                    <span className="h-px flex-1 bg-white/10" />
                  </div>
                  <p className="pt-1 text-[10px] text-white/25">
                    完成第一个番茄后，这里会出现专注记录。
                  </p>
                </div>
              )}
            </FocusPanel>
          </aside>
        </div>
      </div>
    </div>
  )
}

function FocusTaskList({
  tasks,
  currentTaskId,
  completingTaskId,
  showDueDate = false,
  emptyText,
  onSelect,
  onComplete,
  testId,
}: {
  tasks: TaskItem[]
  currentTaskId: string | null
  completingTaskId: string | null
  showDueDate?: boolean
  emptyText: string
  onSelect: (taskId: string) => void
  onComplete: (task: TaskItem) => void
  testId: string
}) {
  return (
    <div
      data-testid={testId}
      className="mt-3 max-h-[190px] space-y-1 overflow-y-auto overscroll-contain pr-1"
    >
      {tasks.map((task) => (
        <div
          key={task.id}
          className={cn(
            'flex w-full items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] text-white/55 transition-colors hover:bg-white/[0.05]',
            currentTaskId === task.id && 'bg-white/[0.06] text-white/85',
          )}
        >
          <button
            type="button"
            aria-label={`完成任务 ${task.title}`}
            title="完成任务"
            disabled={completingTaskId === task.id}
            onClick={() => onComplete(task)}
            className="group flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white/40 transition-colors hover:bg-white/[0.06] hover:text-[var(--focus-mint)] disabled:cursor-default disabled:opacity-50"
          >
            <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white/25 transition-colors group-hover:border-[var(--focus-mint)]">
              {completingTaskId === task.id ? (
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--focus-mint)]" />
              ) : (
                <Check
                  size={8}
                  weight="bold"
                  className="opacity-0 transition-opacity group-hover:opacity-100"
                />
              )}
            </span>
          </button>
          <button
            type="button"
            aria-label={`切换到任务 ${task.title}`}
            onClick={() => onSelect(task.id)}
            className="flex min-w-0 flex-1 items-center gap-2 py-1 pr-1 text-left transition-colors hover:text-white/85"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate">{task.title}</span>
              {showDueDate && (
                <span className="mt-0.5 block text-[8px] text-white/25">
                  {formatDueDateLabel(task.dueDate)}
                </span>
              )}
            </span>
            <span className="shrink-0 text-[9px] tabular-nums text-white/30">
              {formatMinutes(task.plannedMinutes)}
            </span>
          </button>
        </div>
      ))}
      {tasks.length === 0 && (
        <p className="rounded-lg bg-white/[0.04] px-3 py-3 text-[10px] text-white/30">
          {emptyText}
        </p>
      )}
    </div>
  )
}

function FocusPanel({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className="rounded-[14px] border border-white/[0.06] bg-[var(--focus-panel)] p-4 backdrop-blur-md">
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-[2px] rounded-full bg-[var(--accent)]" />
        <h2 className="text-[11px] font-medium text-white/80">{title}</h2>
      </div>
      {children}
    </section>
  )
}

function FocusRecord({
  session,
}: {
  session: {
    id: string
    taskTitle: string
    focusedMs: number
    startedAt: string
    endedAt: string | null
    endReason: string | null
  }
}) {
  const minutes = Math.max(1, Math.round(session.focusedMs / 60_000))
  const time = format(new Date(session.startedAt), 'HH:mm')
  const ongoing = !session.endedAt

  return (
    <div className="relative border-l border-white/10 pl-3">
      <span className="absolute -left-[3px] top-0.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="tabular-nums text-white/45">{time}</span>
        <span className="text-white/35">
          {ongoing ? '进行中' : `${minutes} 分钟`}
        </span>
      </div>
      <p className="mt-1 truncate text-[10px] text-white/55">
        {session.taskTitle}
      </p>
    </div>
  )
}
