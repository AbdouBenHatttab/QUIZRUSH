import { useCallback } from 'react'
import { useSettings } from '../context/SettingsContext'

/**
 * Effets sonores generes avec la Web Audio API.
 * Aucun fichier audio a telecharger : tout fonctionne hors ligne.
 */
let audioContext = null

function context() {
  if (typeof window === 'undefined') return null
  if (!audioContext) {
    const Ctor = window.AudioContext || window.webkitAudioContext
    if (!Ctor) return null
    audioContext = new Ctor()
  }
  if (audioContext.state === 'suspended') audioContext.resume()
  return audioContext
}

/** Joue une note simple avec une enveloppe douce (pas de claquement). */
function note(frequency, { duration = 0.12, type = 'sine', gain = 0.09, delay = 0, slide } = {}) {
  const ctx = context()
  if (!ctx) return

  const start = ctx.currentTime + delay
  const oscillator = ctx.createOscillator()
  const envelope = ctx.createGain()

  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, start)
  if (slide) oscillator.frequency.exponentialRampToValueAtTime(slide, start + duration)

  envelope.gain.setValueAtTime(0.0001, start)
  envelope.gain.exponentialRampToValueAtTime(gain, start + 0.015)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)

  oscillator.connect(envelope).connect(ctx.destination)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.02)
}

const SOUNDS = {
  select: () => note(520, { type: 'triangle', duration: 0.09, gain: 0.06 }),
  hover: () => note(760, { type: 'sine', duration: 0.05, gain: 0.025 }),
  tick: () => note(880, { type: 'square', duration: 0.045, gain: 0.035 }),
  urgent: () => note(320, { type: 'square', duration: 0.09, gain: 0.07 }),
  countdown: () => note(440, { type: 'triangle', duration: 0.16, gain: 0.09 }),
  go: () => note(660, { type: 'sawtooth', duration: 0.3, gain: 0.1, slide: 1320 }),
  correct: () => {
    note(660, { duration: 0.14, gain: 0.08 })
    note(880, { duration: 0.16, gain: 0.08, delay: 0.09 })
    note(1320, { duration: 0.22, gain: 0.07, delay: 0.18 })
  },
  wrong: () => {
    note(220, { type: 'sawtooth', duration: 0.22, gain: 0.07, slide: 120 })
  },
  join: () => note(620, { type: 'sine', duration: 0.1, gain: 0.05, slide: 880 }),
  victory: () => {
    ;[523, 659, 784, 1046].forEach((frequency, index) =>
      note(frequency, { duration: 0.3, gain: 0.08, delay: index * 0.13, type: 'triangle' }),
    )
  },
}

export function useSound() {
  const { sound } = useSettings()

  return useCallback(
    (name) => {
      if (!sound) return
      SOUNDS[name]?.()
    },
    [sound],
  )
}
