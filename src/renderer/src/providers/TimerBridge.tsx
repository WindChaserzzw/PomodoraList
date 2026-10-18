import { useEffect, useRef, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { invalidateTaskData } from '@renderer/lib/queries'
import { useMilestoneStore } from '@renderer/stores/milestone'
import { useTimerStore } from '@renderer/stores/timer'

export function TimerBridge({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const setSnapshot = useTimerStore((state) => state.setSnapshot)
  const status = useTimerStore((state) => state.snapshot.status)
  const previousStatus = useRef(status)

  useEffect(() => {
    let active = true

    window.api.timer
      .get()
      .then((snapshot) => {
        if (active) setSnapshot(snapshot)
      })
      .catch((error) => {
        console.error('[timer] initial snapshot failed', error)
      })

    const unsubscribe = window.api.timer.onChanged(setSnapshot)
    const unsubscribeMilestone = window.api.timer.onMilestone((event) => {
      useMilestoneStore
        .getState()
        .show(
          `第 ${event.milestone} 个番茄完成 · 已专注 ${event.focusedMinutes} 分钟`,
        )
    })

    return () => {
      active = false
      unsubscribe()
      unsubscribeMilestone()
    }
  }, [setSnapshot])

  useEffect(() => {
    if (previousStatus.current === status) return
    previousStatus.current = status

    if (status !== 'running') {
      invalidateTaskData(queryClient)
      void queryClient.invalidateQueries({ queryKey: ['stats', 'focus-today'] })
    }
  }, [queryClient, status])

  return children
}
