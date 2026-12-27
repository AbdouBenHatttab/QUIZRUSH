import { motion } from 'framer-motion'
import { Crown, UserMinus, Wifi, WifiOff } from 'lucide-react'
import { forwardRef } from 'react'
import Avatar from './Avatar'

/**
 * Carte d'un joueur dans le salon d'attente.
 * forwardRef est necessaire : AnimatePresence en mode "popLayout"
 * mesure l'element sortant et a donc besoin d'une reference.
 */
const PlayerCard = forwardRef(function PlayerCard({ player, isMe, canKick, onKick }, ref) {
  return (
    <motion.div
      ref={ref}
      layout
      initial={{ opacity: 0, scale: 0.94, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
      className={`group relative flex items-center gap-3.5 rounded-2xl border px-4 py-3.5 ${
        isMe ? 'border-purple/55 bg-purple/10' : 'border-line bg-card/70'
      }`}
    >
      <div className="relative">
        <Avatar id={player.avatar} size="md" ring={player.is_host} />
        {player.is_host && (
          <span className="absolute -right-1.5 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-warning/50 bg-night">
            <Crown size={12} className="text-warning" />
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 truncate font-display text-[15px] font-semibold">
          {player.username}
          {isMe && <span className="text-[10px] font-semibold text-purple-soft">VOUS</span>}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px]">
          {player.connected ? (
            <>
              <Wifi size={11} className="text-success" />
              <span className="text-success">connecté</span>
            </>
          ) : (
            <>
              <WifiOff size={11} className="text-faint" />
              <span className="text-faint">hors ligne</span>
            </>
          )}
        </p>
      </div>

      {canKick && (
        <button
          onClick={() => onKick(player.id)}
          title={`Retirer ${player.username}`}
          aria-label={`Retirer ${player.username}`}
          className="rounded-lg p-2 text-faint opacity-0 transition-all hover:bg-danger/15 hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
        >
          <UserMinus size={15} />
        </button>
      )}
    </motion.div>
  )
})

export default PlayerCard

/** Emplacement libre en attente d'un joueur. */
export function EmptySlot({ index }) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-dashed border-line/70 px-4 py-3.5">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-dashed border-line font-mono text-xs text-faint">
        {index}
      </span>
      <div className="flex-1">
        <p className="text-sm text-faint">En attente d'un joueur</p>
        <span className="mt-1.5 flex gap-1">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="h-1 w-1 rounded-full bg-faint/60"
              style={{ animation: `pulse 1.4s ${dot * 0.2}s infinite` }}
            />
          ))}
        </span>
      </div>
    </div>
  )
}
