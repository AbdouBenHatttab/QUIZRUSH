import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { clearSession, loadSession, saveSession, usersApi } from '../services/api'

const PlayerContext = createContext(null)

/** Profil du joueur courant, conserve dans l'onglet (sessionStorage). */
export function PlayerProvider({ children }) {
  const [player, setPlayer] = useState(null)
  const [ready, setReady] = useState(false)

  // Au chargement, on revalide le profil aupres du backend
  useEffect(() => {
    const session = loadSession()
    if (!session?.token) {
      setReady(true)
      return
    }
    usersApi
      .me()
      .then(setPlayer)
      .catch(() => clearSession())
      .finally(() => setReady(true))
  }, [])

  const createPlayer = useCallback(async (username, avatar) => {
    const data = await usersApi.create(username, avatar)
    saveSession({ token: data.session_token, id: data.user.id })
    setPlayer(data.user)
    return data.user
  }, [])

  const updatePlayer = useCallback(async (username, avatar) => {
    const updated = await usersApi.update(username, avatar)
    setPlayer(updated)
    return updated
  }, [])

  /** Cree le profil s'il n'existe pas, le met a jour sinon. */
  const ensurePlayer = useCallback(
    async (username, avatar) => {
      if (player) {
        if (player.username === username && player.avatar === avatar) return player
        return updatePlayer(username, avatar)
      }
      return createPlayer(username, avatar)
    },
    [player, createPlayer, updatePlayer],
  )

  const refresh = useCallback(async () => {
    const fresh = await usersApi.me()
    setPlayer(fresh)
    return fresh
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setPlayer(null)
  }, [])

  const value = useMemo(
    () => ({ player, ready, createPlayer, updatePlayer, ensurePlayer, refresh, logout }),
    [player, ready, createPlayer, updatePlayer, ensurePlayer, refresh, logout],
  )

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
}

export function usePlayer() {
  const context = useContext(PlayerContext)
  if (!context) throw new Error('usePlayer doit etre utilise dans PlayerProvider')
  return context
}
