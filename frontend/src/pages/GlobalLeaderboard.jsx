import { Crown, Loader2, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Avatar from '../components/Avatar'
import Button from '../components/Button'
import EmptyState from '../components/EmptyState'
import { usePlayer } from '../context/PlayerContext'
import { quizApi } from '../services/api'

const MEDALS = ['#FFD36B', '#D8E0EC', '#D9995B']
// Ordre d'affichage du podium : 2e, 1er, 3e
const PODIUM_ORDER = [1, 0, 2]
// Hauteur des marches, indexee par la place reelle (0 = premier)
const PODIUM_HEIGHTS = ['h-28', 'h-20', 'h-14']

export default function GlobalLeaderboard() {
  const { player } = usePlayer()
  const navigate = useNavigate()
  const [entries, setEntries] = useState(null)

  // Donnees reelles : Redis Sorted Set leaderboard:global
  // Le backend ne renvoie que les joueurs ayant termine une partie.
  useEffect(() => {
    quizApi
      .leaderboard(100)
      .then(setEntries)
      .catch(() => setEntries([]))
  }, [])

  if (entries === null) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-muted">
        <Loader2 size={18} className="animate-spin" />
        Chargement du classement...
      </div>
    )
  }

  if (entries.length === 0) {
    return (
      <div className="shell pt-10">
        <div className="panel">
          <EmptyState
            icon={Trophy}
            title="Le classement est encore vide"
            description="Aucune partie n'a été terminée pour le moment. Lancez la première et inscrivez votre nom en haut du tableau."
            action={<Button onClick={() => navigate('/creer')}>Créer une partie</Button>}
          />
        </div>
      </div>
    )
  }

  // Place reelle dans le tableau (0 = premier) : fiable meme si le
  // classement ne commence pas a 1.
  const podium = PODIUM_ORDER.map((index) =>
    entries[index] ? { entry: entries[index], place: index } : null,
  ).filter(Boolean)
  const myEntry = entries.find((entry) => entry.player_id === player?.id)

  return (
    <div className="shell pb-20 pt-8">
      <header className="mb-8">
        <p className="eyebrow mb-2">Depuis le début</p>
        <h1 className="font-display text-[30px] font-bold tracking-tight sm:text-[36px]">
          Classement <span className="text-gradient">global</span>
        </h1>
        <p className="mt-2 text-[14px] text-muted">
          Scores cumulés de toutes les parties, conservés dans Redis.
        </p>
      </header>

      {/* ---------- Podium ---------- */}
      {entries.length >= 2 && (
        <section className="panel panel-topline mb-5 px-4 pb-5 pt-8 sm:px-8">
          <div className="flex items-end justify-center gap-3 sm:gap-6">
            {podium.map(({ entry, place }) => {
              return (
                <div key={entry.player_id} className="flex w-full max-w-[160px] flex-col items-center">
                  {place === 0 && <Crown size={20} className="mb-2 text-warning" />}
                  <Avatar id={entry.avatar} size={place === 0 ? 'xl' : 'lg'} ring={place === 0} />
                  <p className="mt-2.5 max-w-full truncate text-center text-[14px] font-medium">
                    {entry.username}
                  </p>
                  <p
                    className="font-mono text-[15px] font-bold"
                    style={{ color: MEDALS[place] }}
                  >
                    {entry.score}
                  </p>
                  <div
                    className={`mt-3 w-full rounded-t-xl border-x border-t ${PODIUM_HEIGHTS[place]}`}
                    style={{
                      background: `linear-gradient(180deg, ${MEDALS[place]}26, transparent)`,
                      borderColor: `${MEDALS[place]}55`,
                    }}
                  >
                    <p
                      className="pt-2 text-center font-mono text-[22px] font-bold"
                      style={{ color: MEDALS[place] }}
                    >
                      {entry.rank}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* ---------- Position du joueur courant ---------- */}
      {myEntry && (
        <div className="mb-5 flex items-center gap-3.5 rounded-2xl border border-purple/45 bg-purple/10 px-5 py-4">
          <span className="font-mono text-[18px] font-bold text-purple-soft">#{myEntry.rank}</span>
          <Avatar id={myEntry.avatar} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-medium">{myEntry.username}</p>
            <p className="font-mono text-[11px] text-muted">
              {myEntry.games_played} partie{myEntry.games_played > 1 ? 's' : ''} ·{' '}
              {myEntry.victories} victoire{myEntry.victories > 1 ? 's' : ''}
            </p>
          </div>
          <span className="font-mono text-[19px] font-bold">{myEntry.score}</span>
        </div>
      )}

      {/* ---------- Tableau complet ---------- */}
      <section className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left">
            <thead>
              <tr className="border-b border-line/60 font-mono text-[10.5px] uppercase tracking-wider text-faint">
                <th className="px-5 py-3 font-medium">Rang</th>
                <th className="py-3 font-medium">Joueur</th>
                <th className="py-3 text-center font-medium">Parties</th>
                <th className="py-3 text-center font-medium">Victoires</th>
                <th className="px-5 py-3 text-right font-medium">Score cumulé</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr
                  key={entry.player_id}
                  className={`border-b border-line/40 text-[13.5px] transition-colors last:border-0 hover:bg-white/[0.02] ${
                    entry.player_id === player?.id ? 'bg-purple/8' : ''
                  }`}
                >
                  <td className="px-5 py-3">
                    <span
                      className="font-mono font-bold"
                      style={{ color: MEDALS[entry.rank - 1] ?? '#64748B' }}
                    >
                      {entry.rank}
                    </span>
                  </td>
                  <td className="py-3">
                    <span className="flex items-center gap-2.5">
                      <Avatar id={entry.avatar} size="xs" />
                      <span className="truncate font-medium">{entry.username}</span>
                    </span>
                  </td>
                  <td className="py-3 text-center font-mono text-muted">{entry.games_played}</td>
                  <td className="py-3 text-center font-mono text-warning">{entry.victories}</td>
                  <td className="px-5 py-3 text-right font-mono font-bold">{entry.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
