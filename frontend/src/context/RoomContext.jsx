import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { errorMessage, handleExpiredSession, loadSession, roomsApi } from '../services/api'
import { RoomSocket } from '../services/websocket'
import { useSound } from '../hooks/useSound'
import { useToast } from './ToastContext'

const RoomContext = createContext(null)

const EMPTY_QUESTION = {
  question: null,
  deadline: null,
  serverTime: null,
  duration: null,
  answeredIds: [],
  myAnswer: null,
  reveal: null,
}

/**
 * Etat temps reel d'un salon.
 *
 * Ce contexte est monte une seule fois pour le salon, le jeu et les
 * resultats : la connexion WebSocket survit donc aux changements de page.
 */
export function RoomProvider({ children }) {
  const { code } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const play = useSound()

  const socketRef = useRef(null)
  const autoJoined = useRef(false)
  const [connection, setConnection] = useState('connecting')
  const [room, setRoom] = useState(null)
  const [leaderboard, setLeaderboard] = useState([])
  const [countdown, setCountdown] = useState(null)
  const [results, setResults] = useState(null)
  const [current, setCurrent] = useState(EMPTY_QUESTION)

  const playerId = loadSession()?.id ?? null

  const goTo = useCallback(
    (page) => navigate(`/r/${code}/${page}`, { replace: true }),
    [navigate, code],
  )

  useEffect(() => {
    const session = loadSession()
    if (!session?.token) {
      navigate('/', { replace: true })
      return undefined
    }

    const socket = new RoomSocket(code, session.token)
    socketRef.current = socket

    socket.on('socket_open', () => setConnection('online'))
    socket.on('socket_retry', () => setConnection('reconnecting'))

    socket.on('socket_close', async ({ code: closeCode }) => {
      if (closeCode === 4404) {
        // Salon inconnu ou expire apres une heure
        toast.error("Ce salon n'existe plus ou a expiré.")
        navigate('/', { replace: true })
      } else if (closeCode === 4403) {
        // Le joueur n'est pas encore dans le salon (lien partage, retour
        // apres un depart). On tente de l'inscrire une seule fois.
        if (autoJoined.current) {
          navigate(`/?code=${code}`, { replace: true })
          return
        }
        autoJoined.current = true
        try {
          await roomsApi.join(code)
          socket.connect()
        } catch (error) {
          toast.error(errorMessage(error, 'Impossible de rejoindre ce salon.'))
          navigate(`/?code=${code}`, { replace: true })
        }
      } else if (closeCode === 4401) {
        // Session expiree : l'accueil affiche le message et le formulaire
        handleExpiredSession()
      } else {
        setConnection('offline')
      }
    })

    // Etat complet envoye a la connexion : permet de reprendre une partie
    socket.on('connected', ({ state }) => {
      setConnection('online')
      if (state.room) setRoom(state.room)
      if (state.leaderboard) setLeaderboard(state.leaderboard)

      if (state.question) {
        setCurrent({
          question: state.question,
          deadline: state.deadline,
          serverTime: state.server_time,
          duration: state.duration,
          answeredIds: state.answered_ids ?? [],
          // Le serveur nous renvoie notre propre choix : la carte reste
          // selectionnee apres un rechargement, et reste modifiable.
          myAnswer: state.my_answer ?? null,
          reveal: null,
        })
        goTo('partie')
      } else if (state.results) {
        setResults(state.results)
        goTo('resultats')
      }
    })

    socket.on('room_updated', ({ room: updated }) => setRoom(updated))

    socket.on('player_joined', ({ room: updated, player_id: joined }) => {
      setRoom(updated)
      if (joined !== session.id) {
        const name = updated.players.find((p) => p.id === joined)?.username
        if (name) toast.info(`${name} a rejoint le salon.`)
        play('join')
      }
    })

    socket.on('player_left', ({ room: updated }) => setRoom(updated))
    socket.on('player_disconnected', ({ room: updated }) => setRoom(updated))
    socket.on('player_reconnected', ({ room: updated }) => setRoom(updated))

    socket.on('kicked', () => {
      toast.warning("L'hôte vous a retiré du salon.")
      navigate('/', { replace: true })
    })

    socket.on('game_starting', () => {
      setResults(null)
      setCurrent(EMPTY_QUESTION)
      setCountdown({ value: 3 })
      goTo('partie')
    })

    socket.on('countdown', ({ value, label }) => {
      setCountdown({ value, label })
      play(value === 0 ? 'go' : 'countdown')
    })

    socket.on('question_started', (data) => {
      setCountdown(null)
      setCurrent({
        question: data.question,
        deadline: data.deadline,
        serverTime: data.server_time,
        duration: data.duration,
        answeredIds: [],
        myAnswer: null,
        reveal: null,
      })
    })

    socket.on('answer_submitted', ({ answer }) => {
      setCurrent((state) => ({ ...state, myAnswer: answer }))
      play('select')
    })

    socket.on('answer_rejected', ({ reason }) => toast.warning(reason))

    // On accumule les joueurs ayant repondu pour les signaler dans le classement
    socket.on('player_answered', ({ player_id: answeredBy }) => {
      setCurrent((state) =>
        state.answeredIds.includes(answeredBy)
          ? state
          : { ...state, answeredIds: [...state.answeredIds, answeredBy] },
      )
    })

    socket.on('question_ended', (data) => {
      setLeaderboard(data.leaderboard)
      setCurrent((state) => ({ ...state, reveal: data }))
      const outcome = data.outcomes?.[session.id]
      if (outcome) play(outcome.correct ? 'correct' : 'wrong')
    })

    socket.on('game_finished', ({ results: finalResults }) => {
      setResults(finalResults)
      setCurrent(EMPTY_QUESTION)
      goTo('resultats')
      play('victory')
    })

    socket.on('game_restarted', ({ room: updated }) => {
      setRoom(updated)
      setResults(null)
      setLeaderboard([])
      setCurrent(EMPTY_QUESTION)
      goTo('salon')
    })

    socket.on('error', ({ message }) => toast.error(message))

    socket.connect()
    return () => {
      socket.close()
      socketRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  // Secours : si le WebSocket tarde, on lit quand meme l'etat du salon
  useEffect(() => {
    if (room) return
    roomsApi.get(code).then(setRoom).catch(() => {})
  }, [code, room])

  const submitAnswer = useCallback((questionIndex, answer) => {
    socketRef.current?.send('submit_answer', { question_index: questionIndex, answer })
  }, [])

  /** Quitte le salon proprement, meme en pleine partie. */
  const leaveRoom = useCallback(async () => {
    try {
      await roomsApi.leave(code)
    } catch {
      /* le salon a peut-etre deja disparu : on sort quand meme */
    }
    navigate('/')
  }, [code, navigate])

  const me = useMemo(
    () => room?.players.find((player) => player.id === playerId) ?? null,
    [room, playerId],
  )

  const value = useMemo(
    () => ({
      code,
      room,
      me,
      playerId,
      isHost: Boolean(me?.is_host),
      connection,
      leaderboard,
      countdown,
      results,
      current,
      submitAnswer,
      leaveRoom,
    }),
    [
      code,
      room,
      me,
      playerId,
      connection,
      leaderboard,
      countdown,
      results,
      current,
      submitAnswer,
      leaveRoom,
    ],
  )

  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>
}

export function useRoom() {
  const context = useContext(RoomContext)
  if (!context) throw new Error('useRoom doit etre utilise dans RoomProvider')
  return context
}
