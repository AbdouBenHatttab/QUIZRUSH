import { Check, X } from 'lucide-react'
import { memo, useRef, useState } from 'react'
import { useSettings } from '../context/SettingsContext'

// Chaque reponse a sa propre teinte, ce qui aide a les memoriser
const ACCENTS = {
  a: '#8B5CF6',
  b: '#3B82F6',
  c: '#22D3EE',
  d: '#F472B6',
}

/**
 * Carte de reponse.
 * Etats : disponible, survol, selectionnee, verrouillee, correcte, incorrecte.
 */
function AnswerCard({ letter, text, selected, locked, revealed, isCorrect, onSelect }) {
  const { motion } = useSettings()
  const ref = useRef(null)
  const [tilt, setTilt] = useState('')

  const accent = ACCENTS[letter]
  const wrongPick = revealed && selected && !isCorrect

  // Leger effet de perspective au survol (desactivable dans les reglages)
  const handleMove = (event) => {
    if (!motion || locked || !ref.current) return
    const bounds = ref.current.getBoundingClientRect()
    const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * -7
    const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 7
    setTilt(`perspective(900px) rotateX(${y}deg) rotateY(${x}deg) translateY(-2px)`)
  }

  let tone = 'border-line bg-card/85 hover:bg-elevated'
  if (selected && !revealed) tone = 'border-purple bg-elevated'
  if (revealed && isCorrect) tone = 'border-success bg-success/10'
  if (wrongPick) tone = 'border-danger bg-danger/10'
  if (revealed && !isCorrect && !selected) tone = 'border-line bg-card/40 opacity-50'

  return (
    <button
      ref={ref}
      onClick={() => onSelect(letter)}
      disabled={locked}
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt('')}
      style={{ transform: tilt, transition: tilt ? 'transform 0.1s' : 'transform 0.35s' }}
      className={`group relative flex min-h-[86px] w-full items-center gap-4 overflow-hidden rounded-2xl border px-4 py-4 text-left
        transition-colors duration-200 disabled:cursor-default sm:px-5
        ${tone} ${wrongPick ? 'animate-shake' : ''}`}
      aria-pressed={selected}
    >
      {/* Barre coloree a gauche, propre a la reponse */}
      <span
        className="absolute inset-y-0 left-0 w-[3px] transition-opacity duration-200"
        style={{ background: accent, opacity: revealed && !isCorrect && !selected ? 0.2 : 0.9 }}
      />

      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border font-mono text-base font-bold transition-colors"
        style={{
          borderColor: `${accent}55`,
          background: `${accent}14`,
          color: accent,
        }}
      >
        {letter.toUpperCase()}
      </span>

      <span className="flex-1 text-[15px] font-medium leading-snug text-ink sm:text-base">
        {text}
      </span>

      {revealed && isCorrect && (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success/20 text-success">
          <Check size={17} strokeWidth={3} />
        </span>
      )}
      {wrongPick && (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-danger/20 text-danger">
          <X size={17} strokeWidth={3} />
        </span>
      )}

      {/* Impulsion verte sur la bonne reponse */}
      {revealed && isCorrect && (
        <span className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-success/60" />
      )}
    </button>
  )
}

export default memo(AnswerCard)
