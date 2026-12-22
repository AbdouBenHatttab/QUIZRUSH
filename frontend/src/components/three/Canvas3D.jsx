import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useState } from 'react'
import { useSettings } from '../../context/SettingsContext'

/** Verifie une seule fois si le navigateur sait faire du WebGL. */
function detectWebGL() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    )
  } catch {
    return false
  }
}

// Plafond de resolution selon la qualite choisie dans les reglages
const DPR = { low: [1, 1], medium: [1, 1.5], high: [1, 2] }

/**
 * Enveloppe commune a toutes les scenes 3D.
 * Gere la qualite, la mise en pause dans un onglet masque
 * et le repli si la 3D n'est pas disponible.
 */
export default function Canvas3D({ children, fallback = null, className = '', ...props }) {
  const { quality, motion } = useSettings()
  const [supported] = useState(detectWebGL)
  const [visible, setVisible] = useState(!document.hidden)

  // On arrete le rendu quand l'onglet n'est pas affiche : economie de batterie
  useEffect(() => {
    const onChange = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])

  if (!supported || !motion) return fallback

  return (
    <div className={className}>
      <Canvas
        dpr={DPR[quality] ?? DPR.medium}
        frameloop={visible ? 'always' : 'never'}
        gl={{ antialias: quality !== 'low', powerPreference: 'high-performance', alpha: true }}
        {...props}
      >
        <Suspense fallback={null}>{children}</Suspense>
      </Canvas>
    </div>
  )
}
