import { ArrowRight, Clock, HelpCircle, Users } from 'lucide-react'
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../components/Button'

// Objet 3D charge a la demande, la configuration reste utilisable sans lui
const CategoryObject = lazy(() => import('../components/three/CategoryObject'))
import { CATEGORY_META, DIFFICULTIES, categoryMeta, difficultyMeta } from '../categories'
import { usePlayer } from '../context/PlayerContext'
import { useToast } from '../context/ToastContext'
import { errorMessage, quizApi, roomsApi } from '../services/api'

const QUESTION_COUNTS = [5, 10, 15]
const TIMES = [10, 15, 20, 30]
const MAX_PLAYERS = [2, 4, 6, 8]
const REVEAL_SECONDS = 3.5

export default function CreateRoom() {
  const navigate = useNavigate()
  const toast = useToast()
  const { player, ready } = usePlayer()

  const [config, setConfig] = useState({
    name: '',
    category: 'all',
    difficulty: 'moyen',
    question_count: 10,
    time_per_question: 15,
    max_players: 4,
  })
  const [categories, setCategories] = useState([])
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    if (ready && !player) {
      toast.warning('Choisissez d\'abord un pseudo.')
      navigate('/')
    }
  }, [ready, player, navigate, toast])

  useEffect(() => {
    if (player && !config.name) {
      setConfig((current) => ({ ...current, name: `Salon de ${player.username}` }))
    }
  }, [player, config.name])

  // Nombre reel de questions disponibles, lu depuis Redis
  useEffect(() => {
    quizApi.categories().then(setCategories).catch(() => {})
  }, [])

  const update = (key, value) => setConfig((current) => ({ ...current, [key]: value }))

  const selectedCategory = categoryMeta(config.category)
  const selectedDifficulty = difficultyMeta(config.difficulty)

  // Duree estimee : questions + revelations + compte a rebours
  const estimatedMinutes = useMemo(() => {
    const seconds = config.question_count * (config.time_per_question + REVEAL_SECONDS) + 5
    return Math.max(1, Math.round(seconds / 60))
  }, [config.question_count, config.time_per_question])

  const handleCreate = async () => {
    if (config.name.trim().length < 2) return toast.warning('Donnez un nom à votre salon.')
    setCreating(true)
    try {
      const room = await roomsApi.create({ ...config, name: config.name.trim() })
      navigate(`/r/${room.code}/salon`)
    } catch (error) {
      toast.error(errorMessage(error, 'Création du salon impossible.'))
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="shell pb-20 pt-8">
      <header className="mb-8">
        <p className="eyebrow mb-2">Nouvelle partie</p>
        <h1 className="font-display text-[30px] font-bold tracking-tight sm:text-[36px]">
          Configurez votre <span className="text-gradient">salon</span>
        </h1>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_368px]">
        {/* ================= Colonne gauche ================= */}
        <div className="flex flex-col gap-5">
          {/* --- 01 Configuration --- */}
          <section className="panel panel-topline p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="section-number">01</span>
              <h2 className="font-display text-[17px] font-semibold">Configuration</h2>
            </div>

            <label className="label" htmlFor="room-name">
              Nom du salon
            </label>
            <input
              id="room-name"
              className="field"
              maxLength={32}
              value={config.name}
              onChange={(event) => update('name', event.target.value)}
              placeholder="Ex. La revanche des amis"
            />

            <p className="label mt-6">Catégorie</p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {Object.entries(CATEGORY_META).map(([id, meta]) => {
                const info = categories.find((item) => item.id === id)
                const Icon = meta.icon
                const active = config.category === id
                return (
                  <button
                    key={id}
                    onClick={() => update('category', id)}
                    data-active={active}
                    className="pick-card items-start"
                  >
                    <span
                      className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-lg border transition-colors"
                      style={{
                        borderColor: active ? `${meta.color}99` : '#25304A',
                        background: active ? `${meta.color}1F` : 'transparent',
                      }}
                    >
                      <Icon size={17} style={{ color: active ? meta.color : '#94A3B8' }} />
                    </span>
                    <span className="text-[13px] font-medium leading-tight text-ink">
                      {meta.label}
                    </span>
                    {info && (
                      <span className="font-mono text-[10px] text-faint">
                        {info.question_count} questions
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <p className="label mt-6">Difficulté</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {DIFFICULTIES.map((item) => {
                const active = config.difficulty === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => update('difficulty', item.id)}
                    data-active={active}
                    className="pick-card"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: item.color, opacity: active ? 1 : 0.4 }}
                      />
                      <span className="text-[14px] font-semibold text-ink">{item.label}</span>
                    </span>
                    <span className="text-[12px] text-muted">{item.hint}</span>
                  </button>
                )
              })}
            </div>
          </section>

          {/* --- 02 Parametres --- */}
          <section className="panel p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="section-number">02</span>
              <h2 className="font-display text-[17px] font-semibold">Paramètres de la partie</h2>
            </div>

            <div className="flex flex-col gap-5">
              <Segmented
                label="Nombre de questions"
                icon={HelpCircle}
                options={QUESTION_COUNTS}
                value={config.question_count}
                onChange={(value) => update('question_count', value)}
              />
              <Segmented
                label="Temps par question"
                icon={Clock}
                options={TIMES}
                value={config.time_per_question}
                suffix="s"
                onChange={(value) => update('time_per_question', value)}
              />
              <Segmented
                label="Joueurs maximum"
                icon={Users}
                options={MAX_PLAYERS}
                value={config.max_players}
                onChange={(value) => update('max_players', value)}
              />
            </div>
          </section>
        </div>

        {/* ================= Colonne droite : resume ================= */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="panel panel-topline overflow-hidden">
            {/* Objet 3D de la categorie selectionnee */}
            <div
              className="relative h-40 border-b border-line/70"
              style={{
                background: `radial-gradient(ellipse at 50% 120%, ${selectedCategory.color}22, transparent 70%)`,
              }}
            >
              <Suspense fallback={null}>
                <CategoryObject
                  object={selectedCategory.object}
                  color={selectedCategory.color}
                  className="absolute inset-0"
                />
              </Suspense>
              <span className="pointer-events-none absolute bottom-3 left-0 right-0 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
                {selectedCategory.label}
              </span>
            </div>

            <div className="p-5">
              <p className="eyebrow mb-3">Résumé du salon</p>
              <h3 className="truncate font-display text-[19px] font-semibold">
                {config.name || 'Salon sans nom'}
              </h3>

              <dl className="mt-5 flex flex-col gap-0.5">
                <Row label="Catégorie" value={selectedCategory.label} />
                <Row
                  label="Difficulté"
                  value={selectedDifficulty.label}
                  color={selectedDifficulty.color}
                />
                <Row label="Questions" value={config.question_count} />
                <Row label="Temps / question" value={`${config.time_per_question} s`} />
                <Row label="Joueurs max." value={config.max_players} />
                <Row label="Durée estimée" value={`~ ${estimatedMinutes} min`} />
              </dl>

              <div className="mt-5 rounded-xl border border-line/70 bg-surface/70 p-3.5">
                <p className="eyebrow mb-2">Barème</p>
                <ul className="flex flex-col gap-1.5 text-[12.5px]">
                  <li className="flex justify-between">
                    <span className="text-muted">Bonne réponse</span>
                    <span className="font-mono text-success">+100 à +200</span>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-muted">Mauvaise réponse</span>
                    <span className="font-mono text-danger">-25</span>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-muted">Sans réponse</span>
                    <span className="font-mono text-faint">0</span>
                  </li>
                </ul>
              </div>

              <Button
                magnetic
                className="mt-5 w-full"
                onClick={handleCreate}
                loading={creating}
                iconRight={ArrowRight}
              >
                Créer le salon
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Segmented({ label, icon: Icon, options, value, onChange, suffix = '' }) {
  return (
    <div>
      <p className="label flex items-center gap-2">
        <Icon size={14} className="text-faint" />
        {label}
      </p>
      <div className="segment">
        {options.map((option) => (
          <button
            key={option}
            data-active={value === option}
            onClick={() => onChange(option)}
            className="segment-item"
          >
            {option}
            {suffix}
          </button>
        ))}
      </div>
    </div>
  )
}

function Row({ label, value, color }) {
  return (
    <div className="flex items-center justify-between border-b border-line/40 py-2 last:border-0">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="font-mono text-[13px] font-medium" style={color ? { color } : undefined}>
        {value}
      </dd>
    </div>
  )
}
