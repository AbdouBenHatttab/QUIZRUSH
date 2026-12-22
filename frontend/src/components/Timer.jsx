/**
 * Chronometre circulaire.
 * La couleur passe du cyan a l'orange puis au rouge quand le temps file.
 */
export default function Timer({ seconds, ratio, size = 128, urgent = false }) {
  const stroke = 7
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius

  const color = ratio > 0.5 ? '#22D3EE' : ratio > 0.22 ? '#FFB547' : '#FF5263'

  return (
    <div
      className={`relative ${urgent ? 'animate-pulse' : ''}`}
      style={{ width: size, height: size }}
      role="timer"
      aria-label={`${seconds} secondes restantes`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#1B2540"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          style={{
            transition: 'stroke 0.4s linear',
            filter: `drop-shadow(0 0 7px ${color}80)`,
          }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="font-mono text-[30px] font-bold leading-none tabular-nums"
          style={{ color }}
        >
          {seconds}
        </span>
        <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-faint">
          sec
        </span>
      </div>

      {urgent && (
        <span
          className="absolute inset-0 animate-pulse-ring rounded-full border-2"
          style={{ borderColor: color }}
        />
      )}
    </div>
  )
}
