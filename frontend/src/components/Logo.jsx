/** Logo QuizRush : losange geometrique + eclair, "QUIZ" blanc et "RUSH" en degrade. */
export default function Logo({ size = 34, withText = true, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        role="img"
        aria-label="QuizRush"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="logo-bolt" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#A78BFA" />
            <stop offset="55%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
          <linearGradient id="logo-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <path d="M32 4 L54 32 L32 60 L10 32 Z" fill="none" stroke="url(#logo-ring)" strokeWidth="2.5" />
        <path d="M32 13 L46 32 L32 51 L18 32 Z" fill="none" stroke="#25304A" strokeWidth="1.2" />
        <path d="M35.5 14 L22 34.5 H30.5 L28.5 50 L42 29.5 H33.5 Z" fill="url(#logo-bolt)" />
      </svg>

      {withText && (
        <span className="font-display text-[19px] font-bold leading-none tracking-tight">
          <span className="text-ink">QUIZ</span>
          <span className="text-gradient">RUSH</span>
        </span>
      )}
    </span>
  )
}
