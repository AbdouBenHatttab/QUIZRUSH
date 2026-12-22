import { useEffect, useRef } from 'react'
import { useSettings } from '../context/SettingsContext'

const COLORS = ['#8B5CF6', '#3B82F6', '#22D3EE', '#10D9A0', '#FFD36B']

/** Confettis discrets, joues une seule fois a l'arrivee sur les resultats. */
export default function Confetti({ duration = 3200 }) {
  const canvasRef = useRef(null)
  const { motion } = useSettings()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !motion) return undefined

    const context = canvas.getContext('2d')
    canvas.width = canvas.offsetWidth
    canvas.height = canvas.offsetHeight

    const pieces = Array.from({ length: 110 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.6,
      w: 5 + Math.random() * 5,
      h: 8 + Math.random() * 7,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      vy: 1.4 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 1.1,
      spin: (Math.random() - 0.5) * 0.18,
      angle: Math.random() * Math.PI,
    }))

    const start = performance.now()
    let frame

    const draw = (now) => {
      const elapsed = now - start
      const fade = Math.max(0, 1 - Math.max(0, elapsed - duration * 0.6) / (duration * 0.4))
      context.clearRect(0, 0, canvas.width, canvas.height)

      pieces.forEach((piece) => {
        piece.y += piece.vy
        piece.x += piece.vx
        piece.angle += piece.spin

        context.save()
        context.translate(piece.x, piece.y)
        context.rotate(piece.angle)
        context.globalAlpha = fade
        context.fillStyle = piece.color
        context.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h)
        context.restore()
      })

      if (elapsed < duration) frame = requestAnimationFrame(draw)
      else context.clearRect(0, 0, canvas.width, canvas.height)
    }

    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [motion, duration])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
    />
  )
}
