import { memo, useEffect, useRef } from 'react'
import Timer from './Timer'
import { useServerCountdown } from '../hooks/useServerCountdown'
import { useSound } from '../hooks/useSound'

/**
 * Chronometre de la partie, isole dans son propre composant.
 *
 * Il se redessine a chaque image, mais comme il est seul a le faire,
 * le reste de la page (question, reponses, classement) n'est pas
 * recalcule 60 fois par seconde.
 */
function GameTimer({ deadline, serverTime, duration, revealed }) {
  const { seconds, ratio, points } = useServerCountdown({
    deadline,
    serverTime,
    duration,
    frozen: revealed,
  })
  const play = useSound()
  const lastTick = useRef(null)

  const urgent = !revealed && seconds <= 3 && seconds > 0

  // Bip discret sur les trois dernieres secondes
  useEffect(() => {
    if (!urgent) return
    if (lastTick.current === seconds) return
    lastTick.current = seconds
    play('urgent')
  }, [urgent, seconds, play])

  return (
    <div className="flex items-center justify-center gap-7 sm:gap-12">
      <Timer
        seconds={revealed ? 0 : seconds}
        ratio={revealed ? 0 : ratio}
        urgent={urgent}
      />

      <div className="text-center">
        <p className="eyebrow mb-1.5">Points en jeu</p>
        <p
          className={`font-mono text-[34px] font-bold leading-none tabular-nums transition-colors ${
            revealed ? 'text-faint' : 'text-ink'
          }`}
        >
          {revealed ? '—' : points}
        </p>
        <p className="mt-1.5 font-mono text-[11px] text-faint">de 200 à 100</p>
      </div>
    </div>
  )
}

export default memo(GameTimer)
