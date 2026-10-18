import * as Popover from '@radix-ui/react-popover'
import { Check, Palette } from '@phosphor-icons/react'
import {
  FOCUS_BACKGROUNDS,
  type FocusBackground,
} from '@renderer/lib/focusBackgrounds'
import { cn } from '@renderer/lib/utils'

export function BackgroundPopover({
  value,
  onChange,
}: {
  value: FocusBackground
  onChange: (value: FocusBackground) => void
}) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="选择专注背景"
          title="专注背景"
          className="window-no-drag flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 text-[10px] text-white/55 transition-colors hover:bg-white/[0.09] hover:text-white/85 data-[state=open]:bg-white/[0.09] data-[state=open]:text-white/90"
        >
          <Palette size={14} />
          背景
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={8}
          align="end"
          className="z-50 w-[240px] rounded-[13px] border border-white/10 bg-[#1b1d21]/95 p-3 text-white shadow-[var(--shadow-menu)] backdrop-blur-xl"
        >
          <p className="px-1 text-[10px] text-white/35">专注背景</p>
          <div className="mt-2 space-y-1">
            {Object.values(FOCUS_BACKGROUNDS).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => onChange(option.id)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-white/[0.06]',
                  value === option.id && 'bg-white/[0.06]',
                )}
              >
                <span
                  className="h-7 w-7 shrink-0 rounded-md border border-white/10"
                  style={{
                    background: `linear-gradient(135deg, ${option.swatch}, #0c0e0e)`,
                  }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] text-white/80">
                    {option.label}
                  </span>
                  <span className="block text-[9px] text-white/30">
                    {option.description}
                  </span>
                </span>
                {value === option.id && (
                  <Check size={13} className="text-[var(--focus-mint)]" />
                )}
              </button>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
