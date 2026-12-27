import { Clock, History as HistoryIcon, Loader2, Target } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../components/Button'
import EmptyState from '../components/EmptyState'
import { categoryMeta, difficultyMeta } from '../categories'
import { usePlayer } from '../context/PlayerContext'
import { usersApi } from '../services/api'

const RANK_COLORS = ['#FFD36B', '#D8E0EC', '#D9995B']

function formatDate(timestamp) {
  return new Date(timestamp * 1000).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function History() {
  const { player, ready } = usePlayer()
  const navigate = useNavigate()
  const [games, setGames] = useState(null)

  // Historique reel : Redis LIST user:{id}:history
  useEffect(() => {
    if (!ready) return
    if (!player) {
      setGames([])
      return
    }
    usersApi
      .history(player.id, 50)
      .then(setGames)
      .catch(() => setGames([]))
  }, [ready, player])

  if (games === null) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-muted">
        <Loader2 size={18} className="animate-spin" />
        Chargement de l'historique...
      </div>
    )
  }

  return (
    <div className="shell pb-20 pt-8">
      <header className="mb-8">
        <p className="eyebrow mb-2">Vos parties</p>
        <h1 className="font-display text-[30px] font-bold tracking-tight sm:text-[36px]">
          <span className="text-gradient">Historique</span>
        </h1>
        {player && (
          <p className="mt-2 text-[14px] text-muted">
            {player.username} · {player.games_played} partie
            {player.games_played > 1 ? 's' : ''} jouée{player.games_played > 1 ? 's' : ''} ·{' '}
            {player.victories} victoire{player.victories > 1 ? 's' : ''}
          </p>
        )}
      </header>

      {games.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={HistoryIcon}
            title="Aucune partie pour le moment"
            description={
              player
                ? "Vos parties terminées apparaîtront ici avec votre score, votre position et votre précision."
                : 'Créez un pseudo depuis l\'accueil pour commencer à jouer et suivre vos résultats.'
            }
            action={
              <Button onClick={() => navigate(player ? '/creer' : '/')}>
                {player ? 'Créer une partie' : "Aller à l'accueil"}
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {games.map((game) => {
            const meta = categoryMeta(game.category)
            const difficulty = difficultyMeta(game.difficulty)
            const Icon = meta.icon
            return (
              <li key={game.game_id} className="panel p-5 transition-colors hover:border-purple/40">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl border"
                      style={{ borderColor: `${meta.color}44`, background: `${meta.color}14` }}
                    >
                      <Icon size={18} style={{ color: meta.color }} />
                    </span>
                    <div>
                      <p className="font-display text-[15px] font-semibold">{meta.label}</p>
                      <p className="font-mono text-[11px] text-faint">{formatDate(game.played_at)}</p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-[22px] font-bold leading-none">{game.score}</p>
                    <p className="mt-1 font-mono text-[11px] text-faint">points</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span
                    className="chip"
                    style={{ borderColor: `${RANK_COLORS[game.rank - 1] ?? '#25304A'}66` }}
                  >
                    <span style={{ color: RANK_COLORS[game.rank - 1] ?? '#94A3B8' }}>
                      {game.rank}
                      <sup>{game.rank === 1 ? 'er' : 'e'}</sup>
                    </span>
                    / {game.players} joueurs
                  </span>
                  <span className="chip" style={{ borderColor: `${difficulty.color}55` }}>
                    {difficulty.label}
                  </span>
                  <span className="chip">
                    <Target size={11} />
                    {game.accuracy} %
                  </span>
                  <span className="chip">
                    <Clock size={11} />
                    {game.average_time} s
                  </span>
                </div>

                <div className="mt-4 flex gap-1.5 text-[11.5px] font-mono">
                  <span className="flex-1 rounded-lg bg-success/10 py-1.5 text-center text-success">
                    {game.correct} bonnes
                  </span>
                  <span className="flex-1 rounded-lg bg-danger/10 py-1.5 text-center text-danger">
                    {game.wrong} fausses
                  </span>
                  <span className="flex-1 rounded-lg bg-white/5 py-1.5 text-center text-faint">
                    {game.missed} sans rép.
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
