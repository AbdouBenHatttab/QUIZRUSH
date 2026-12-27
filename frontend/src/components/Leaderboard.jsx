import { AnimatePresence, motion } from 'framer-motion'
import { Check, Hourglass, TrendingDown, TrendingUp } from 'lucide-react'
import { memo, useEffect, useRef } from 'react'
import AnimatedNumber from './AnimatedNumber'
import Avatar from './Avatar'

const MEDALS = ['#FFD36B', '#CBD5E1', '#D9995B']

/**
 * Classement en direct.
 * Les lignes se reordonnent en douceur grace a l'animation "layout",
 * et chaque score defile jusqu'a sa nouvelle valeur.
 */
function Leaderboard({ entries, currentPlayerId, answeredIds = [], showAnswered = false }) {
  const previousRanks = useRef({})

  // On garde les rangs precedents quelques instants pour afficher
  // la fleche de progression, puis on les oublie.
  useEffect(() => {
    const next = {}
    entries.forEach((entry) => {
      next[entry.player_id] = entry.rank
    })
    const timer = setTimeout(() => {
      previousRanks.current = next
    }, 1500)
    return () => clearTimeout(timer)
  }, [entries])

  if (entries.length === 0) {
    return (
      <p className="px-4 py-6 text-center text-sm text-faint">
        Le classement apparaîtra dès la première question.
      </p>
    )
  }

  return (
    <ul className="flex flex-col gap-1.5">
      <AnimatePresence initial={false}>
        {entries.map((entry) => {
          const isMe = entry.player_id === currentPlayerId
          const before = previousRanks.current[entry.player_id]
          const delta = before ? before - entry.rank : 0
          const hasAnswered = answeredIds.includes(entry.player_id)

          return (
            <motion.li
              key={entry.player_id}
              layout
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 36 }}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
                isMe ? 'border-purple/55 bg-purple/10' : 'border-line/70 bg-card/60'
              }`}
            >
              <span
                className="w-4 shrink-0 text-center font-mono text-[13px] font-bold"
                style={{ color: MEDALS[entry.rank - 1] ?? '#64748B' }}
              >
                {entry.rank}
              </span>

              <Avatar id={entry.avatar} size="xs" />

              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[13.5px] font-medium text-ink">
                    {entry.username}
                  </span>
                  {isMe && <span className="text-[10px] font-semibold text-purple-soft">VOUS</span>}
                </span>
              </span>

              {/* Qui a deja repondu a la question en cours */}
              {showAnswered &&
                (hasAnswered ? (
                  <span
                    title="A répondu"
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success/20 text-success"
                  >
                    <Check size={11} strokeWidth={3} />
                  </span>
                ) : (
                  <span
                    title="En train de répondre"
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/5 text-faint"
                  >
                    <Hourglass size={10} className="animate-pulse" />
                  </span>
                ))}

              {delta !== 0 && (
                <span
                  className={`flex shrink-0 items-center text-[11px] ${
                    delta > 0 ? 'text-success' : 'text-danger'
                  }`}
                >
                  {delta > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                </span>
              )}

              <AnimatedNumber
                value={entry.score}
                className="w-14 shrink-0 text-right font-mono text-sm font-bold text-ink"
              />
            </motion.li>
          )
        })}
      </AnimatePresence>
    </ul>
  )
}

export default memo(Leaderboard)
