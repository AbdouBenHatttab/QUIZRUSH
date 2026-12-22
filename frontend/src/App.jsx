import { AnimatePresence, motion } from 'framer-motion'
import { Outlet, Route, Routes, useLocation } from 'react-router-dom'
import Atmosphere from './components/Atmosphere'
import Navbar from './components/Navbar'
import { RoomProvider } from './context/RoomContext'
import CreateRoom from './pages/CreateRoom'
import Game from './pages/Game'
import GlobalLeaderboard from './pages/GlobalLeaderboard'
import History from './pages/History'
import Home from './pages/Home'
import Lobby from './pages/Lobby'
import Results from './pages/Results'

/** Transition commune entre les pages : courte, pour ne pas gener le joueur. */
function Page({ children }) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.main>
  )
}

/**
 * Le salon, la partie et les resultats partagent un meme parent :
 * la connexion WebSocket survit ainsi au passage d'une page a l'autre.
 */
function RoomLayout() {
  return (
    <RoomProvider>
      <Outlet />
    </RoomProvider>
  )
}

export default function App() {
  const location = useLocation()
  const inGame = location.pathname.includes('/partie')

  return (
    <>
      <Atmosphere />
      {!inGame && <Navbar />}

      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<Page><Home /></Page>} />
          <Route path="/creer" element={<Page><CreateRoom /></Page>} />
          <Route path="/classement" element={<Page><GlobalLeaderboard /></Page>} />
          <Route path="/historique" element={<Page><History /></Page>} />

          <Route path="/r/:code" element={<RoomLayout />}>
            <Route path="salon" element={<Page><Lobby /></Page>} />
            <Route path="partie" element={<Game />} />
            <Route path="resultats" element={<Page><Results /></Page>} />
          </Route>

          <Route path="*" element={<Page><Home /></Page>} />
        </Routes>
      </AnimatePresence>
    </>
  )
}
