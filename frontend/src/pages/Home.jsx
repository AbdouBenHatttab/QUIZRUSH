import { ArrowRight, LogIn, Sparkles, Timer, Trophy, Users } from 'lucide-react'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Avatar, { AVATARS } from '../components/Avatar'
import Button from '../components/Button'

// La scene 3D est chargee a part : la page s'affiche sans l'attendre
const HeroScene = lazy(() => import('../components/three/HeroScene'))
import { usePlayer } from '../context/PlayerContext'
import { useToast } from '../context/ToastContext'
import { errorMessage, quizApi, roomsApi } from '../services/api'

const STEPS = [
  { icon: Users, title: 'Créez ou rejoignez', text: 'Un code à six caractères suffit pour réunir vos amis.' },
  { icon: Timer, title: 'Répondez vite', text: 'Plus vous répondez tôt, plus vous marquez de points.' },
  { icon: Trophy, title: 'Dominez le classement', text: 'Vos scores sont cumulés dans le classement global.' },
]

export default function Home() {
  const navigate = useNavigate()
  const toast = useToast()
  const { player, ensurePlayer, updatePlayer, ready } = usePlayer()

  const [username, setUsername] = useState('')
  const [avatar, setAvatar] = useState('bolt')
  const [roomCode, setRoomCode] = useState('')
  const [busy, setBusy] = useState(null)
  const [topPlayers, setTopPlayers] = useState([])
  const [searchParams] = useSearchParams()
  const nameInput = useRef(null)

  // Lien d'invitation : /?code=ABC123 pre-remplit le champ et met le
  // curseur sur le pseudo, il ne reste qu'a cliquer sur Rejoindre.
  useEffect(() => {
    const invited = searchParams.get('code')
    if (invited) {
      setRoomCode(invited.toUpperCase().slice(0, 6))
      nameInput.current?.focus()
    }
  }, [searchParams])

  useEffect(() => {
    if (player) {
      setUsername(player.username)
      setAvatar(player.avatar)
    }
  }, [player])

  // Classement reel lu depuis Redis
  useEffect(() => {
    quizApi.leaderboard(5).then(setTopPlayers).catch(() => {})
  }, [])

  const validName = username.trim().length >= 2

  /**
   * Choix d'un avatar.
   * Si le joueur existe deja, on enregistre tout de suite : la barre de
   * navigation, le salon et le podium doivent montrer le bon avatar sans
   * attendre que la partie soit creee.
   */
  const chooseAvatar = async (id) => {
    setAvatar(id)
    if (!player || player.avatar === id) return
    try {
      await updatePlayer(validName ? username.trim() : player.username, id)
    } catch (error) {
      setAvatar(player.avatar)
      toast.error(errorMessage(error, "Impossible de changer d'avatar."))
    }
  }

  /**
   * Meme logique pour le pseudo, enregistre quand on quitte le champ.
   * On renvoie l'avatar du profil enregistre, pas celui de l'etat local :
   * sinon un etat non synchronise ecraserait l'avatar choisi.
   */
  const savePseudo = async () => {
    const name = username.trim()
    if (!player || !validName || name === player.username) return
    try {
      await updatePlayer(name, player.avatar)
    } catch (error) {
      setUsername(player.username)
      toast.error(errorMessage(error, 'Impossible de changer le pseudo.'))
    }
  }

  const handleCreate = async () => {
    if (!validName) return toast.warning('Choisissez un pseudo de 2 caractères minimum.')
    setBusy('create')
    try {
      await ensurePlayer(username.trim(), avatar)
      navigate('/creer')
    } catch (error) {
      toast.error(errorMessage(error, 'Impossible de créer le profil.'))
    } finally {
      setBusy(null)
    }
  }

  const handleJoin = async () => {
    if (!validName) return toast.warning('Choisissez un pseudo de 2 caractères minimum.')
    if (roomCode.trim().length !== 6) return toast.warning('Le code doit contenir six caractères.')

    setBusy('join')
    try {
      await ensurePlayer(username.trim(), avatar)
      const code = roomCode.trim().toUpperCase()
      await roomsApi.join(code)
      navigate(`/r/${code}/salon`)
    } catch (error) {
      toast.error(errorMessage(error, 'Impossible de rejoindre ce salon.'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="shell pb-20 pt-10 lg:pt-14">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14">
        {/* ----- Colonne gauche : accroche et formulaire ----- */}
        <section className="order-2 lg:order-1">
          <span className="chip mb-6">
            <Sparkles size={13} className="text-purple-soft" />
            Quiz multijoueur en temps réel
          </span>

          <h1 className="font-display text-[34px] font-bold leading-[1.1] tracking-tight sm:text-[44px] lg:text-[54px]">
            Testez vos connaissances.
            <br />
            <span className="text-gradient">Défiez vos amis.</span>
          </h1>

          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted">
            Créez un salon, partagez le code et répondez plus vite que les autres.
            Chaque seconde gagnée vaut des points.
          </p>

          <div className="panel panel-topline mt-8 p-5 sm:p-6">
            <label className="label" htmlFor="pseudo">
              Votre pseudo
            </label>
            <input
              id="pseudo"
              ref={nameInput}
              className="field"
              placeholder="Entrez votre pseudo"
              value={username}
              maxLength={18}
              onChange={(event) => setUsername(event.target.value)}
              onBlur={savePseudo}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return
                // Avec un code deja saisi, Entree rejoint la partie
                if (roomCode.trim().length === 6) handleJoin()
                else handleCreate()
              }}
            />

            <p className="label mt-5">Choisissez votre avatar</p>
            <div className="flex flex-wrap gap-2">
              {AVATARS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => chooseAvatar(item.id)}
                  aria-label={`Avatar ${item.label}`}
                  aria-pressed={avatar === item.id}
                  className={`rounded-xl p-0.5 transition-all duration-200 ${
                    avatar === item.id
                      ? 'scale-105 ring-2 ring-purple ring-offset-2 ring-offset-card'
                      : 'opacity-55 hover:opacity-100'
                  }`}
                >
                  <Avatar id={item.id} size="sm" />
                </button>
              ))}
            </div>

            <Button
              magnetic
              className="group mt-6 w-full"
              onClick={handleCreate}
              loading={busy === 'create'}
              disabled={!ready}
              iconRight={ArrowRight}
            >
              Créer une partie
            </Button>

            <div className="my-5 flex items-center gap-3">
              <span className="divider" />
              <span className="font-mono text-[11px] uppercase tracking-widest text-faint">ou</span>
              <span className="divider" />
            </div>

            <label className="label" htmlFor="code">
              Code du salon
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                id="code"
                className="field-code flex-1"
                placeholder="ABC123"
                maxLength={6}
                value={roomCode}
                onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
                onKeyDown={(event) => event.key === 'Enter' && handleJoin()}
              />
              <Button
                variant="secondary"
                icon={LogIn}
                onClick={handleJoin}
                loading={busy === 'join'}
                className="sm:w-auto"
              >
                Rejoindre
              </Button>
            </div>
          </div>
        </section>

        {/* ----- Colonne droite : composition 3D ----- */}
        <section className="order-1 lg:order-2">
          <div className="relative h-[290px] sm:h-[380px] lg:h-[520px]">
            <Suspense fallback={null}>
              <HeroScene className="h-full w-full" />
            </Suspense>
          </div>
        </section>
      </div>

      {/* ----- Les trois etapes du jeu ----- */}
      <section className="mt-16 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {STEPS.map((step, index) => (
          <article key={step.title} className="panel flex items-start gap-4 p-5">
            <span className="section-number shrink-0">{String(index + 1).padStart(2, '0')}</span>
            <div>
              <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold">
                <step.icon size={15} className="text-purple-soft" />
                {step.title}
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{step.text}</p>
            </div>
          </article>
        ))}
      </section>

      {/* ----- Classement global compact (donnees reelles) ----- */}
      {topPlayers.length > 0 && (
        <section className="panel mt-6 overflow-hidden">
          <header className="flex items-center justify-between border-b border-line/70 px-5 py-4">
            <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold">
              <Trophy size={15} className="text-warning" />
              Meilleurs joueurs
            </h2>
            <button
              onClick={() => navigate('/classement')}
              className="font-mono text-[11px] uppercase tracking-wider text-purple-soft transition-colors hover:text-cyan"
            >
              Tout voir
            </button>
          </header>

          <ul className="divide-y divide-line/60">
            {topPlayers.map((entry) => (
              <li key={entry.player_id} className="flex items-center gap-3 px-5 py-3">
                <span className="w-5 font-mono text-[13px] font-bold text-faint">{entry.rank}</span>
                <Avatar id={entry.avatar} size="xs" />
                <span className="flex-1 truncate text-[14px]">{entry.username}</span>
                <span className="font-mono text-[11px] text-faint">
                  {entry.victories} victoire{entry.victories > 1 ? 's' : ''}
                </span>
                <span className="w-16 text-right font-mono text-sm font-bold tabular-nums">
                  {entry.score}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
