import { ContactShadows, Environment, Float, Html, Lightformer } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import Avatar from '../Avatar'
import Canvas3D from './Canvas3D'

// Or, argent, bronze : hauteur et materiaux differents
const STEPS = [
  { rank: 1, x: 0, height: 1.5, color: '#FFD36B', emissive: '#C9951F', label: '1' },
  { rank: 2, x: -1.55, height: 1.1, color: '#D8E0EC', emissive: '#8A97AC', label: '2' },
  { rank: 3, x: 1.55, height: 0.78, color: '#D9995B', emissive: '#9C6227', label: '3' },
]

/** Marche du podium : elle sort du sol avec un leger rebond. */
function Step({ step, player, delay, visible }) {
  const mesh = useRef()
  const grown = useRef(0)

  useFrame((state, delta) => {
    if (!mesh.current) return
    const target = visible ? 1 : 0
    grown.current = THREE.MathUtils.damp(grown.current, target, 3.2, delta)
    const height = Math.max(0.02, step.height * grown.current)
    mesh.current.scale.y = height / step.height
    mesh.current.position.y = height / 2
  })

  return (
    <group position={[step.x, 0, 0]}>
      <mesh ref={mesh} castShadow receiveShadow>
        <boxGeometry args={[1.35, step.height, 1.35]} />
        <meshStandardMaterial
          color={step.color}
          emissive={step.emissive}
          emissiveIntensity={0.22}
          metalness={0.95}
          roughness={0.22}
        />
      </mesh>

      {player && visible && (
        <Html
          position={[0, step.height + 0.95, 0.15]}
          center
          distanceFactor={5}
          style={{ pointerEvents: 'none' }}
        >
          <div className="flex w-32 flex-col items-center gap-1 text-center">
            <Avatar id={player.avatar} size="md" />
            <p className="max-w-[8rem] truncate font-display text-[13px] font-semibold text-ink">
              {player.username}
            </p>
            <p className="font-mono text-[12px] font-bold" style={{ color: step.color }}>
              {player.score} pts
            </p>
          </div>
        </Html>
      )}
    </group>
  )
}

/** Trophee : coupe, anses, pied et socle, assembles a partir de primitives. */
function Trophy() {
  const group = useRef()

  useFrame((state, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.5
  })

  return (
    <Float speed={1.5} rotationIntensity={0.15} floatIntensity={0.5}>
      {/* Legerement en retrait (z negatif) pour ne jamais recouvrir l'avatar */}
      <group ref={group} position={[0, 3.75, -0.9]} scale={0.52}>
        {/* Coupe ouverte : l'emissive evite que l'interieur apparaisse noir */}
        <mesh castShadow>
          <cylinderGeometry args={[0.46, 0.26, 0.72, 24, 1, true]} />
          <meshStandardMaterial
            color="#FFD36B"
            emissive="#8A6414"
            emissiveIntensity={0.55}
            metalness={1}
            roughness={0.16}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 0.36, 0]}>
          <torusGeometry args={[0.46, 0.045, 10, 32]} />
          <meshStandardMaterial color="#FFE9A8" metalness={1} roughness={0.12} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.52, 0.14, 0]} rotation={[0, 0, side * 1.2]}>
            <torusGeometry args={[0.2, 0.04, 8, 20, Math.PI * 1.2]} />
            <meshStandardMaterial color="#FFD36B" metalness={1} roughness={0.18} />
          </mesh>
        ))}
        <mesh position={[0, -0.52, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.34, 16]} />
          <meshStandardMaterial color="#E7B94A" metalness={1} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.74, 0]} castShadow>
          <cylinderGeometry args={[0.32, 0.36, 0.14, 24]} />
          <meshStandardMaterial color="#B98A2E" metalness={0.9} roughness={0.3} />
        </mesh>
      </group>
    </Float>
  )
}

