import { AnimatePresence, motion } from 'framer-motion'
import { Gauge, Settings, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../context/SettingsContext'

const QUALITIES = [
  { id: 'low', label: 'Basse' },
  { id: 'medium', label: 'Moyenne' },
  { id: 'high', label: 'Haute' },
]

/** Menu de reglages : son, animations et qualite graphique 3D. */
export default function SettingsMenu() {
  const settings = useSettings()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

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

  return (
    <div ref={ref} className="relative">
      <div className="flex items-center gap-1">
        <button
          onClick={() => settings.toggle('sound')}
          aria-label={settings.sound ? 'Couper le son' : 'Activer le son'}
          title={settings.sound ? 'Couper le son' : 'Activer le son'}
          className={`rounded-lg p-2 transition-colors ${
            settings.sound ? 'text-cyan hover:bg-cyan/10' : 'text-faint hover:bg-white/5'
          }`}
        >
          {settings.sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>

        <button
          onClick={() => setOpen((value) => !value)}
          aria-label="Réglages"
          aria-expanded={open}
          className={`rounded-lg p-2 transition-colors ${
            open ? 'bg-white/5 text-ink' : 'text-muted hover:bg-white/5 hover:text-ink'
          }`}
        >
          <Settings size={18} />
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="panel absolute right-0 top-12 z-50 w-64 overflow-hidden p-1"
          >
            <p className="eyebrow px-3 pb-2 pt-3">Réglages</p>

            <Row
              icon={settings.sound ? Volume2 : VolumeX}
              label="Effets sonores"
              value={settings.sound}
              onToggle={() => settings.toggle('sound')}
            />
            <Row
              icon={Sparkles}
              label="Animations"
              value={settings.motion}
              onToggle={() => settings.toggle('motion')}
            />

            <div className="mt-1 border-t border-line/70 px-3 py-3">
              <p className="mb-2 flex items-center gap-2 text-[13px] text-muted">
                <Gauge size={15} /> Qualité 3D
              </p>
              <div className="segment">
                {QUALITIES.map((quality) => (
                  <button
                    key={quality.id}
                    data-active={settings.quality === quality.id}
                    onClick={() => settings.set('quality', quality.id)}
                    className="segment-item !text-[12px]"
                  >
                    {quality.label}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Row({ icon: Icon, label, value, onToggle }) {
  return (
    <button
      onClick={onToggle}
      className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-white/5"
      role="switch"
      aria-checked={value}
    >
      <span className="flex items-center gap-2 text-[13px] text-ink">
        <Icon size={15} className="text-muted" />
        {label}
      </span>
      <span
        className={`relative h-5 w-9 rounded-full transition-colors ${
          value ? 'bg-purple' : 'bg-line'
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
            value ? 'left-[18px]' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  )
}
