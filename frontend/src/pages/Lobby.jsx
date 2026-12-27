import { AnimatePresence } from 'framer-motion'
import { Check, Copy, Link2, LogOut, Loader2, Play, Users, WifiOff } from 'lucide-react'
import { Suspense, lazy, useState } from 'react'
import Button from '../components/Button'

// Arene 3D chargee a part : le salon reste utilisable si la 3D est coupee
const ArenaScene = lazy(() => import('../components/three/ArenaScene'))
import PlayerCard, { EmptySlot } from '../components/PlayerCard'
import { categoryMeta, difficultyMeta } from '../categories'
import { useRoom } from '../context/RoomContext'
import { useToast } from '../context/ToastContext'
import { errorMessage, roomsApi } from '../services/api'

export default function Lobby() {
  const { code, room, isHost, playerId, connection, leaveRoom } = useRoom()
  const toast = useToast()

  const [copied, setCopied] = useState(null)
  const [starting, setStarting] = useState(false)

  if (!room) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-muted">
        <Loader2 size={18} className="animate-spin" />
        Connexion au salon...
      </div>
    )
  }

  const players = room.players ?? []
  const freeSlots = Math.max(0, room.max_players - players.length)
  const canStart = isHost && players.length >= 2 && room.status === 'waiting'
  const meta = categoryMeta(room.category)
  const difficulty = difficultyMeta(room.difficulty)

  const copy = async (text, key, message) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      toast.success(message)
      setTimeout(() => setCopied(null), 1800)
    } catch {
      toast.error('Copie impossible, copiez le code manuellement.')
    }
  }

  const handleStart = async () => {
    setStarting(true)
    try {
      await roomsApi.start(code)
    } catch (error) {
      toast.error(errorMessage(error, 'Impossible de lancer la partie.'))
      setStarting(false)
    }
  }

  return (
    <div className="shell pb-20 pt-8">
      {connection !== 'online' && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-[13px] text-warning">
          <WifiOff size={15} />
          {connection === 'reconnecting' ? 'Reconnexion en cours...' : 'Connexion interrompue.'}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        {/* ----- Panneau du salon ----- */}
        <aside className="flex flex-col gap-5">
          <section className="panel panel-topline relative overflow-hidden p-6 text-center">
            {/* Decor d'arene : cercles concentriques discrets */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 -top-10 mx-auto opacity-25"
              width="340"
              height="200"
              viewBox="0 0 340 200"
            >
              <ellipse cx="170" cy="100" rx="160" ry="62" fill="none" stroke="#25304A" />
              <ellipse cx="170" cy="100" rx="120" ry="46" fill="none" stroke="#25304A" />
              <ellipse cx="170" cy="100" rx="80" ry="30" fill="none" stroke="#8B5CF6" strokeOpacity="0.4" />
            </svg>

            <p className="eyebrow relative">Salon d'attente</p>
            <h1 className="relative mt-2 truncate font-display text-[22px] font-bold">{room.name}</h1>

            <p className="relative mt-6 font-mono text-[11px] uppercase tracking-[0.2em] text-faint">
              Code du salon
            </p>
            <p className="relative mt-2 font-mono text-[42px] font-bold tracking-[0.18em] text-gradient">
              {code}
            </p>

            <div className="relative mt-5 flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                className="flex-1 whitespace-nowrap"
                icon={copied === 'code' ? Check : Copy}
                onClick={() => copy(code, 'code', 'Code copié.')}
              >
                Copier le code
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="flex-1 whitespace-nowrap"
                title="Copier le lien d'invitation"
                icon={copied === 'link' ? Check : Link2}
                onClick={() =>
                  // Le lien mene a l'accueil avec le code pre-rempli : un
                  // nouveau joueur peut d'abord choisir son pseudo.
                  copy(`${window.location.origin}/?code=${code}`, 'link', 'Lien copié.')
                }
              >
                Copier le lien
              </Button>
            </div>
          </section>

          <section className="panel p-5">
            <p className="eyebrow mb-3">Configuration</p>
            <dl className="flex flex-col">
              <Row label="Catégorie" value={meta.label} />
              <Row label="Difficulté" value={difficulty.label} color={difficulty.color} />
              <Row label="Questions" value={room.question_count} />
              <Row label="Temps / question" value={`${room.time_per_question} s`} />
              <Row label="Capacité" value={`${players.length} / ${room.max_players}`} />
            </dl>
          </section>

          <div className="flex flex-col gap-2.5">
            {isHost ? (
              <Button
                magnetic
                icon={Play}
                onClick={handleStart}
                loading={starting}
                disabled={!canStart}
                className="w-full"
              >
                {players.length < 2 ? 'En attente de joueurs' : 'Lancer la partie'}
              </Button>
            ) : (
              <div className="flex items-center justify-center gap-2.5 rounded-xl border border-line bg-card/60 px-4 py-3.5 text-[13.5px] text-muted">
                <span className="flex gap-1">
                  {[0, 1, 2].map((dot) => (
                    <span
                      key={dot}
                      className="h-1.5 w-1.5 animate-pulse rounded-full bg-purple-soft"
                      style={{ animationDelay: `${dot * 0.18}s` }}
                    />
                  ))}
                </span>
                L'hôte va lancer la partie
              </div>
            )}

            <Button variant="ghost" icon={LogOut} onClick={leaveRoom} className="w-full">
              Quitter le salon
            </Button>
          </div>
        </aside>

        {/* ----- Liste des joueurs ----- */}
        <section className="panel overflow-hidden">
          {/* Arene : un seul canvas pour tous les jetons des joueurs */}
          <div className="relative h-[210px] border-b border-line/70 bg-[radial-gradient(ellipse_at_50%_120%,rgba(139,92,246,0.16),transparent_70%)] sm:h-[240px]">
            <Suspense fallback={null}>
              <ArenaScene
                players={players}
                maxPlayers={room.max_players}
                currentPlayerId={playerId}
                className="absolute inset-0"
              />
            </Suspense>
          </div>

          <div className="p-5 sm:p-6">
          <header className="mb-5 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-[17px] font-semibold">
              <Users size={16} className="text-purple-soft" />
              Joueurs
            </h2>
            <span className="chip">
              {players.length} / {room.max_players}
            </span>
          </header>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {/* Mode par defaut : "popLayout" mesure l'element sortant et
                entre en conflit avec la grille, pour un gain visuel nul. */}
            <AnimatePresence initial={false}>
              {players.map((player) => (
                <PlayerCard
                  key={player.id}
                  player={player}
                  isMe={player.id === playerId}
                  canKick={isHost && player.id !== playerId && room.status === 'waiting'}
                  onKick={async (target) => {
                    try {
                      await roomsApi.kick(code, target)
                    } catch (error) {
                      toast.error(errorMessage(error))
                    }
                  }}
                />
              ))}
            </AnimatePresence>

            {Array.from({ length: freeSlots }).map((_, index) => (
              <EmptySlot key={`slot-${index}`} index={players.length + index + 1} />
            ))}
          </div>

          {players.length < 2 && (
            <p className="mt-5 rounded-xl border border-line/60 bg-surface/60 px-4 py-3 text-center text-[13px] text-muted">
              Il faut au moins deux joueurs pour commencer. Partagez le code{' '}
              <span className="font-mono font-bold text-purple-soft">{code}</span>.
            </p>
          )}
          </div>
        </section>
      </div>
    </div>
  )
}

function Row({ label, value, color }) {
  return (
    <div className="flex items-center justify-between border-b border-line/40 py-2 last:border-0">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="font-mono text-[13px]" style={color ? { color } : undefined}>
        {value}
      </dd>
    </div>
  )
}
