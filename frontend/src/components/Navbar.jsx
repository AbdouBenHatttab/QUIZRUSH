import { motion } from 'framer-motion'
import { History, Menu, Plus, Trophy, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { usePlayer } from '../context/PlayerContext'
import Avatar from './Avatar'
import Logo from './Logo'
import SettingsMenu from './SettingsMenu'

const LINKS = [
  { to: '/', label: 'Accueil', end: true },
  { to: '/creer', label: 'Créer une partie', icon: Plus },
  { to: '/classement', label: 'Classement', icon: Trophy },
  { to: '/historique', label: 'Historique', icon: History },
]

export default function Navbar() {
  const { player } = usePlayer()
  const location = useLocation()
  const [open, setOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-night/80 backdrop-blur-xl">
      <div className="shell flex h-16 items-center justify-between gap-4">
        <Link to="/" className="rounded-lg transition-opacity hover:opacity-85">
          <Logo />
        </Link>

        {/* Navigation bureau : l'indicateur actif se deplace en douceur */}
        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => {
            const active =
              link.end ? location.pathname === link.to : location.pathname.startsWith(link.to)
            return (
              <NavLink
                key={link.to}
                to={link.to}
                className={`relative rounded-lg px-3.5 py-2 text-[13.5px] font-medium transition-colors ${
                  active ? 'text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-lg border border-purple/35 bg-purple/10"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative">{link.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="flex items-center gap-2">
          <SettingsMenu />

          {player && (
            <div className="hidden items-center gap-2.5 rounded-xl border border-line bg-card/70 py-1.5 pl-1.5 pr-3.5 sm:flex">
              <Avatar id={player.avatar} size="xs" />
              <span className="max-w-[120px] truncate text-[13px] font-medium">
                {player.username}
              </span>
            </div>
          )}

          <button
            onClick={() => setOpen((value) => !value)}
            aria-label="Menu"
            className="rounded-lg p-2 text-muted transition-colors hover:bg-white/5 hover:text-ink md:hidden"
          >
            {open ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {/* Navigation mobile */}
      {open && (
        <motion.nav
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          className="overflow-hidden border-t border-line/60 bg-surface md:hidden"
        >
          <div className="shell flex flex-col py-2">
            {player && (
              <div className="mb-1 flex items-center gap-3 rounded-lg px-3 py-3">
                <Avatar id={player.avatar} size="sm" />
                <div>
                  <p className="text-sm font-medium">{player.username}</p>
                  <p className="font-mono text-[11px] text-faint">
                    {player.total_score} pts · {player.games_played} parties
                  </p>
                </div>
              </div>
            )}
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition-colors ${
                    isActive ? 'bg-purple/10 text-ink' : 'text-muted hover:bg-white/5'
                  }`
                }
              >
                {link.icon && <link.icon size={16} />}
                {link.label}
              </NavLink>
            ))}
          </div>
        </motion.nav>
      )}
    </header>
  )
}
