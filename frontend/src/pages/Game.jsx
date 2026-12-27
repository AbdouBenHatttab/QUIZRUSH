import { AnimatePresence, motion } from 'framer-motion'
import { Check, Loader2, LogOut, Users, Volume2, VolumeX, WifiOff } from 'lucide-react'
import { useCallback, useEffect } from 'react'
import AnswerCard from '../components/AnswerCard'
import CountdownOverlay from '../components/CountdownOverlay'
import GameTimer from '../components/GameTimer'
import Leaderboard from '../components/Leaderboard'
import Logo from '../components/Logo'
import QuestionCard from '../components/QuestionCard'
import { useRoom } from '../context/RoomContext'
import { useSettings } from '../context/SettingsContext'

const LETTERS = ['a', 'b', 'c', 'd']

export default function Game() {
  const { room, countdown, current, leaderboard, playerId, submitAnswer, leaveRoom, connection } =
    useRoom()
  const settings = useSettings()

  const { question, deadline, serverTime, duration, myAnswer, answeredIds, reveal } = current
  const revealed = Boolean(reveal)
  // Les cartes ne se verrouillent qu'a la revelation : tant que le
  // chronometre tourne, le joueur peut corriger un clic rate.
  const locked = revealed
  const questionIndex = question?.index

  // Reference stable : les cartes de reponse ne se redessinent pas pour rien
  const handleSelect = useCallback(
    (letter) => {
      // Recliquer sur le meme choix ne sert a rien : on evite un aller-retour
      if (letter === myAnswer) return
      submitAnswer(questionIndex, letter)
    },
    [submitAnswer, questionIndex, myAnswer],
  )

  // Raccourcis clavier A/B/C/D et 1/2/3/4
  useEffect(() => {
    if (!question || locked) return undefined
    const onKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.toLowerCase()
      const byLetter = LETTERS.indexOf(key)
      const byNumber = ['1', '2', '3', '4'].indexOf(key)
      const index = byLetter >= 0 ? byLetter : byNumber
      if (index >= 0) handleSelect(LETTERS[index])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [question, locked, handleSelect])

  if (countdown) return <CountdownOverlay value={countdown.value} label={countdown.label} />

  if (!question) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 text-muted">
        <Loader2 size={20} className="animate-spin text-purple-soft" />
        <p className="text-sm">Préparation de la question...</p>
      </div>
    )
  }

  const outcome = reveal?.outcomes?.[playerId]
  const players = room?.players ?? []
  const totalPlayers = players.length
  // Pendant la question : joueurs ayant repondu. Apres : tous ceux qui ont joue.
  const answeredNow = revealed
    ? Object.keys(reveal.outcomes ?? {}).filter((id) => reveal.outcomes[id].answer)
    : answeredIds
  const progress = ((question.index + (revealed ? 1 : 0)) / question.total) * 100

  return (
    <div className="min-h-screen pb-10">
      {/* ---------- Barre superieure ---------- */}
      <header className="sticky top-0 z-30 border-b border-line/60 bg-night/85 backdrop-blur-xl">
        <div className="shell flex h-14 items-center justify-between gap-3">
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

          <div className="flex items-center gap-1">
            {connection !== 'online' && (
              <span
                title="Connexion interrompue"
                className="flex items-center gap-1.5 rounded-lg bg-warning/10 px-2 py-1 text-[11px] text-warning"
              >
                <WifiOff size={13} />
                <span className="hidden sm:inline">Reconnexion</span>
              </span>
            )}

            <button
              onClick={() => settings.toggle('sound')}
              aria-label={settings.sound ? 'Couper le son' : 'Activer le son'}
              className={`rounded-lg p-2 transition-colors ${
                settings.sound ? 'text-cyan hover:bg-cyan/10' : 'text-faint hover:bg-white/5'
              }`}
            >
              {settings.sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>

            <button
              onClick={leaveRoom}
              title="Quitter la partie"
              aria-label="Quitter la partie"
              className="rounded-lg p-2 text-faint transition-colors hover:bg-danger/10 hover:text-danger"
            >
              <LogOut size={17} />
            </button>
          </div>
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

      <div className="shell grid grid-cols-1 gap-6 pt-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* ---------- Zone de jeu ---------- */}
        <div className="flex flex-col gap-5">
          <QuestionCard question={question} />

          {/* Seul ce composant se redessine a chaque image */}
          <GameTimer
            deadline={deadline}
            serverTime={serverTime}
            duration={duration}
            revealed={revealed}
          />

          {/* Quatre reponses */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {LETTERS.map((letter) => (
              <AnswerCard
                key={letter}
                letter={letter}
                text={question.options[letter]}
                selected={myAnswer === letter || outcome?.answer === letter}
                locked={locked}
                revealed={revealed}
                isCorrect={reveal?.correct_answer === letter}
                onSelect={handleSelect}
              />
            ))}
          </div>

          {/* Etat de la reponse */}
          <div className="relative flex min-h-[56px] items-center justify-center">
            {/* Points gagnes qui s'envolent */}
            <AnimatePresence>
              {revealed && outcome && outcome.points !== 0 && (
                <motion.span
                  key={`float-${question.index}`}
                  initial={{ opacity: 0, y: 8, scale: 0.8 }}
                  animate={{ opacity: [0, 1, 1, 0], y: -58, scale: 1.1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.4, times: [0, 0.15, 0.7, 1] }}
                  className={`pointer-events-none absolute font-mono text-[30px] font-bold ${
                    outcome.points > 0 ? 'text-success' : 'text-danger'
                  }`}
                >
                  {outcome.points > 0 ? `+${outcome.points}` : outcome.points}
                </motion.span>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              {revealed && outcome ? (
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
                  className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl border border-purple/40 bg-purple/10 px-5 py-3"
                >
                  <span className="flex items-center gap-2">
                    <Check size={16} className="text-purple-soft" />
                    <span className="text-[13.5px] text-ink">
                      Réponse enregistrée · vous pouvez encore la changer
                    </span>
                  </span>
                  <span className="font-mono text-[12px] text-faint">
                    {answeredIds.length}/{totalPlayers} ont répondu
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
                {answeredNow.length}/{totalPlayers}
              </span>
            </header>

            <Leaderboard
              entries={leaderboard}
              currentPlayerId={playerId}
              answeredIds={answeredNow}
              showAnswered={!revealed}
            />

            {revealed && (
              <p className="mt-4 text-center font-mono text-[11px] text-faint">
                {reveal.is_last ? 'Calcul des résultats...' : 'Question suivante dans un instant...'}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
