import { useCallback, useEffect, useRef, useState } from 'react'

export type NoisePreset = 'rain' | 'forest' | 'cafe'

const PRESET_FILTERS: Record<
  NoisePreset,
  { type: BiquadFilterType; frequency: number; q: number; color: string }
> = {
  rain: { type: 'highpass', frequency: 900, q: 0.5, color: 'white' },
  forest: { type: 'lowpass', frequency: 1800, q: 0.8, color: 'pink' },
  cafe: { type: 'bandpass', frequency: 520, q: 0.7, color: 'brown' },
}

function fillNoise(
  data: Float32Array,
  kind: 'white' | 'pink' | 'brown',
): void {
  let last = 0
  let b0 = 0
  let b1 = 0
  let b2 = 0

  for (let i = 0; i < data.length; i += 1) {
    const white = Math.random() * 2 - 1
    if (kind === 'white') {
      data[i] = white * 0.5
    } else if (kind === 'brown') {
      last = (last + 0.02 * white) / 1.02
      data[i] = last * 3.2
    } else {
      b0 = 0.99765 * b0 + white * 0.099046
      b1 = 0.963 * b1 + white * 0.2965164
      b2 = 0.57 * b2 + white * 1.0526913
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12
    }
  }
}

export function useWhiteNoise() {
  const contextRef = useRef<AudioContext | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)
  const gainRef = useRef<GainNode | null>(null)
  const [active, setActive] = useState(false)
  const [preset, setPreset] = useState<NoisePreset>('rain')
  const [volume, setVolumeState] = useState(0.35)
  const presetRef = useRef<NoisePreset>('rain')
  const volumeRef = useRef(0.35)

  const teardownSource = useCallback(() => {
    if (sourceRef.current) {
      try {
        sourceRef.current.stop()
      } catch {
        // already stopped
      }
      sourceRef.current.disconnect()
      sourceRef.current = null
    }
    if (gainRef.current) {
      gainRef.current.disconnect()
      gainRef.current = null
    }
  }, [])

  const build = useCallback(
    (context: AudioContext, nextPreset: NoisePreset, nextVolume: number) => {
      teardownSource()
      const seconds = 2
      const buffer = context.createBuffer(
        1,
        context.sampleRate * seconds,
        context.sampleRate,
      )
      const filterInfo = PRESET_FILTERS[nextPreset]
      fillNoise(buffer.getChannelData(0), filterInfo.color as 'white' | 'pink' | 'brown')

      const source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true

      const filter = context.createBiquadFilter()
      filter.type = filterInfo.type
      filter.frequency.value = filterInfo.frequency
      filter.Q.value = filterInfo.q

      const gain = context.createGain()
      gain.gain.value = Math.max(0.0001, nextVolume * 0.3)

      source.connect(filter)
      filter.connect(gain)
      gain.connect(context.destination)
      source.start()

      sourceRef.current = source
      gainRef.current = gain
    },
    [teardownSource],
  )

  const start = useCallback(async () => {
    let context = contextRef.current
    if (!context) {
      context = new AudioContext()
      contextRef.current = context
    }
    if (context.state === 'suspended') {
      await context.resume()
    }
    build(context, presetRef.current, volumeRef.current)
    setActive(true)
  }, [build])

  const stop = useCallback(() => {
    teardownSource()
    setActive(false)
  }, [teardownSource])

  const toggle = useCallback(async () => {
    if (active) stop()
    else await start()
  }, [active, start, stop])

  const changePreset = useCallback(
    (next: NoisePreset) => {
      presetRef.current = next
      setPreset(next)
      if (active && contextRef.current) {
        build(contextRef.current, next, volumeRef.current)
      }
    },
    [active, build],
  )

  const setVolume = useCallback((next: number) => {
    const value = Math.min(1, Math.max(0, next))
    volumeRef.current = value
    setVolumeState(value)
    if (gainRef.current && contextRef.current) {
      gainRef.current.gain.setTargetAtTime(
        Math.max(0.0001, value * 0.3),
        contextRef.current.currentTime,
        0.06,
      )
    }
  }, [])

  useEffect(() => {
    const context = contextRef
    return () => {
      teardownSource()
      if (context.current) {
        void context.current.close()
        context.current = null
      }
    }
  }, [teardownSource])

  return {
    active,
    preset,
    volume,
    toggle,
    changePreset,
    setVolume,
  }
}
