import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useState } from 'react'

const ToastContext = createContext(null)

const STYLES = {
  success: { icon: CheckCircle2, color: 'text-success', ring: 'border-success/40' },
  error: { icon: XCircle, color: 'text-danger', ring: 'border-danger/40' },
  warning: { icon: AlertTriangle, color: 'text-warning', ring: 'border-warning/40' },
  info: { icon: Info, color: 'text-cyan', ring: 'border-cyan/40' },
}

/** Notifications discretes affichees en haut a droite. */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback(
    (message, type = 'info', duration = 3800) => {
      const id = Date.now() + Math.random()
      setToasts((current) => [...current.slice(-3), { id, message, type }])
      setTimeout(() => dismiss(id), duration)
    },
    [dismiss],
  )

  const value = useMemo(
    () => ({
      notify,
      success: (m) => notify(m, 'success'),
      error: (m) => notify(m, 'error'),
      warning: (m) => notify(m, 'warning'),
      info: (m) => notify(m, 'info'),
    }),
    [notify],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[90] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const style = STYLES[toast.type] ?? STYLES.info
            const Icon = style.icon
            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, x: 40, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${style.ring} bg-elevated/95 px-4 py-3 shadow-card backdrop-blur`}
              >
                <Icon size={18} className={`mt-0.5 shrink-0 ${style.color}`} />
                <p className="flex-1 text-sm leading-snug text-ink">{toast.message}</p>
                <button
                  onClick={() => dismiss(toast.id)}
                  aria-label="Fermer la notification"
                  className="text-faint transition-colors hover:text-ink"
                >
                  <X size={15} />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast doit etre utilise dans ToastProvider')
  return context
}
