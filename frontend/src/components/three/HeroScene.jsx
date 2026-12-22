import { ContactShadows, Environment, Float, Lightformer } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useSettings } from '../../context/SettingsContext'
import Canvas3D from './Canvas3D'
import {
  BOLT_GEOMETRY,
  CORE_GEOMETRY,
  CRYSTAL_GEOMETRY,
  CRYSTALS,
  QUESTION_GEOMETRY,
  QUESTION_MARKS,
  RING_GEOMETRY,
} from './shapes'

const PURPLE = '#8B5CF6'
const BLUE = '#3B82F6'
const CYAN = '#22D3EE'

/** Eclair metallique : flotte, tourne doucement et suit le curseur avec inertie. */
function Bolt({ pulse, onPulse }) {
  const mesh = useRef()
  const { pointer } = useThree()
  const [hovered, setHovered] = useState(false)

  useFrame((state, delta) => {
    if (!mesh.current) return
    const time = state.clock.elapsedTime

    // Inclinaison amortie vers la position du curseur.
    // L'eclair oscille au lieu de tourner sur lui-meme : il reste
    // toujours lisible et ne se presente jamais de profil.
    const targetX = -pointer.y * 0.3 + Math.sin(time * 0.6) * 0.06
    const targetY = pointer.x * 0.5 + Math.sin(time * 0.33) * 0.45
    mesh.current.rotation.x = THREE.MathUtils.damp(mesh.current.rotation.x, targetX, 3, delta)
    mesh.current.rotation.y = THREE.MathUtils.damp(mesh.current.rotation.y, targetY, 2.2, delta)

    // Flottement vertical lent
    mesh.current.position.y = Math.sin(time * 0.9) * 0.14

    // Sursaut d'energie au clic, puis retour a l'echelle normale
    const target = (hovered ? 1.05 : 1) + pulse.current
    const scale = THREE.MathUtils.damp(mesh.current.scale.x, target, 8, delta)
    mesh.current.scale.setScalar(scale)
    pulse.current = THREE.MathUtils.damp(pulse.current, 0, 4, delta)
  })

  return (
    <mesh
      ref={mesh}
      geometry={BOLT_GEOMETRY}
      scale={1}
      castShadow
      onClick={onPulse}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      <meshStandardMaterial
        color={hovered ? '#B79CFF' : '#A78BFA'}
        metalness={0.95}
        roughness={0.18}
        emissive={PURPLE}
        emissiveIntensity={hovered ? 0.5 : 0.28}
      />
    </mesh>
  )
}

/** Noyau d'energie lumineux au centre de la composition. */
function EnergyCore({ pulse }) {
  const mesh = useRef()
  const light = useRef()

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime
    const breathe = 1 + Math.sin(time * 1.8) * 0.06 + pulse.current * 0.8
    if (mesh.current) {
      mesh.current.scale.setScalar(breathe)
      mesh.current.rotation.y += delta * 0.25
    }
    if (light.current) light.current.intensity = 5 + Math.sin(time * 1.8) * 1.6 + pulse.current * 20
  })

  return (
    <group position={[0, 0, -1.4]}>
      <mesh ref={mesh} geometry={CORE_GEOMETRY}>
        <meshBasicMaterial color={PURPLE} transparent opacity={0.22} wireframe />
      </mesh>
      <mesh geometry={CORE_GEOMETRY} scale={0.55}>
        <meshBasicMaterial color="#C4B5FD" toneMapped={false} />
      </mesh>
      <pointLight ref={light} color={PURPLE} distance={9} intensity={5} />
    </group>
  )
}

/** Deux anneaux orbitaux inclines qui tournent en sens inverse. */
function OrbitRings() {
  const outer = useRef()
  const inner = useRef()

  useFrame((state, delta) => {
    if (outer.current) outer.current.rotation.z += delta * 0.16
    if (inner.current) inner.current.rotation.z -= delta * 0.24
  })

  return (
    <group position={[0, 0, -1.2]}>
      <mesh ref={outer} geometry={RING_GEOMETRY} scale={2.5} rotation={[1.15, 0.35, 0]}>
        <meshStandardMaterial color={CYAN} emissive={CYAN} emissiveIntensity={1.1} metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh ref={inner} geometry={RING_GEOMETRY} scale={1.85} rotation={[-0.95, -0.4, 0.3]}>
        <meshStandardMaterial color={BLUE} emissive={BLUE} emissiveIntensity={0.9} metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  )
}

