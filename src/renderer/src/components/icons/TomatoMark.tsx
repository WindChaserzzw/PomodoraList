import { cn } from '@renderer/lib/utils'

export function TomatoMark({ className }: { className?: string }) {
  return (
    <svg
      className={cn('shrink-0', className)}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="14.2" r="7.6" fill="var(--accent)" />
      <circle cx="9.6" cy="12.2" r="2.4" fill="#ffffff" opacity="0.16" />
      <path
        d="M12 7.2c-1.3-1.9-3.4-2.5-5.4-1.8 1.1 1.8 2.8 2.8 5.4 2.8Z"
        fill="#4B9B63"
      />
      <path
        d="M12 7.2c1.3-1.9 3.4-2.5 5.4-1.8-1.1 1.8-2.8 2.8-5.4 2.8Z"
        fill="#66B77A"
      />
      <path
        d="M12 6.2v2.3"
        stroke="#2F7A49"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function TomatoDots({
  count = 1,
  className,
  label,
}: {
  count?: number
  className?: string
  label?: string
}) {
  return (
    <span
      className={cn('inline-flex items-center gap-[3px]', className)}
      aria-label={label ?? `${count} 个番茄`}
    >
      {Array.from({ length: count }, (_, index) => (
        <svg
          key={index}
          viewBox="0 0 12 12"
          className="h-2.5 w-2.5 text-[var(--accent)]"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="6" cy="7.1" r="4.2" fill="currentColor" />
          <path
            d="M6 3.2c-.7-.8-1.7-1-2.6-.7.5.8 1.3 1.2 2.6 1.2Zm0 0c.7-.8 1.7-1 2.6-.7-.5.8-1.3 1.2-2.6 1.2Z"
            fill="#5CAE68"
          />
        </svg>
      ))}
    </span>
  )
}
