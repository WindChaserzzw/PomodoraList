import { create } from 'zustand'
import type { TimerSnapshot } from '@shared/contracts'

const DEFAULT_TOTAL_MS = 30 * 60 * 1000

const initialSnapshot: TimerSnapshot = {
  status: 'idle',
  taskId: null,
  taskTitle: null,
  taskPlannedMinutes: null,
  totalMs: DEFAULT_TOTAL_MS,
  remainingMs: DEFAULT_TOTAL_MS,
  focusedMs: 0,
  endReason: null,
  updatedAt: Date.now(),
}

interface TimerStore {
  snapshot: TimerSnapshot
  setSnapshot: (snapshot: TimerSnapshot) => void
}

export const useTimerStore = create<TimerStore>((set) => ({
  snapshot: initialSnapshot,
  setSnapshot: (snapshot) => set({ snapshot }),
}))

async function updateTimer(
  action: () => Promise<TimerSnapshot>,
): Promise<TimerSnapshot | null> {
  try {
    const snapshot = await action()
    useTimerStore.getState().setSnapshot(snapshot)
    return snapshot
  } catch (error) {
    console.error('[timer] action failed', error)
    return null
  }
}

export function loadTimerTask(taskId: string): Promise<TimerSnapshot | null> {
  return updateTimer(() => window.api.timer.loadTask({ taskId }))
}

export function detachTimerTask(): Promise<TimerSnapshot | null> {
  return updateTimer(() => window.api.timer.detach())
}

export function startTimer(): Promise<TimerSnapshot | null> {
  return updateTimer(() => window.api.timer.start())
}

export function pauseTimer(): Promise<TimerSnapshot | null> {
  return updateTimer(() => window.api.timer.pause())
}

export function toggleTimer(): Promise<TimerSnapshot | null> {
  return updateTimer(() => window.api.timer.toggle())
}

export function resetTimer(): Promise<TimerSnapshot | null> {
  return updateTimer(() => window.api.timer.reset())
}

export function seekTimer(remainingMs: number): Promise<TimerSnapshot | null> {
  return updateTimer(() => window.api.timer.seek({ remainingMs }))
}

export function completeTimerTask(): Promise<TimerSnapshot | null> {
  return updateTimer(() => window.api.timer.completeTask())
}

export function stopTimer(): Promise<TimerSnapshot | null> {
  return updateTimer(() => window.api.timer.stop())
}

export function formatTimer(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}
