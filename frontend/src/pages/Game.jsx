import { AnimatePresence, motion } from 'framer-motion'
import { Check, Loader2, Users, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef } from 'react'
import AnswerCard from '../components/AnswerCard'
import CountdownOverlay from '../components/CountdownOverlay'
import Leaderboard from '../components/Leaderboard'
import Logo from '../components/Logo'
import QuestionCard from '../components/QuestionCard'
import Timer from '../components/Timer'
import { useRoom } from '../context/RoomContext'
import { useSettings } from '../context/SettingsContext'
import { useServerCountdown } from '../hooks/useServerCountdown'
import { useSound } from '../hooks/useSound'

const LETTERS = ['a', 'b', 'c', 'd']

export default function Game() {
  const { room, countdown, current, leaderboard, playerId, submitAnswer } = useRoom()
  const settings = useSettings()
  const play = useSound()

  const { question, deadline, serverTime, duration, myAnswer, answeredCount, reveal } = current
  const { seconds, ratio, points } = useServerCountdown({ deadline, serverTime, duration })

  const locked = Boolean(myAnswer) || Boolean(reveal)
  const lastTick = useRef(null)

  // Bip discret sur les trois dernieres secondes
  useEffect(() => {
    if (reveal || !question || seconds > 3 || seconds <= 0) return
    if (lastTick.current === seconds) return
    lastTick.current = seconds
    play('urgent')
  }, [seconds, reveal, question, play])

  // Raccourcis clavier A/B/C/D et 1/2/3/4
  useEffect(() => {
    if (!question || locked) return undefined
    const onKey = (event) => {
      const key = event.key.toLowerCase()
      const byLetter = LETTERS.indexOf(key)
      const byNumber = ['1', '2', '3', '4'].indexOf(key)
      const index = byLetter >= 0 ? byLetter : byNumber
      if (index >= 0) submitAnswer(question.index, LETTERS[index])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [question, locked, submitAnswer])

  if (countdown) return <CountdownOverlay value={countdown.value} label={countdown.label} />

  if (!question) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-3 text-muted">
        <Loader2 size={18} className="animate-spin" />
        Préparation de la question...
      </div>
    )
  }

  const outcome = reveal?.outcomes?.[playerId]
  const totalPlayers = room?.players?.length ?? 0
  const answeredIds = Object.keys(reveal?.outcomes ?? {}).filter(
    (id) => reveal.outcomes[id].answer,
  )
  const progress = ((question.index + (reveal ? 1 : 0)) / question.total) * 100

  return (
    <div className="min-h-screen pb-10">
      {/* ---------- Barre superieure ---------- */}
      <header className="sticky top-0 z-30 border-b border-line/60 bg-night/85 backdrop-blur-xl">
        <div className="shell flex h-14 items-center justify-between gap-4">
          <Logo size={26} withText={false} />

          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="hidden truncate font-mono text-[11px] uppercase tracking-wider text-faint sm:block">
              {question.category_label}
            </span>
            <span className="hidden h-3 w-px bg-line sm:block" />
            <span className="whitespace-nowrap font-mono text-[12px] text-muted">
              Question <span className="font-bold text-ink">{question.index + 1}</span> /{' '}
              {question.total}
            </span>
          </div>

          <button
            onClick={() => settings.toggle('sound')}
            aria-label={settings.sound ? 'Couper le son' : 'Activer le son'}
            className={`rounded-lg p-2 transition-colors ${
              settings.sound ? 'text-cyan hover:bg-cyan/10' : 'text-faint hover:bg-white/5'
            }`}
          >
            {settings.sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>

        {/* Barre de progression de la partie */}
        <div className="h-[3px] w-full bg-surface">
          <motion.div
            className="h-full bg-grad-primary"
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          />
        </div>
      </header>

      <div className="shell grid gap-6 pt-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* ---------- Zone de jeu ---------- */}
        <div className="flex flex-col gap-5">
          <QuestionCard question={question} />

          {/* Chronometre et points disponibles */}
          <div className="flex items-center justify-center gap-7 sm:gap-12">
            <Timer
              seconds={reveal ? 0 : seconds}
              ratio={reveal ? 0 : ratio}
              urgent={!reveal && seconds <= 3 && seconds > 0}
            />

            <div className="text-center">
              <p className="eyebrow mb-1.5">Points en jeu</p>
              <p
                className={`font-mono text-[34px] font-bold leading-none tabular-nums transition-colors ${
                  reveal ? 'text-faint' : 'text-ink'
                }`}
              >
                {reveal ? '—' : points}
              </p>
              <p className="mt-1.5 font-mono text-[11px] text-faint">de 200 à 100</p>
            </div>
          </div>

          {/* Quatre reponses */}
          <div className="grid gap-3 sm:grid-cols-2">
            {LETTERS.map((letter) => (
              <AnswerCard
                key={letter}
                letter={letter}
                text={question.options[letter]}
                selected={myAnswer === letter || outcome?.answer === letter}
                locked={locked}
                revealed={Boolean(reveal)}
                isCorrect={reveal?.correct_answer === letter}
                onSelect={() => submitAnswer(question.index, letter)}
              />
            ))}
          </div>

          {/* Etat de la reponse */}
          <div className="flex min-h-[52px] items-center justify-center">
            <AnimatePresence mode="wait">
              {reveal && outcome ? (
                <motion.div
                  key="result"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`flex items-center gap-3 rounded-xl border px-5 py-3 ${
                    outcome.correct
                      ? 'border-success/45 bg-success/10'
                      : outcome.status === 'missed'
                        ? 'border-line bg-card/70'
                        : 'border-danger/45 bg-danger/10'
                  }`}
                >
                  <span
                    className={`font-mono text-xl font-bold ${
                      outcome.points > 0
                        ? 'text-success'
                        : outcome.points < 0
                          ? 'text-danger'
                          : 'text-faint'
                    }`}
                  >
                    {outcome.points > 0 ? `+${outcome.points}` : outcome.points}
                  </span>
                  <span className="text-[13.5px] text-muted">
                    {outcome.correct
                      ? `Bonne réponse en ${outcome.time.toFixed(1)} s`
                      : outcome.status === 'missed'
                        ? 'Aucune réponse envoyée'
                        : 'Mauvaise réponse'}
                  </span>
                </motion.div>
              ) : myAnswer ? (
                <motion.div
                  key="locked"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-2.5 rounded-xl border border-purple/40 bg-purple/10 px-5 py-3"
                >
                  <Check size={16} className="text-purple-soft" />
                  <span className="text-[13.5px] text-ink">Réponse enregistrée</span>
                  <span className="font-mono text-[12px] text-faint">
                    {answeredCount}/{totalPlayers} ont répondu
                  </span>
                </motion.div>
              ) : (
                <motion.p
                  key="hint"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="font-mono text-[11.5px] uppercase tracking-wider text-faint"
                >
                  Raccourcis : A B C D ou 1 2 3 4
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* ---------- Classement en direct ---------- */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="panel p-4">
            <header className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-[15px] font-semibold">Classement</h2>
              <span className="chip">
                <Users size={11} />
                {answeredCount}/{totalPlayers}
              </span>
            </header>

            <Leaderboard
              entries={leaderboard}
              currentPlayerId={playerId}
              answeredIds={answeredIds}
            />

            {/* Points flottants apres la revelation */}
            {reveal && (
              <p className="mt-4 text-center font-mono text-[11px] text-faint">
                Question suivante dans un instant...
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
