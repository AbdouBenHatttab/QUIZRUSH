import { Float } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import Canvas3D from './Canvas3D'
import { QUESTION_GEOMETRY } from './shapes'

/**
 * Objet 3D de la categorie selectionnee.
 *
 * Un seul canvas partage pour toute la page : les cartes de categories
 * restent en 2D (CSS) et seule la categorie choisie est rendue en 3D.
 */

function Chip({ color }) {
  const pins = [-0.34, -0.12, 0.12, 0.34]
  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[1.1, 0.16, 1.1]} />
        <meshStandardMaterial color="#1B2540" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.1, 0]}>
        <boxGeometry args={[0.6, 0.06, 0.6]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} metalness={0.6} roughness={0.2} />
      </mesh>
      {pins.map((offset) => (
        <group key={offset}>
          <mesh position={[0.68, 0, offset]}>
            <boxGeometry args={[0.28, 0.05, 0.08]} />
            <meshStandardMaterial color="#8DA2C8" metalness={1} roughness={0.35} />
          </mesh>
          <mesh position={[-0.68, 0, offset]}>
            <boxGeometry args={[0.28, 0.05, 0.08]} />
            <meshStandardMaterial color="#8DA2C8" metalness={1} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Ball({ color }) {
  return (
    <group>
      <mesh castShadow>
        <icosahedronGeometry args={[0.72, 1]} />
        <meshStandardMaterial color="#F1F5F9" metalness={0.1} roughness={0.55} flatShading />
      </mesh>
      <mesh scale={1.01}>
        <icosahedronGeometry args={[0.72, 1]} />
        <meshBasicMaterial color={color} wireframe />
      </mesh>
    </group>
  )
}

function Globe({ color }) {
  return (
    <group rotation={[0.3, 0, 0.35]}>
      <mesh castShadow>
        <sphereGeometry args={[0.7, 28, 28]} />
        <meshStandardMaterial color="#13203C" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh scale={1.015}>
        <sphereGeometry args={[0.7, 16, 12]} />
        <meshBasicMaterial color={color} wireframe transparent opacity={0.7} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.92, 0.02, 8, 64]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} />
      </mesh>
    </group>
  )
}

function AtomObject({ color }) {
  const rings = useRef()
  useFrame((state, delta) => {
    if (rings.current) rings.current.rotation.y += delta * 0.9
  })
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.24, 20, 20]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.4} />
      </mesh>
      <group ref={rings}>
        {[0, 1, 2].map((index) => (
          <mesh key={index} rotation={[Math.PI / 2, (index * Math.PI) / 3, 0.4]}>
            <torusGeometry args={[0.78, 0.022, 8, 64]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} metalness={0.7} roughness={0.25} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Column({ color }) {
  return (
    <group>
      <mesh position={[0, -0.72, 0]} castShadow>
        <boxGeometry args={[1.05, 0.16, 1.05]} />
        <meshStandardMaterial color="#D9E2F0" metalness={0.2} roughness={0.6} />
      </mesh>
      <mesh castShadow>
        <cylinderGeometry args={[0.34, 0.38, 1.3, 16, 1, false]} />
        <meshStandardMaterial color="#E8EEF8" metalness={0.15} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.74, 0]} castShadow>
        <boxGeometry args={[0.98, 0.18, 0.98]} />
        <meshStandardMaterial color={color} metalness={0.5} roughness={0.35} emissive={color} emissiveIntensity={0.25} />
      </mesh>
    </group>
  )
}

function Clapper({ color }) {
  return (
    <group rotation={[0.25, 0.4, 0]}>
      <mesh position={[0, -0.25, 0]} castShadow>
        <boxGeometry args={[1.3, 0.75, 0.1]} />
        <meshStandardMaterial color="#121B33" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.3, 0.02]} rotation={[0, 0, -0.22]} castShadow>
        <boxGeometry args={[1.3, 0.3, 0.09]} />
        <meshStandardMaterial color={color} metalness={0.5} roughness={0.3} emissive={color} emissiveIntensity={0.3} />
      </mesh>
      {[-0.42, 0, 0.42].map((x) => (
        <mesh key={x} position={[x, 0.32, 0.09]} rotation={[0, 0, -0.22]}>
          <boxGeometry args={[0.16, 0.3, 0.02]} />
          <meshBasicMaterial color="#F8FAFC" />
        </mesh>
      ))}
    </group>
  )
}

function Knot({ color }) {
  return (
    <mesh castShadow>
      <torusKnotGeometry args={[0.52, 0.17, 110, 18]} />
      <meshStandardMaterial color={color} metalness={0.85} roughness={0.2} emissive={color} emissiveIntensity={0.3} />
    </mesh>
  )
}

function QuestionObject({ color }) {
  return (
    <mesh geometry={QUESTION_GEOMETRY} scale={1.35} castShadow>
      <meshStandardMaterial color={color} metalness={0.8} roughness={0.2} emissive={color} emissiveIntensity={0.35} />
    </mesh>
  )
}

const OBJECTS = {
  chip: Chip,
  ball: Ball,
  globe: Globe,
  atom: AtomObject,
  column: Column,
  clapper: Clapper,
  knot: Knot,
  question: QuestionObject,
}

function Spinner({ object, color }) {
  const group = useRef()
  const Shape = OBJECTS[object] ?? QuestionObject

  useFrame((state, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.55
  })

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 4, 3]} intensity={2.4} color="#FFFFFF" />
      <pointLight position={[-3, -1, 2]} intensity={14} color={color} />
      <Float speed={1.4} rotationIntensity={0.25} floatIntensity={0.7}>
        <group ref={group}>
          <Shape color={color} />
        </group>
      </Float>
    </>
  )
}

export default function CategoryObject({ object, color, className = '' }) {
  return (
    <Canvas3D
      className={className}
      camera={{ position: [0, 0.4, 3.1], fov: 42 }}
      fallback={null}
      key={object}
    >
      <Spinner object={object} color={color} />
    </Canvas3D>
  )
}
