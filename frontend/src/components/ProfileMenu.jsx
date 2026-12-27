import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, History, Trophy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Avatar, { AVATARS } from './Avatar'
import { usePlayer } from '../context/PlayerContext'
import { useToast } from '../context/ToastContext'
import { errorMessage } from '../services/api'

/** Menu du joueur : change le pseudo et l'avatar sans quitter la page. */
export default function ProfileMenu() {
  const { player, updatePlayer } = usePlayer()
  const toast = useToast()
  const navigate = useNavigate()

  const [open, setOpen] = useState(false)
  const [username, setUsername] = useState(player?.username ?? '')
  const [saving, setSaving] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (player) setUsername(player.username)
  }, [player])

  useEffect(() => {
    const onClick = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  if (!player) return null

  const save = async (nextAvatar) => {
    const name = username.trim()
    if (name.length < 2) {
      toast.warning('Le pseudo doit contenir au moins 2 caractères.')
      return
    }
    setSaving(true)
    try {
      await updatePlayer(name, nextAvatar ?? player.avatar)
      toast.success('Profil mis à jour.')
    } catch (error) {
      toast.error(errorMessage(error, 'Mise à jour impossible.'))
    } finally {
      setSaving(false)
    }
  }

  const go = (path) => {
    setOpen(false)
    navigate(path)
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Menu du joueur"
        className={`flex items-center gap-2.5 rounded-xl border py-1.5 pl-1.5 pr-2.5 transition-colors ${
          open ? 'border-purple/60 bg-elevated' : 'border-line bg-card/70 hover:border-purple/40'
        }`}
      >
        <Avatar id={player.avatar} size="xs" />
        <span className="hidden max-w-[110px] truncate text-[13px] font-medium sm:block">
          {player.username}
        </span>
        <ChevronDown
          size={14}
          className={`text-faint transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="panel absolute right-0 top-12 z-50 w-72 p-4"
          >
            {/* Statistiques reelles du joueur */}
            <div className="mb-4 flex items-center gap-3">
              <Avatar id={player.avatar} size="md" ring />
              <div className="min-w-0">
                <p className="truncate font-display text-[15px] font-semibold">
                  {player.username}
                </p>
                <p className="font-mono text-[11px] text-faint">
                  {player.total_score} pts · {player.games_played} partie
                  {player.games_played > 1 ? 's' : ''} · {player.victories} victoire
                  {player.victories > 1 ? 's' : ''}
                </p>
              </div>
            </div>

            <label className="label" htmlFor="profile-name">
              Pseudo
            </label>
            <div className="flex gap-2">
              <input
                id="profile-name"
                className="field !py-2 text-[14px]"
                maxLength={18}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && save()}
              />
              <button
                onClick={() => save()}
                disabled={saving || username.trim() === player.username}
                aria-label="Enregistrer le pseudo"
                className="shrink-0 rounded-xl border border-line bg-elevated px-3 text-purple-soft transition-colors hover:border-purple/60 disabled:opacity-40"
              >
                <Check size={15} />
              </button>
            </div>

            <p className="label mt-4">Avatar</p>
            <div className="flex flex-wrap gap-1.5">
              {AVATARS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => save(item.id)}
                  aria-label={`Avatar ${item.label}`}
                  aria-pressed={player.avatar === item.id}
                  className={`rounded-lg p-0.5 transition-all duration-200 ${
                    player.avatar === item.id
                      ? 'ring-2 ring-purple ring-offset-2 ring-offset-card'
                      : 'opacity-55 hover:opacity-100'
                  }`}
                >
                  <Avatar id={item.id} size="xs" />
                </button>
              ))}
            </div>

            <div className="mt-4 flex flex-col gap-0.5 border-t border-line/70 pt-3">
              <MenuLink icon={Trophy} label="Classement global" onClick={() => go('/classement')} />
              <MenuLink icon={History} label="Mon historique" onClick={() => go('/historique')} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function MenuLink({ icon: Icon, label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[13px] text-muted transition-colors hover:bg-white/5 hover:text-ink"
    >
      <Icon size={14} />
      {label}
    </button>
  )
}
