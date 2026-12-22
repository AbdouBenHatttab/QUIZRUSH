import { AnimatePresence, motion } from 'framer-motion'
import { Check, Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { useEffect, useRef } from 'react'
import Avatar from './Avatar'

const MEDALS = ['#FFD36B', '#CBD5E1', '#D9995B']

/**
 * Classement en direct.
 * Les lignes se reordonnent en douceur grace a l'animation "layout".
 */
export default function Leaderboard({ entries, currentPlayerId, answeredIds = [], compact = false }) {
  const previousRanks = useRef({})

  useEffect(() => {
    const next = {}
    entries.forEach((entry) => {
      next[entry.player_id] = entry.rank
    })
    const timer = setTimeout(() => {
      previousRanks.current = next
    }, 1200)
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
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                isMe ? 'border-purple/55 bg-purple/10' : 'border-line/70 bg-card/60'
              }`}
            >
              <span
                className="w-5 shrink-0 text-center font-mono text-[13px] font-bold"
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
                {!compact && hasAnswered && (
                  <span className="flex items-center gap-1 text-[11px] text-success">
                    <Check size={10} strokeWidth={3} /> a répondu
                  </span>
                )}
              </span>

              {delta !== 0 && (
                <span
                  className={`flex items-center text-[11px] ${
                    delta > 0 ? 'text-success' : 'text-danger'
                  }`}
                >
                  {delta > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                </span>
              )}
              {delta === 0 && !compact && <Minus size={11} className="text-faint/50" />}

              <span className="w-14 shrink-0 text-right font-mono text-sm font-bold tabular-nums text-ink">
                {entry.score}
              </span>
            </motion.li>
          )
        })}
      </AnimatePresence>
    </ul>
  )
}
