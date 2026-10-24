import { useId } from 'react'
import { cn } from '@renderer/lib/utils'

const SIZE = 380
const CENTER = SIZE / 2
const RADIUS = 184
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

interface FocusProgressRingProps {
  progress: number
  running: boolean
  paused: boolean
}

export function FocusProgressRing({
  progress,
  running,
  paused,
}: FocusProgressRingProps) {
  const gradientId = useId()
  const clamped = Math.min(
    1,
    Math.max(0, Number.isFinite(progress) ? progress : 0),
  )
  const dashOffset = CIRCUMFERENCE * (1 - clamped)
  const showDot =
    clamped > 0.001 && clamped < 0.9995 && (running || paused)

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="h-full w-full overflow-visible"
      >
        <defs>
          <linearGradient
            id={gradientId}
            x1={CENTER}
            y1="0"
            x2={CENTER}
            y2={SIZE}
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#FF9C86" />
            <stop offset="1" stopColor="#EA615A" />
          </linearGradient>
        </defs>

        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={2}
        />
        <circle
          data-testid="focus-progress-ring"
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${CENTER} ${CENTER})`}
          className={cn(running && 'focus-ring-progress--running')}
          style={{ transition: 'stroke-dashoffset 950ms linear' }}
        />

        {running && (
          <g className="focus-ring-orbit">
            <circle
              data-testid="focus-orbit-ring"
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              stroke="rgba(255, 180, 165, 0.42)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeDasharray="22 1134"
            />
          </g>
        )}

        {showDot && (
          <g
            className={cn(running && 'focus-ring-dot--running')}
            style={{
              transformOrigin: `${CENTER}px ${CENTER}px`,
              transform: `rotate(${clamped * 360}deg)`,
              transition: 'transform 950ms linear',
            }}
          >
            <circle
              cx={CENTER}
              cy={CENTER - RADIUS}
              r={3.5}
              fill="#EA615A"
              style={{
                filter: 'drop-shadow(0 0 6px rgba(234,97,90,0.9))',
              }}
            />
          </g>
        )}

        <circle
          cx={CENTER}
          cy={CENTER}
          r={155}
          fill="none"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth={1}
          strokeDasharray="2 7"
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={137}
          fill="none"
          stroke="rgba(255,255,255,0.04)"
          strokeWidth={1}
        />
        <rect
          x={CENTER - 1}
          y={0}
          width={2}
          height={16}
          rx={1}
          fill="#EA615A"
          opacity={0.9}
        />
      </svg>
    </div>
  )
}
