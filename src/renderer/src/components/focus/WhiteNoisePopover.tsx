import * as Popover from '@radix-ui/react-popover'
import { MusicNotes, Pause, Play } from '@phosphor-icons/react'
import type { NoisePreset } from '@renderer/lib/useWhiteNoise'
import { useWhiteNoise } from '@renderer/lib/useWhiteNoise'
import { cn } from '@renderer/lib/utils'

const PRESETS: Array<{ id: NoisePreset; label: string; hint: string }> = [
  { id: 'rain', label: '雨声', hint: '高频细密' },
  { id: 'forest', label: '深林', hint: '低频柔和' },
  { id: 'cafe', label: '咖啡馆', hint: '温暖底噪' },
]

export function WhiteNoisePopover() {
  const noise = useWhiteNoise()

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="白噪音"
          title="白噪音"
          className={cn(
            'window-no-drag flex h-8 items-center gap-1.5 rounded-full border px-3 text-[10px] transition-colors',
            noise.active
              ? 'border-[var(--focus-mint)]/25 bg-[var(--focus-mint)]/10 text-[var(--focus-mint)]'
              : 'border-white/10 bg-white/[0.04] text-white/55 hover:bg-white/[0.09] hover:text-white/85',
          )}
        >
          <MusicNotes size={14} />
          {noise.active ? '播放中' : '白噪音'}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={8}
          align="end"
          className="z-50 w-[250px] rounded-[13px] border border-white/10 bg-[#1b1d21]/95 p-3 text-white shadow-[var(--shadow-menu)] backdrop-blur-xl"
        >
          <div className="flex items-center justify-between px-1">
            <p className="text-[10px] text-white/35">白噪音</p>
            <button
              type="button"
              onClick={() => void noise.toggle().catch(console.error)}
              className="flex items-center gap-1.5 rounded-full bg-white/[0.08] px-2.5 py-1 text-[9px] text-white/70 hover:bg-white/[0.14]"
            >
              {noise.active ? <Pause size={10} weight="fill" /> : <Play size={10} weight="fill" />}
              {noise.active ? '停止' : '播放'}
            </button>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => noise.changePreset(preset.id)}
                className={cn(
                  'rounded-lg border px-2 py-2 text-center transition-colors',
                  noise.preset === preset.id
                    ? 'border-[var(--focus-mint)]/30 bg-[var(--focus-mint)]/10 text-[var(--focus-mint)]'
                    : 'border-white/[0.06] text-white/45 hover:bg-white/[0.05]',
                )}
              >
                <span className="block text-[10px]">{preset.label}</span>
                <span className="mt-0.5 block text-[8px] opacity-55">
                  {preset.hint}
                </span>
              </button>
            ))}
          </div>

          <label className="mt-3 flex items-center gap-2 px-1">
            <span className="text-[9px] text-white/35">音量</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={noise.volume}
              onChange={(event) => noise.setVolume(Number(event.target.value))}
              className="h-1 flex-1 accent-[var(--focus-mint)]"
            />
          </label>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
