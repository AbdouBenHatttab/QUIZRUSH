import { motion } from 'framer-motion'
import { Crown, Home, Loader2, RotateCcw, Target, Timer, Trophy } from 'lucide-react'
import { Suspense, lazy, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Avatar from '../components/Avatar'
import Button from '../components/Button'
import Confetti from '../components/Confetti'

// Le podium 3D est charge uniquement sur cette page
const Podium3D = lazy(() => import('../components/three/Podium3D'))
import { categoryMeta, difficultyMeta } from '../categories'
import { usePlayer } from '../context/PlayerContext'
import { useRoom } from '../context/RoomContext'
import { useToast } from '../context/ToastContext'
import { errorMessage, roomsApi } from '../services/api'

export default function Results() {
  const { code, results, playerId, isHost } = useRoom()
  const { refresh } = usePlayer()
  const navigate = useNavigate()
  const toast = useToast()
  const [replaying, setReplaying] = useState(false)

  // Les statistiques du joueur ont change : on les recharge depuis Redis
  useEffect(() => {
    if (results) refresh().catch(() => {})
  }, [results, refresh])

  if (!results) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-muted">
        <Loader2 size={18} className="animate-spin" />
        Calcul des résultats...
      </div>
    )
  }

  const ranking = results.ranking ?? []
  const winner = ranking[0]
  const me = ranking.find((entry) => entry.player_id === playerId)
  const iWon = me && winner && me.player_id === winner.player_id

  const handleReplay = async () => {
    setReplaying(true)
    try {
      await roomsApi.restart(code)
    } catch (error) {
      toast.error(errorMessage(error, 'Impossible de relancer la partie.'))
      setReplaying(false)
    }
  }

  return (
    <div className="shell relative pb-20 pt-8">
      <Confetti />

      {/* ---------- Annonce du vainqueur ---------- */}
      <motion.header
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="relative z-10 text-center"
      >
        <span className="chip mx-auto mb-4 border-warning/40">
          <Trophy size={13} className="text-warning" />
          Partie terminée
        </span>
        <h1 className="font-display text-[30px] font-bold tracking-tight sm:text-[40px]">
          {iWon ? (
            <>
              Victoire, <span className="text-gradient">{me.username}</span> !
            </>
          ) : (
            <>
              <span className="text-gradient">{winner?.username}</span> remporte la partie
            </>
          )}
        </h1>
        <p className="mt-2.5 font-mono text-[13px] text-muted">
          {categoryMeta(results.category).label} · {difficultyMeta(results.difficulty).label} ·{' '}
          {results.question_count} questions
        </p>
      </motion.header>

      {/* ---------- Podium 3D ---------- */}
      <div className="relative z-0 -mt-2 h-[340px] sm:h-[440px]">
        <Suspense fallback={null}>
          <Podium3D ranking={ranking} className="h-full w-full" />
        </Suspense>
      </div>

      <div className="relative z-10 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        {/* ---------- Classement final ---------- */}
        <section className="panel overflow-hidden">
          <header className="border-b border-line/70 px-5 py-4">
            <h2 className="font-display text-[16px] font-semibold">Classement final</h2>
          </header>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="border-b border-line/60 font-mono text-[10.5px] uppercase tracking-wider text-faint">
                  <th className="px-5 py-3 font-medium">#</th>
                  <th className="py-3 font-medium">Joueur</th>
                  <th className="py-3 text-center font-medium">Bonnes</th>
                  <th className="py-3 text-center font-medium">Fausses</th>
                  <th className="py-3 text-center font-medium">Sans rép.</th>
                  <th className="py-3 text-center font-medium">Précision</th>
                  <th className="py-3 text-center font-medium">Temps moy.</th>
                  <th className="px-5 py-3 text-right font-medium">Score</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((entry) => (
                  <tr
                    key={entry.player_id}
                    className={`border-b border-line/40 text-[13.5px] last:border-0 ${
                      entry.player_id === playerId ? 'bg-purple/8' : ''
                    }`}
                  >
                    <td className="px-5 py-3 font-mono font-bold text-faint">{entry.rank}</td>
                    <td className="py-3">
                      <span className="flex items-center gap-2.5">
                        <Avatar id={entry.avatar} size="xs" />
                        <span className="truncate font-medium">{entry.username}</span>
                        {entry.rank === 1 && <Crown size={13} className="text-warning" />}
                      </span>
                    </td>
                    <td className="py-3 text-center font-mono text-success">{entry.correct}</td>
                    <td className="py-3 text-center font-mono text-danger">{entry.wrong}</td>
                    <td className="py-3 text-center font-mono text-faint">{entry.missed}</td>
                    <td className="py-3 text-center font-mono">{entry.accuracy} %</td>
                    <td className="py-3 text-center font-mono text-muted">
                      {entry.average_time} s
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-bold">{entry.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ---------- Performance personnelle ---------- */}
        <aside className="flex flex-col gap-4">
          {me && (
            <section className="panel panel-topline p-5">
              <p className="eyebrow mb-4">Votre performance</p>

              <div className="flex items-center gap-3.5">
                <Avatar id={me.avatar} size="lg" ring />
                <div>
                  <p className="font-display text-[17px] font-semibold">{me.username}</p>
                  <p className="font-mono text-[12px] text-muted">
                    {me.rank}
                    <sup>{me.rank === 1 ? 'er' : 'e'}</sup> sur {ranking.length}
                  </p>
                </div>
                <p className="ml-auto font-mono text-[26px] font-bold text-gradient">{me.score}</p>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <Stat icon={Target} label="Précision" value={`${me.accuracy} %`} />
                <Stat icon={Timer} label="Temps moyen" value={`${me.average_time} s`} />
              </div>

              <div className="mt-4 flex flex-col gap-1.5 text-[13px]">
                <Line label="Bonnes réponses" value={me.correct} color="text-success" />
                <Line label="Mauvaises réponses" value={me.wrong} color="text-danger" />
                <Line label="Sans réponse" value={me.missed} color="text-faint" />
              </div>
            </section>
          )}

          <div className="flex flex-col gap-2.5">
            {isHost ? (
              <Button magnetic icon={RotateCcw} onClick={handleReplay} loading={replaying}>
                Rejouer
              </Button>
            ) : (
              <div className="rounded-xl border border-line bg-card/60 px-4 py-3 text-center text-[13px] text-muted">
                L'hôte peut relancer une nouvelle partie
              </div>
            )}
            <Button variant="secondary" icon={Trophy} onClick={() => navigate('/classement')}>
              Voir le classement
            </Button>
            <Button variant="ghost" icon={Home} onClick={() => navigate('/')}>
              Retour à l'accueil
            </Button>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl border border-line/70 bg-surface/70 p-3">
      <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-faint">
        <Icon size={11} />
        {label}
      </p>
      <p className="mt-1.5 font-mono text-[18px] font-bold">{value}</p>
    </div>
  )
}

function Line({ label, value, color }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted">{label}</span>
      <span className={`font-mono font-medium ${color}`}>{value}</span>
    </div>
  )
}
