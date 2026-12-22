import { AnimatePresence, motion } from 'framer-motion'
import { useSettings } from '../context/SettingsContext'

// Nombre de copies empilees pour donner de l'epaisseur au chiffre
const DEPTH_LAYERS = 14

/**
 * Compte a rebours plein ecran avant le debut de la partie.
 * Les chiffres sont construits en CSS 3D : plusieurs copies decalees
 * sur l'axe Z forment un vrai volume, eclaire par un halo anime.
 */
export default function CountdownOverlay({ value, label }) {
  const { motion: motionEnabled } = useSettings()
  const text = value === 0 ? label || 'GO' : String(value)
  const isGo = value === 0

  return (
    <AnimatePresence>
      <motion.div
        key="countdown"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[80] flex items-center justify-center bg-night/92 backdrop-blur-md"
      >
        {/* Eclats de lumiere derriere le chiffre */}
        <motion.span
          key={`glow-${text}`}
          initial={{ scale: 0.4, opacity: 0.9 }}
          animate={{ scale: 2.4, opacity: 0 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          className={`absolute h-64 w-64 rounded-full blur-2xl ${
            isGo ? 'bg-success/40' : 'bg-purple/35'
          }`}
        />
        <motion.span
          key={`ring-${text}`}
          initial={{ scale: 0.5, opacity: 0.8 }}
          animate={{ scale: 1.9, opacity: 0 }}
          transition={{ duration: 0.85, ease: 'easeOut' }}
          className={`absolute h-72 w-72 rounded-full border-2 ${
            isGo ? 'border-success/60' : 'border-purple/50'
          }`}
        />

        {/* Particules projetees depuis le centre */}
        {motionEnabled &&
          Array.from({ length: 14 }).map((_, index) => {
            const angle = (index / 14) * Math.PI * 2
            return (
              <motion.span
                key={`${text}-p${index}`}
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{
                  x: Math.cos(angle) * 230,
                  y: Math.sin(angle) * 230,
                  opacity: 0,
                  scale: 0.2,
                }}
                transition={{ duration: 0.95, ease: 'easeOut' }}
                className={`absolute h-1.5 w-1.5 rounded-full ${
                  isGo ? 'bg-success' : 'bg-cyan'
                }`}
              />
            )
          })}

        <motion.div
          key={text}
          initial={{ scale: 0.35, opacity: 0, rotateX: -42 }}
          animate={{ scale: 1, opacity: 1, rotateX: 0 }}
          exit={{ scale: 1.5, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          style={{ perspective: 900, transformStyle: 'preserve-3d' }}
          className="relative"
        >
          <span
            className="relative block font-display font-bold leading-none"
            style={{
              transformStyle: 'preserve-3d',
              transform: 'rotateX(12deg) rotateY(-10deg)',
              fontSize: isGo ? 'clamp(5rem, 18vw, 13rem)' : 'clamp(7rem, 24vw, 17rem)',
            }}
          >
            {/* Couches de profondeur : la face avant est lumineuse */}
            {Array.from({ length: DEPTH_LAYERS }).map((_, layer) => (
              <span
                key={layer}
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  transform: `translateZ(${-(layer + 1) * 3}px)`,
                  color: isGo ? '#064E3B' : '#2A1A5E',
                  opacity: 1 - layer / (DEPTH_LAYERS * 1.3),
                }}
              >
                {text}
              </span>
            ))}
            <span
              className="relative block bg-clip-text text-transparent"
              style={{
                backgroundImage: isGo
                  ? 'linear-gradient(170deg,#6EE7B7,#10D9A0 55%,#059669)'
                  : 'linear-gradient(170deg,#DDD6FE,#8B5CF6 55%,#3B82F6)',
                filter: `drop-shadow(0 12px 40px ${isGo ? '#10D9A090' : '#8B5CF690'})`,
              }}
            >
              {text}
            </span>
          </span>
        </motion.div>

        <p className="absolute bottom-[18%] font-mono text-xs uppercase tracking-[0.3em] text-faint">
          {isGo ? 'Bonne chance' : 'La partie commence'}
        </p>
      </motion.div>
    </AnimatePresence>
  )
}
