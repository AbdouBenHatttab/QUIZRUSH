import { createContext, useContext, useEffect, useMemo, useState } from 'react'

const SettingsContext = createContext(null)
const STORAGE_KEY = 'quizrush.settings'

const DEFAULTS = { sound: true, motion: true, quality: 'high' }

/** Reglages de confort : son, animations et qualite graphique 3D. */
export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }
    } catch {
      return DEFAULTS
    }
  })

  // Sur petit ecran ou si l'utilisateur demande moins d'animations,
  // on baisse automatiquement la qualite au premier chargement.
  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY)) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const small = window.innerWidth < 768
    if (reduced || small) {
      setSettings((current) => ({
        ...current,
        quality: small ? 'medium' : current.quality,
        motion: !reduced,
      }))
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    document.documentElement.dataset.motion = settings.motion ? 'on' : 'off'
  }, [settings])

  const value = useMemo(
    () => ({
      ...settings,
      set: (key, val) => setSettings((current) => ({ ...current, [key]: val })),
      toggle: (key) => setSettings((current) => ({ ...current, [key]: !current[key] })),
    }),
    [settings],
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('useSettings doit etre utilise dans SettingsProvider')
  return context
}
