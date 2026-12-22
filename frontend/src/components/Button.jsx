import { Loader2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSettings } from '../context/SettingsContext'

const VARIANTS = {
  primary: 'btn-primary btn-sweep',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn border border-danger/40 bg-danger/10 text-danger hover:bg-danger/20',
}

/**
 * Bouton du design system.
 * Le variant "primary" suit legerement le curseur (effet magnetique).
 */
export default function Button({
  variant = 'primary',
  size,
  loading = false,
  magnetic = false,
  icon: Icon,
  iconRight: IconRight,
  children,
  className = '',
  disabled,
  ...props
}) {
  const { motion: motionEnabled } = useSettings()
  const ref = useRef(null)
  const [shift, setShift] = useState({ x: 0, y: 0 })

  const canMove = magnetic && motionEnabled && !disabled && !loading

  const handleMove = (event) => {
    if (!canMove || !ref.current) return
    const bounds = ref.current.getBoundingClientRect()
    setShift({
      x: ((event.clientX - bounds.left) / bounds.width - 0.5) * 10,
      y: ((event.clientY - bounds.top) / bounds.height - 0.5) * 6,
    })
  }

  return (
    <button
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => setShift({ x: 0, y: 0 })}
      disabled={disabled || loading}
      className={`${VARIANTS[variant]} ${size === 'sm' ? 'btn-sm' : ''} ${className}`}
      style={canMove ? { transform: `translate(${shift.x}px, ${shift.y}px)` } : undefined}
      {...props}
    >
      {loading ? (
        <Loader2 size={17} className="animate-spin" />
      ) : (
        Icon && <Icon size={17} className="shrink-0" />
      )}
      <span className="relative z-10">{children}</span>
      {IconRight && !loading && (
        <IconRight size={17} className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
      )}
    </button>
  )
}
