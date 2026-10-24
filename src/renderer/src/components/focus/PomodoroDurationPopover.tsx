import { useEffect, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { PencilSimple } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { TomatoMark } from '@renderer/components/icons/TomatoMark'
import { queryKeys, useSettings } from '@renderer/lib/queries'
import { cn } from '@renderer/lib/utils'

const DEFAULT_MINUTES = 30
const MIN_MINUTES = 1
const MAX_MINUTES = 180
const PRESET_MINUTES = [15, 25, 30, 45, 60]

export function PomodoroDurationPopover() {
  const queryClient = useQueryClient()
  const settingsQuery = useSettings()
  const value = settingsQuery.data?.focusMinutes ?? DEFAULT_MINUTES
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setDraft(value)
    setError(null)
  }, [open, value])

  async function handleSave(): Promise<void> {
    const next = Math.min(
      MAX_MINUTES,
      Math.max(MIN_MINUTES, Math.round(draft)),
    )
    setSaving(true)
    setError(null)
    try {
      const updated = await window.api.settings.update({
        focusMinutes: next,
      })
      queryClient.setQueryData(queryKeys.settings, updated)
      setOpen(false)
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : '保存失败，请重试',
      )
    } finally {
      setSaving(false)
    }
  }

  const fillPercent =
    ((draft - MIN_MINUTES) / (MAX_MINUTES - MIN_MINUTES)) * 100

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`修改番茄时长，当前 ${value} 分钟`}
          title="修改一个番茄对应的默认时长"
          className="group inline-flex h-7 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 text-[10px] text-white/45 transition-colors hover:border-white/20 hover:bg-white/[0.07] hover:text-white/80 data-[state=open]:border-white/25 data-[state=open]:bg-white/[0.07] data-[state=open]:text-white/85"
        >
          <TomatoMark className="h-3.5 w-3.5" />
          <span className="tabular-nums">1 个番茄 = {value} 分钟</span>
          <PencilSimple
            size={10}
            className="opacity-50 transition-opacity group-hover:opacity-90"
          />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          role="dialog"
          aria-label="番茄时长设置"
          align="center"
          sideOffset={8}
          collisionPadding={16}
          className="focus-picker-content z-[70] w-[300px] rounded-[16px] border border-white/10 bg-[#171a1e]/95 p-3.5 text-white shadow-[0_22px_70px_rgba(0,0,0,0.55)] backdrop-blur-xl focus:outline-none"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.05]">
              <TomatoMark className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-medium text-white/85">
                默认番茄时长
              </p>
              <p className="text-[9px] text-white/30">
                一个番茄默认 {DEFAULT_MINUTES} 分钟
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-baseline justify-center gap-1.5">
            <span className="text-[30px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-white">
              {draft}
            </span>
            <span className="text-[10px] text-white/40">分钟 / 个番茄</span>
          </div>

          <input
            type="range"
            min={MIN_MINUTES}
            max={MAX_MINUTES}
            step={1}
            value={draft}
            aria-label="番茄时长（分钟）"
            onChange={(event) => setDraft(Number(event.target.value))}
            className="focus-range mt-3 w-full cursor-pointer"
            style={{
              background: `linear-gradient(to right, rgba(234, 97, 90, 0.9) ${fillPercent}%, rgba(255, 255, 255, 0.12) ${fillPercent}%)`,
            }}
          />

          <div className="mt-3 grid grid-cols-5 gap-1.5">
            {PRESET_MINUTES.map((minutes) => {
              const active = draft === minutes
              return (
                <button
                  key={minutes}
                  type="button"
                  aria-label={`${minutes} 分钟`}
                  aria-pressed={active}
                  onClick={() => setDraft(minutes)}
                  className={cn(
                    'h-7 rounded-lg border text-[10px] tabular-nums transition-colors',
                    active
                      ? 'border-[rgba(234,97,90,0.55)] bg-[rgba(234,97,90,0.14)] font-semibold text-white'
                      : 'border-white/10 text-white/45 hover:border-white/20 hover:bg-white/[0.05] hover:text-white/80',
                  )}
                >
                  {minutes}
                </button>
              )
            })}
          </div>

          <p className="mt-3 text-[9px] leading-4 text-white/30">
            用于独立专注、新建任务的默认时长和专注节点提醒；不会修改正在进行的计时或已创建任务的预计时长。
          </p>

          {error && (
            <p className="mt-2 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1.5 text-[10px] text-[var(--accent-strong)]">
              {error}
            </p>
          )}

          <div className="mt-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setDraft(DEFAULT_MINUTES)}
              className="rounded-md px-1.5 py-1 text-[10px] text-white/35 transition-colors hover:bg-white/[0.05] hover:text-white/70"
            >
              恢复 {DEFAULT_MINUTES} 分钟
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="h-7 rounded-lg bg-[var(--accent)] px-3 text-[10px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving ? '保存中…' : '保存'}
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
