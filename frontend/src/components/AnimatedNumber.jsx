import { memo, useEffect, useRef, useState } from 'react'
import { useSettings } from '../context/SettingsContext'

/**
 * Nombre qui defile jusqu'a sa nouvelle valeur.
 * Utilise pour les scores : le changement se voit sans etre brutal.
 */
function AnimatedNumber({ value, duration = 650, className = '' }) {
  const { motion } = useSettings()
  const [display, setDisplay] = useState(value)
  const fromRef = useRef(value)

  useEffect(() => {
    if (!motion) {
      setDisplay(value)
      return undefined
    }

    const from = fromRef.current
    if (from === value) return undefined

    const start = performance.now()
    let frame

    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration)
      // Courbe douce : rapide au debut, ralentit a l'arrivee
      const eased = 1 - (1 - progress) ** 3
      setDisplay(Math.round(from + (value - from) * eased))
      if (progress < 1) frame = requestAnimationFrame(step)
      else fromRef.current = value
    }

    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      fromRef.current = value
    }
  }, [value, duration, motion])

  return <span className={`inline-block tabular-nums ${className}`}>{display}</span>
}

export default memo(AnimatedNumber)
