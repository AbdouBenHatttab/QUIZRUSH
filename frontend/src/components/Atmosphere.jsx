import { useEffect, useRef } from 'react'
import { useSettings } from '../context/SettingsContext'

/**
 * Fond atmospherique permanent : nappes de lumiere, grille en perspective
 * et fines particules. Volontairement discret pour garder le texte lisible.
 */
export default function Atmosphere() {
  const canvasRef = useRef(null)
  const parallaxRef = useRef(null)
  const { motion, quality } = useSettings()

  // Leger deplacement des nappes de lumiere selon la souris
  useEffect(() => {
    if (!motion) return undefined
    const onMove = (event) => {
      const x = (event.clientX / window.innerWidth - 0.5) * 26
      const y = (event.clientY / window.innerHeight - 0.5) * 18
      if (parallaxRef.current) {
        parallaxRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`
      }
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [motion])

  // Particules dessinees en canvas 2D : tres peu couteux
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !motion || quality === 'low') return undefined

    const context = canvas.getContext('2d')
    const count = quality === 'high' ? 70 : 38
    let frame
    let particles = []

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.5 + 0.4,
        vy: -(Math.random() * 0.22 + 0.05),
        vx: (Math.random() - 0.5) * 0.12,
        alpha: Math.random() * 0.4 + 0.12,
      }))
    }

    const draw = () => {
      context.clearRect(0, 0, canvas.width, canvas.height)
      particles.forEach((particle) => {
        particle.y += particle.vy
        particle.x += particle.vx
        if (particle.y < -10) {
          particle.y = canvas.height + 10
          particle.x = Math.random() * canvas.width
        }
        context.beginPath()
        context.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2)
        context.fillStyle = `rgba(167, 139, 250, ${particle.alpha})`
        context.fill()
      })
      frame = requestAnimationFrame(draw)
    }

    resize()
    draw()
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [motion, quality])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-night" />

      {/* Grille en perspective, estompee sur les bords */}
      <div className="grid-backdrop absolute inset-x-0 top-0 h-[70vh] opacity-50" />

      {/* Nappes de lumiere violette et bleue */}
      <div ref={parallaxRef} className="absolute inset-0 transition-transform duration-500 ease-out">
        <div className="absolute -left-40 -top-48 h-[520px] w-[520px] rounded-full bg-purple/15 blur-[130px]" />
        <div className="absolute -right-32 top-24 h-[460px] w-[460px] rounded-full bg-electric/12 blur-[130px]" />
        <div className="absolute bottom-[-18rem] left-1/3 h-[520px] w-[520px] rounded-full bg-cyan/8 blur-[150px]" />
      </div>

      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full opacity-70" />

      {/* Vignette : concentre l'attention au centre */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(7,10,20,0.85)_100%)]" />
    </div>
  )
}