/** Points d'interrogation en verre, flottant autour de l'eclair. */
function QuestionMarks() {
  return QUESTION_MARKS.map((item, index) => (
    <Float key={index} speed={item.speed} rotationIntensity={0.8} floatIntensity={0.9}>
      <mesh geometry={QUESTION_GEOMETRY} position={item.position} scale={item.scale}>
        <meshStandardMaterial
          color={CYAN}
          transparent
          opacity={0.6}
          metalness={0.4}
          roughness={0.1}
          emissive={CYAN}
          emissiveIntensity={0.45}
        />
      </mesh>
    </Float>
  ))
}

/** Petits cristaux metalliques qui donnent de la profondeur a la scene. */
function Crystals() {
  return CRYSTALS.map((item, index) => (
    <Float key={index} speed={item.speed} rotationIntensity={1.4} floatIntensity={1.1}>
      <mesh geometry={CRYSTAL_GEOMETRY} position={item.position} scale={item.scale} castShadow>
        <meshStandardMaterial
          color={index % 2 ? BLUE : PURPLE}
          metalness={1}
          roughness={0.22}
          emissive={index % 2 ? BLUE : PURPLE}
          emissiveIntensity={0.25}
        />
      </mesh>
    </Float>
  ))
}

/** Poussiere lumineuse : un seul objet Points pour toutes les particules. */
function Sparkles({ count }) {
  const points = useRef()
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 9
      positions[i * 3 + 1] = (Math.random() - 0.5) * 6
      positions[i * 3 + 2] = (Math.random() - 0.5) * 5 - 1
    }
    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return buffer
  }, [count])

  useFrame((state, delta) => {
    if (points.current) points.current.rotation.y += delta * 0.04
  })

  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial size={0.035} color="#C4B5FD" transparent opacity={0.65} sizeAttenuation />
    </points>
  )
}

function Composition() {
  const pulse = useRef(0)
  const { quality } = useSettings()
  const triggerPulse = () => {
    pulse.current = 0.22
  }

  return (
    <>
      <ambientLight intensity={0.35} />
      <spotLight position={[5, 6, 5]} angle={0.5} penumbra={1} intensity={120} color={PURPLE} castShadow />
      <spotLight position={[-6, -2, 3]} angle={0.6} penumbra={1} intensity={70} color={CYAN} />

      {/* Reflets generes localement : aucune image HDR a telecharger */}
      <Environment resolution={quality === 'low' ? 64 : 128}>
        <Lightformer form="rect" intensity={3} color={PURPLE} position={[3, 3, 2]} scale={[6, 6, 1]} />
        <Lightformer form="rect" intensity={2.2} color={BLUE} position={[-4, -1, 2]} scale={[5, 5, 1]} />
        <Lightformer form="circle" intensity={1.6} color={CYAN} position={[0, 4, -3]} scale={3} />
      </Environment>

      <group position={[0, 0.1, 0]}>
        <Bolt pulse={pulse} onPulse={triggerPulse} />
        <EnergyCore pulse={pulse} />
        <OrbitRings />
        <QuestionMarks />
        <Crystals />
        {quality !== 'low' && <Sparkles count={quality === 'high' ? 110 : 55} />}
      </group>

      {quality !== 'low' && (
        <ContactShadows
          position={[0, -2.1, 0]}
          opacity={0.45}
          scale={9}
          blur={2.6}
          far={4}
          color="#4C1D95"
        />
      )}
    </>
  )
}

/** Repli statique quand la 3D est desactivee ou indisponible. */
function StaticHero() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <svg viewBox="0 0 320 320" className="h-full max-h-[420px] w-full max-w-[420px]">
        <defs>
          <linearGradient id="hero-bolt" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
        </defs>
        <circle cx="160" cy="160" r="104" fill="none" stroke="#25304A" strokeWidth="1.5" />
        <ellipse cx="160" cy="160" rx="128" ry="52" fill="none" stroke="#22D3EE" strokeOpacity="0.35" strokeWidth="1.5" transform="rotate(-22 160 160)" />
        <ellipse cx="160" cy="160" rx="96" ry="40" fill="none" stroke="#3B82F6" strokeOpacity="0.4" strokeWidth="1.5" transform="rotate(28 160 160)" />
        <circle cx="160" cy="160" r="46" fill="#8B5CF6" fillOpacity="0.12" />
        <path d="M178 76 L112 174 H152 L140 244 L206 146 H166 Z" fill="url(#hero-bolt)" />
      </svg>
    </div>
  )
}

export default function HeroScene({ className = '' }) {
  return (
    <Canvas3D
      className={className}
      fallback={<StaticHero />}
      camera={{ position: [0, 0, 6.2], fov: 42 }}
      shadows
    >
      <Composition />
    </Canvas3D>
  )
}
