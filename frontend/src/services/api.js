import axios from 'axios'

// Toutes les requetes passent par une URL relative : le proxy Vite
// les redirige vers le backend (en local comme dans Docker).
export const api = axios.create({ baseURL: '/api', timeout: 10000 })

// Le profil est stocke dans sessionStorage : chaque onglet du navigateur
// est donc un joueur independant, ce qui facilite la demonstration.
const STORAGE_KEY = 'quizrush.session'

export function loadSession() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveSession(session) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
}

export function clearSession() {
  sessionStorage.removeItem(STORAGE_KEY)
}

// Le jeton de session est envoye en en-tete, jamais dans l'URL
api.interceptors.request.use((config) => {
  const session = loadSession()
  if (session?.token) config.headers['X-Session-Token'] = session.token
  return config
})

/** Efface la session locale et renvoie a l'accueil avec un message. */
export function handleExpiredSession() {
  clearSession()
  if (!window.location.pathname.startsWith('/') || window.location.search.includes('expire=1')) return
  window.location.href = '/?expire=1'
}

// Une session expiree (401) ramene toujours le joueur a l'accueil
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) handleExpiredSession()
    return Promise.reject(error)
  },
)

/** Transforme une erreur axios en message francais lisible. */
export function errorMessage(error, fallback = 'Une erreur est survenue.') {
  const detail = error?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg
  if (error?.code === 'ERR_NETWORK') return 'Serveur injoignable. Vérifiez que le backend est démarré.'
  return fallback
}

/* ---------------------------------------------------------------- */
/* Appels regroupes par domaine                                      */
/* ---------------------------------------------------------------- */

export const usersApi = {
  create: (username, avatar) => api.post('/users', { username, avatar }).then((r) => r.data),
  me: () => api.get('/users/me').then((r) => r.data),
  update: (username, avatar) => api.patch('/users/me', { username, avatar }).then((r) => r.data),
  history: (id, limit = 20) =>
    api.get(`/users/${id}/history`, { params: { limit } }).then((r) => r.data),
}

export const roomsApi = {
  create: (config) => api.post('/rooms', config).then((r) => r.data),
  get: (code) => api.get(`/rooms/${code}`).then((r) => r.data),
  join: (code) => api.post(`/rooms/${code}/join`).then((r) => r.data),
  leave: (code) => api.post(`/rooms/${code}/leave`),
  start: (code) => api.post(`/rooms/${code}/start`),
  kick: (code, playerId) => api.post(`/rooms/${code}/kick`, { player_id: playerId }).then((r) => r.data),
  restart: (code) => api.post(`/rooms/${code}/restart`).then((r) => r.data),
  scores: (code) => api.get(`/rooms/${code}/scores`).then((r) => r.data),
}

export const quizApi = {
  categories: () => api.get('/categories').then((r) => r.data),
  results: (gameId) => api.get(`/games/${gameId}/results`).then((r) => r.data),
}
