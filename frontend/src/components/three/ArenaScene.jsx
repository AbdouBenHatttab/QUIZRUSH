import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { AVATARS } from '../Avatar'
import Canvas3D from './Canvas3D'

const SPACING = 1.25
const GOLD = '#FFD36B'

function paletteOf(avatarId) {
  return AVATARS.find((item) => item.id === avatarId) ?? AVATARS[0]
}

/** Petite couronne doree posee au-dessus du jeton de l'hote. */
function Crown() {
  const group = useRef()

  useFrame((state, delta) => {
    if (group.current) {
      group.current.rotation.y += delta * 1.1
      group.current.position.y = 0.58 + Math.sin(state.clock.elapsedTime * 2) * 0.035
    }
  })

  return (
    <group ref={group} position={[0, 0.58, 0]}>
      <mesh>
        <torusGeometry args={[0.17, 0.035, 8, 20]} />
        <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.7} metalness={1} roughness={0.2} />
      </mesh>
      {[0, 1, 2, 3].map((index) => {
        const angle = (index / 4) * Math.PI * 2
        return (
          <mesh
            key={index}
            position={[Math.cos(angle) * 0.17, 0.07, Math.sin(angle) * 0.17]}
          >
            <coneGeometry args={[0.045, 0.13, 6]} />
            <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.7} metalness={1} roughness={0.2} />
          </mesh>
        )
      })}
    </group>
  )
}

/** Jeton flottant d'un joueur connecte. */
function PlayerToken({ player, position, phase, isMe }) {
  const group = useRef()
  const palette = paletteOf(player.avatar)

  useFrame((state, delta) => {
    if (!group.current) return
    const time = state.clock.elapsedTime
    group.current.position.y = 0.32 + Math.sin(time * 1.3 + phase) * 0.09
    group.current.rotation.y += delta * 0.6
  })

  return (
    <group position={position}>
      <group ref={group}>
        <mesh castShadow>
          <octahedronGeometry args={[0.34, 0]} />
          <meshStandardMaterial
            color={palette.from}
            emissive={palette.to}
            emissiveIntensity={player.connected ? 0.45 : 0.08}
            metalness={0.9}
            roughness={0.18}
            transparent
            opacity={player.connected ? 1 : 0.35}
          />
        </mesh>
        <mesh scale={1.45}>
          <octahedronGeometry args={[0.34, 0]} />
          <meshBasicMaterial
            color={palette.to}
            wireframe
            transparent
            opacity={player.connected ? 0.3 : 0.1}
          />
        </mesh>
        {player.is_host && <Crown />}
      </group>

      {/* Socle lumineux sous le jeton */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[0.26, 0.42, 28]} />
        <meshBasicMaterial
          color={player.connected ? palette.to : '#25304A'}
          transparent
          opacity={player.connected ? 0.55 : 0.25}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Marque du joueur courant : un second anneau plus lumineux.
          Les pseudos ne sont pas ecrits en 3D, la liste en dessous
          les affiche deja et ils se chevaucheraient a huit joueurs. */}
      {isMe && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
          <ringGeometry args={[0.46, 0.54, 28]} />
          <meshBasicMaterial color="#A78BFA" transparent opacity={0.8} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  )
}

/** Emplacement libre : simple contour en fil de fer. */
function EmptyToken({ position, phase }) {
  const mesh = useRef()

  useFrame((state) => {
    if (mesh.current) {
      mesh.current.position.y = 0.32 + Math.sin(state.clock.elapsedTime * 0.9 + phase) * 0.05
      mesh.current.rotation.y = state.clock.elapsedTime * 0.25
    }
  })

  return (
    <group position={position}>
      <mesh ref={mesh}>
        <octahedronGeometry args={[0.28, 0]} />
        <meshBasicMaterial color="#25304A" wireframe transparent opacity={0.5} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[0.22, 0.34, 24]} />
        <meshBasicMaterial color="#25304A" transparent opacity={0.3} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

/** Anneau d'arene qui tourne lentement autour des jetons. */
function ArenaFloor({ width }) {
  const ring = useRef()

  useFrame((state, delta) => {
    if (ring.current) ring.current.rotation.z += delta * 0.08
  })

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[width, 48]} />
        <meshStandardMaterial color="#0B1020" metalness={0.6} roughness={0.5} />
      </mesh>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <ringGeometry args={[width * 0.78, width * 0.8, 64]} />
        <meshBasicMaterial color="#8B5CF6" transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[width * 0.52, width * 0.53, 64]} />
        <meshBasicMaterial color="#22D3EE" transparent opacity={0.22} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

/**
 * Recule la camera juste ce qu'il faut pour que toute l'arene tienne
 * dans le cadre, quel que soit le nombre de joueurs et la largeur de l'ecran.
 */
function FitCamera({ span }) {
  const { camera, size } = useThree()

  useEffect(() => {
    const aspect = size.width / size.height
    const halfFov = (camera.fov * Math.PI) / 360
    // Distance necessaire pour couvrir la largeur, puis la hauteur
    const byWidth = span / 2 / (Math.tan(halfFov) * aspect)
    const byHeight = 1.5 / Math.tan(halfFov)
    camera.position.set(0, 1.45, Math.max(3.4, byWidth, byHeight) + 0.9)
    camera.lookAt(0, 0.35, 0)
    camera.updateProjectionMatrix()
  }, [camera, size.width, size.height, span])

  return null
}

function Scene({ players, maxPlayers, currentPlayerId }) {
  const slots = useMemo(() => {
    const total = Math.min(maxPlayers, 8)
    const start = -((total - 1) * SPACING) / 2
    return Array.from({ length: total }, (_, index) => ({
      position: [start + index * SPACING, 0, 0],
      phase: index * 0.8,
      player: players[index] ?? null,
    }))
  }, [players, maxPlayers])

  const total = Math.min(maxPlayers, 8)
  const width = Math.max(2.6, (total * SPACING) / 2 + 0.9)
  const span = (total - 1) * SPACING + 1.6

  return (
    <>
      <FitCamera span={span} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[2, 5, 4]} intensity={2} castShadow />
      <pointLight position={[-3, 2, 2]} intensity={16} color="#8B5CF6" />
      <pointLight position={[3, 2, 2]} intensity={14} color="#22D3EE" />

      <Environment resolution={64}>
        <Lightformer form="rect" intensity={2} color="#A78BFA" position={[3, 3, 3]} scale={[6, 6, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#3B82F6" position={[-3, 2, 3]} scale={[5, 5, 1]} />
      </Environment>

      <ArenaFloor width={width} />

      {slots.map((slot, index) =>
        slot.player ? (
          <PlayerToken
            key={slot.player.id}
            player={slot.player}
            position={slot.position}
            phase={slot.phase}
            isMe={slot.player.id === currentPlayerId}
          />
        ) : (
          <EmptyToken key={`slot-${index}`} position={slot.position} phase={slot.phase} />
        ),
      )}

      <ContactShadows position={[0, 0.02, 0]} opacity={0.4} scale={width * 2} blur={2} far={3} color="#000000" />
    </>
  )
}

export default function ArenaScene({ players, maxPlayers, currentPlayerId, className = '' }) {
  return (
    <Canvas3D
      className={className}
      camera={{ position: [0, 1.45, 4.6], fov: 42 }}
      shadows
      fallback={null}
    >
      <Scene players={players} maxPlayers={maxPlayers} currentPlayerId={currentPlayerId} />
    </Canvas3D>
  )
}
