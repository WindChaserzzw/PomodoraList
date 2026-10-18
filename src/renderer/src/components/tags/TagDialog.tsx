import { useEffect, useId, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Tag, X } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { invalidateTaskData } from '@renderer/lib/queries'
import { cn } from '@renderer/lib/utils'

const TAG_COLORS = [
  '#5B8DEF',
  '#8A6DE9',
  '#E46A85',
  '#D99A4E',
  '#4C9D7A',
  '#7A8791',
]

export function TagDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const nameId = useId()
  const [name, setName] = useState('')
  const [color, setColor] = useState(TAG_COLORS[0])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName('')
    setColor(TAG_COLORS[0])
    setError(null)
  }, [open])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('标签名称不能为空')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await window.api.tags.create({ name: trimmed, color })
      invalidateTaskData(queryClient)
      onOpenChange(false)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : '创建失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgba(20,22,28,0.32)] backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(380px,calc(100vw-40px))] -translate-x-1/2 -translate-y-1/2 rounded-[18px] border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-menu)] focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="inline-flex items-center gap-2 text-[17px] font-semibold">
                <Tag size={17} className="text-[var(--accent)]" />
                新建标签
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                标签可以在编辑任务时分配，并在侧边栏快速筛选。
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="关闭"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X size={16} />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={(event) => void handleSubmit(event)} className="mt-5">
            <label htmlFor={nameId} className="text-[11px] font-medium text-[var(--text-secondary)]">
              名称
            </label>
            <input
              id={nameId}
              autoFocus
              value={name}
              maxLength={24}
              onChange={(event) => setName(event.target.value)}
              placeholder="例如：工作"
              className="mt-1.5 h-10 w-full rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-3 text-[13px] outline-none focus:border-[var(--accent)]"
            />

            <p className="mt-4 text-[11px] font-medium text-[var(--text-secondary)]">
              颜色
            </p>
            <div className="mt-2 flex items-center gap-2">
              {TAG_COLORS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-label={`选择颜色 ${option}`}
                  onClick={() => setColor(option)}
                  className={cn(
                    'h-6 w-6 rounded-full border-2 transition-transform hover:scale-105',
                    color === option
                      ? 'border-[var(--text-primary)]'
                      : 'border-transparent',
                  )}
                  style={{ backgroundColor: option }}
                />
              ))}
            </div>

            {error && (
              <p className="mt-3 rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-[11px] text-[var(--accent-strong)]">
                {error}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="h-9 rounded-lg px-3 text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  取消
                </button>
              </Dialog.Close>
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded-lg bg-[var(--accent)] px-4 text-[12px] font-semibold text-white disabled:opacity-50"
              >
                {saving ? '创建中…' : '创建标签'}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
