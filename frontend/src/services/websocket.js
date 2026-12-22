/**
 * Connexion WebSocket d'un salon.
 *
 * Le serveur reste la seule autorite : ce fichier ne fait que transporter
 * les messages et se reconnecter proprement en cas de coupure.
 */
export class RoomSocket {
  constructor(code, token) {
    this.code = code
    this.token = token
    this.socket = null
    this.listeners = new Map()
    this.closedByUser = false
    this.retries = 0
    this.retryTimer = null
  }

  /** URL relative : fonctionne quel que soit l'hote (localhost, IP du reseau...). */
  url() {
    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws'
    return `${scheme}://${window.location.host}/ws/${this.code}?token=${encodeURIComponent(this.token)}`
  }

  connect() {
    this.closedByUser = false
    this.socket = new WebSocket(this.url())

    this.socket.onopen = () => {
      this.retries = 0
      this.emit('socket_open', {})
    }

    this.socket.onmessage = (raw) => {
      try {
        const { event, data } = JSON.parse(raw.data)
        this.emit(event, data)
      } catch {
        /* message ignore */
      }
    }

    this.socket.onclose = (event) => {
      this.emit('socket_close', { code: event.code })
      // 4401/4403/4404 : refus definitif du serveur, inutile de reessayer
      const refused = [4401, 4403, 4404].includes(event.code)
      if (!this.closedByUser && !refused) this.scheduleRetry()
    }

    this.socket.onerror = () => this.emit('socket_error', {})
    return this
  }

  scheduleRetry() {
    this.retries += 1
    if (this.retries > 6) return
    const delay = Math.min(500 * 2 ** (this.retries - 1), 8000)
    this.emit('socket_retry', { attempt: this.retries, delay })
    this.retryTimer = setTimeout(() => this.connect(), delay)
  }

  send(action, data = {}) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ action, data }))
    }
  }

  on(event, handler) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set())
    this.listeners.get(event).add(handler)
    return () => this.listeners.get(event)?.delete(handler)
  }

  emit(event, data) {
    this.listeners.get(event)?.forEach((handler) => handler(data))
    this.listeners.get('*')?.forEach((handler) => handler(event, data))
  }

  close() {
    this.closedByUser = true
    clearTimeout(this.retryTimer)
    this.listeners.clear()
    this.socket?.close()
  }
}
