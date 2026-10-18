import { useMilestoneStore } from '@renderer/stores/milestone'

export function MilestoneToast() {
  const message = useMilestoneStore((state) => state.message)
  if (!message) return null

  return (
    <div
      role="status"
      className="pointer-events-none fixed bottom-6 right-6 z-50 max-w-[320px] rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2 text-[11px] font-medium text-[var(--text-secondary)] shadow-[var(--shadow-menu)]"
    >
      {message}
    </div>
  )
}