/** Entree de camera cinematographique : recul progressif vers le cadrage final. */
function CameraIntro() {
  const { camera } = useThree()
  const progress = useRef(0)

  useEffect(() => {
    camera.position.set(0, 1.4, 4)
  }, [camera])

  useFrame((state, delta) => {
    progress.current = Math.min(1, progress.current + delta * 0.5)
    const eased = 1 - (1 - progress.current) ** 3
    camera.position.y = THREE.MathUtils.lerp(1.4, 2.8, eased)
    camera.position.z = THREE.MathUtils.lerp(4, 8.2, eased)
    camera.lookAt(0, 1.75, 0)
  })

  return null
}

function Scene({ ranking }) {
  // Revelation en cascade : 3e place, puis 2e, puis 1re
  const [revealed, setRevealed] = useState([])

  useEffect(() => {
    const order = [3, 2, 1]
    const timers = order.map((rank, index) =>
      setTimeout(() => setRevealed((current) => [...current, rank]), 500 + index * 650),
    )
    return () => timers.forEach(clearTimeout)
  }, [])

  const podium = STEPS.filter((step) => ranking.length >= step.rank)

  return (
    <>
      <CameraIntro />
      <ambientLight intensity={0.3} />
      <spotLight
        position={[0, 7, 3]}
        angle={0.55}
        penumbra={0.9}
        intensity={180}
        color="#FFFFFF"
        castShadow
      />
      <spotLight position={[-5, 3, 3]} angle={0.7} penumbra={1} intensity={70} color="#8B5CF6" />
      <spotLight position={[5, 3, 3]} angle={0.7} penumbra={1} intensity={70} color="#22D3EE" />

      <Environment resolution={128}>
        <Lightformer form="rect" intensity={2.4} color="#A78BFA" position={[4, 4, 3]} scale={[7, 7, 1]} />
        <Lightformer form="rect" intensity={1.8} color="#3B82F6" position={[-4, 2, 3]} scale={[6, 6, 1]} />
      </Environment>

      {/* Recentrage : avec deux joueurs, le podium ne doit pas pencher a gauche */}
      <group position={[-podium.reduce((sum, step) => sum + step.x, 0) / podium.length, 0, 0]}>
        {podium.map((step) => (
          <Step
            key={step.rank}
            step={step}
            player={ranking[step.rank - 1]}
            visible={revealed.includes(step.rank)}
          />
        ))}

        {revealed.includes(1) && <Trophy />}
      </group>

      {/* Sol reflechissant discret */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <circleGeometry args={[4.2, 48]} />
        <meshStandardMaterial color="#0C1324" metalness={0.5} roughness={0.55} />
      </mesh>
      <ContactShadows position={[0, 0.01, 0]} opacity={0.55} scale={9} blur={2.2} far={4} color="#000000" />
    </>
  )
}

/** Repli 2D : un podium dessine, utilise sans WebGL. */
function FlatPodium({ ranking }) {
  const heights = { 1: 'h-32', 2: 'h-24', 3: 'h-16' }
  const colors = { 1: '#FFD36B', 2: '#D8E0EC', 3: '#D9995B' }
  const order = [2, 1, 3].filter((rank) => ranking.length >= rank)

  return (
    <div className="flex h-full items-end justify-center gap-3 pb-6">
      {order.map((rank) => {
        const player = ranking[rank - 1]
        return (
          <div key={rank} className="flex w-28 flex-col items-center gap-2">
            <Avatar id={player.avatar} size="md" />
            <p className="max-w-full truncate text-[13px] font-medium">{player.username}</p>
            <div
              className={`${heights[rank]} w-full rounded-t-lg border-t-2`}
              style={{ background: `${colors[rank]}22`, borderColor: colors[rank] }}
            >
              <p className="pt-2 text-center font-mono text-sm font-bold" style={{ color: colors[rank] }}>
                {player.score}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function Podium3D({ ranking, className = '' }) {
  const top = ranking.slice(0, 3)
  if (top.length === 0) return null

  return (
    <Canvas3D
      className={className}
      camera={{ position: [0, 2.1, 6.4], fov: 42 }}
      shadows
      fallback={<FlatPodium ranking={top} />}
    >
      <Scene ranking={top} />
    </Canvas3D>
  )
}
