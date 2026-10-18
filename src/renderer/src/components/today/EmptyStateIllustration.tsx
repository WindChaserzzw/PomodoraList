export function EmptyStateIllustration() {
  return (
    <svg
      viewBox="0 0 260 190"
      className="h-[176px] w-[240px]"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="131" cy="94" r="80" fill="var(--bg-subtle)" />
      <circle cx="207" cy="61" r="7" fill="var(--bg-subtle)" />
      <circle cx="51" cy="139" r="5" fill="var(--bg-subtle)" />
      <circle cx="63" cy="48" r="3.5" fill="var(--bg-subtle)" opacity="0.8" />

      <g transform="rotate(-4 130 98)">
        <rect
          x="72"
          y="35"
          width="116"
          height="128"
          rx="11"
          fill="#ffffff"
          stroke="var(--border)"
        />
        <rect
          x="83"
          y="49"
          width="94"
          height="22"
          rx="5"
          fill="#ffffff"
          stroke="var(--accent)"
          strokeOpacity="0.55"
        />
        <rect x="92" y="92" width="76" height="7" rx="3.5" fill="var(--border)" />
        <rect x="84" y="110" width="84" height="7" rx="3.5" fill="var(--border)" />
        <rect x="84" y="128" width="60" height="7" rx="3.5" fill="var(--border)" />
      </g>

      <g transform="translate(177 124)">
        <circle cx="18" cy="20" r="17" fill="var(--accent)" />
        <circle cx="12.5" cy="15.5" r="5" fill="#ffffff" opacity="0.18" />
        <path
          d="M18 3.5c-2.3-3.2-5.9-4-9-2.5 1.7 3.1 4.7 4.7 9 4.7Z"
          fill="#4B9B63"
        />
        <path
          d="M18 3.5c2.3-3.2 5.9-4 9-2.5-1.7 3.1-4.7 4.7-9 4.7Z"
          fill="#66B77A"
        />
        <path
          d="M18 1.7v3.4"
          stroke="#2F7A49"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </g>
    </svg>
  )
}
