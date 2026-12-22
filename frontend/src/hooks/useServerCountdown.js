import { useEffect, useRef, useState } from 'react'

/**
 * Chronometre aligne sur l'horloge du serveur.
 *
 * Le backend envoie sa propre heure (server_time) et la date limite
 * (deadline). On calcule le decalage avec l'horloge locale pour que
 * tous les joueurs voient exactement le meme temps restant.
 */
export function useServerCountdown({ deadline, serverTime, duration }) {
  const offsetRef = useRef(0)
  const [remaining, setRemaining] = useState(duration ?? 0)

  useEffect(() => {
    if (!deadline || !serverTime) return undefined

    offsetRef.current = serverTime - Date.now() / 1000

    let frame
    const tick = () => {
      const now = Date.now() / 1000 + offsetRef.current
      setRemaining(Math.max(0, deadline - now))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [deadline, serverTime])

  const total = duration || 1
  return {
    remaining,
    seconds: Math.ceil(remaining),
    ratio: Math.max(0, Math.min(1, remaining / total)),
    // Points encore disponibles : 200 au depart, 100 a la fin
    points: Math.max(100, 100 + Math.round((100 * remaining) / total)),
  }
}
