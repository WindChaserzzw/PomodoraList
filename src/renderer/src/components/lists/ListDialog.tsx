import { useEffect, useState, type FormEvent } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import type { TaskListSummary } from '@shared/contracts'
import { invalidateTaskData } from '@renderer/lib/queries'
import { isDailyListName } from '@renderer/lib/utils'

const COLORS = [
  '#EA615A',
  '#E79A3D',
  '#E2C044',
  '#34A853',
  '#4C9DF2',
  '#8A6DE9',
  '#D96BA0',
  '#7B8A99',
]

interface ListDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  list?: TaskListSummary | null
}

export function ListDialog({ open, onOpenChange, list }: ListDialogProps) {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const editing = Boolean(list)

  useEffect(() => {
    if (!open) return
    setName(list?.name ?? '')
    setColor(list?.color ?? COLORS[0])
    setError(null)
    setConfirmDelete(false)
  }, [open, list])

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      setError('清单名称不能为空')
      return
    }

    setSaving(true)
    setError(null)
    try {
      if (list) {
        await window.api.lists.update({
          id: list.id,
          patch: { name: cleanName, color },
        })
      } else {
        await window.api.lists.create({ name: cleanName, color })
      }
      invalidateTaskData(queryClient)
      onOpenChange(false)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(): Promise<void> {
    if (!list) return
    setSaving(true)
    setError(null)
    try {
      await window.api.lists.remove({ id: list.id })
      invalidateTaskData(queryClient)
      onOpenChange(false)
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : '删除失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgba(20,22,28,0.32)] backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(400px,calc(100vw-40px))] -translate-x-1/2 -translate-y-1/2 rounded-[18px] border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-menu)] focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-[18px] font-semibold tracking-[-0.01em]">
                {editing ? '编辑清单' : '创建清单'}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                清单用于组织任务；删除清单时任务会移动到当天清单。
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="关闭"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X size={16} />
              </button>
            </Dialog.Close>
          </div>

          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="mt-5"
          >
            <label
              htmlFor="list-name"
              className="text-[11px] font-medium text-[var(--text-secondary)]"
            >
              名称
            </label>
            <input
              id="list-name"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={30}
              placeholder="比如：工作"
              className="mt-1.5 h-10 w-full rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-3 text-[13px] outline-none focus:border-[var(--accent)]"
            />

            <div className="mt-4">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                颜色
              </span>
              <div className="mt-2 flex items-center gap-2">
                {COLORS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-label={`选择颜色 ${option}`}
                    aria-pressed={color === option}
                    onClick={() => setColor(option)}
                    className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-transparent aria-pressed:border-[var(--text-primary)]"
                  >
                    <span
                      className="block h-4 w-4 rounded-full"
                      style={{ backgroundColor: option }}
                    />
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p className="mt-3 rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-[11px] text-[var(--accent-strong)]">
                {error}
              </p>
            )}

            <div className="mt-5 flex items-center justify-between gap-2">
              <div>
                {editing && list && !isDailyListName(list.name) && (
                  confirmDelete ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-[var(--accent-strong)]">
                        确认删除？
                      </span>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleDelete()}
                        className="rounded px-2 py-1 text-[10px] font-medium text-[var(--accent-strong)] hover:bg-[var(--accent-soft)] disabled:opacity-50"
                      >
                        删除
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="rounded px-2 py-1 text-[10px] text-[var(--text-tertiary)]"
                      >
                        取消
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="rounded px-2 py-1 text-[10px] text-[var(--accent-strong)] hover:bg-[var(--accent-soft)]"
                    >
                      删除清单
                    </button>
                  )
                )}
              </div>
              <div className="flex items-center gap-2">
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
                  className="h-9 rounded-lg bg-[var(--accent)] px-4 text-[12px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? '保存中…' : editing ? '保存' : '创建'}
                </button>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
