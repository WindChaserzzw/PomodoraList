import { create } from 'zustand'

interface MilestoneStore {
  message: string | null
  id: number
  show: (message: string) => void
  clear: () => void
}

let clearTimer: ReturnType<typeof setTimeout> | null = null

export const useMilestoneStore = create<MilestoneStore>((set) => ({
  message: null,
  id: 0,
  show: (message) => {
    if (clearTimer) clearTimeout(clearTimer)
    set((state) => ({ message, id: state.id + 1 }))
    clearTimer = setTimeout(() => {
      set({ message: null })
      clearTimer = null
    }, 4_500)
  },
  clear: () => {
    if (clearTimer) clearTimeout(clearTimer)
    clearTimer = null
    set({ message: null })
  },
}))
