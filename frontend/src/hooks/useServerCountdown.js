import { useEffect, useRef, useState } from 'react'

/**
 * Chronometre aligne sur l'horloge du serveur.
 *
 * Le backend envoie sa propre heure (server_time) et la date limite
 * (deadline). On calcule le decalage avec l'horloge locale pour que
 * tous les joueurs voient exactement le meme temps restant.
 *
 * Ce hook declenche un rendu a chaque image : il doit donc etre utilise
 * dans un petit composant isole, jamais dans une grande page.
 */
export function useServerCountdown({ deadline, serverTime, duration, frozen = false }) {
  const offsetRef = useRef(0)
  const [remaining, setRemaining] = useState(duration ?? 0)

  useEffect(() => {
    if (!deadline || !serverTime || frozen) return undefined

    // Decalage entre l'horloge du serveur et celle du navigateur
    offsetRef.current = serverTime - Date.now() / 1000

    let frame
    const tick = () => {
      const now = Date.now() / 1000 + offsetRef.current
      setRemaining(Math.max(0, deadline - now))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [deadline, serverTime, frozen])

  const total = duration || 1
  // La deadline inclut une petite avance reseau : on borne le resultat
  // pour ne jamais afficher plus que la duree annoncee ni plus de 200 points.
  const clamped = Math.min(remaining, total)
  const ratio = Math.max(0, Math.min(1, clamped / total))

  return {
    remaining: clamped,
    seconds: Math.ceil(clamped),
    ratio,
    // Points encore disponibles : 200 au depart, 100 a la fin
    points: 100 + Math.round(100 * ratio),
  }
}
