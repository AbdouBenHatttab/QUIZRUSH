import * as THREE from 'three'

/**
 * Geometries personnalisees de QuizRush, construites une seule fois et
 * partagees par toutes les scenes (economie de memoire GPU).
 */

/** Trace l'eclair du logo puis l'extrude pour en faire un volume. */
function buildBolt() {
  const shape = new THREE.Shape()
  const points = [
    [0.42, 1.5],
    [-0.75, 0.1],
    [-0.05, 0.1],
    [-0.42, -1.5],
    [0.75, -0.05],
    [0.05, -0.05],
  ]
  shape.moveTo(points[0][0], points[0][1])
  points.slice(1).forEach(([x, y]) => shape.lineTo(x, y))
  shape.closePath()

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 6,
  }).center()
}

/** Point d'interrogation : un arc de tore + un petit cube pour le point. */
function buildQuestionMark() {
  const arc = new THREE.TorusGeometry(0.42, 0.13, 10, 24, Math.PI * 1.35)
  arc.rotateZ(-Math.PI * 0.17)
  arc.translate(0, 0.3, 0)

  const stem = new THREE.CylinderGeometry(0.12, 0.12, 0.34, 10)
  stem.translate(0.05, -0.1, 0)

  const dot = new THREE.SphereGeometry(0.14, 10, 10)
  dot.translate(0.05, -0.5, 0)

  return mergeGeometries([arc, stem, dot])
}

/** Fusion simple de geometries non indexees (evite une dependance en plus). */
function mergeGeometries(list) {
  const merged = new THREE.BufferGeometry()
  const positions = []
  const normals = []

  list.forEach((geometry) => {
    const plain = geometry.index ? geometry.toNonIndexed() : geometry
    positions.push(...plain.attributes.position.array)
    normals.push(...plain.attributes.normal.array)
    geometry.dispose()
    if (plain !== geometry) plain.dispose()
  })

  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return merged
}

export const BOLT_GEOMETRY = buildBolt()
export const QUESTION_GEOMETRY = buildQuestionMark()
export const CRYSTAL_GEOMETRY = new THREE.OctahedronGeometry(0.3, 0)
export const RING_GEOMETRY = new THREE.TorusGeometry(1, 0.022, 10, 120)
export const CORE_GEOMETRY = new THREE.IcosahedronGeometry(0.55, 2)

/** Positions fixes et equilibrees : rien n'est disperse au hasard. */
export const QUESTION_MARKS = [
  { position: [2.1, 1.05, -0.6], scale: 0.62, speed: 0.9 },
  { position: [-2.25, -0.55, -0.3], scale: 0.52, speed: 1.15 },
  { position: [1.55, -1.35, 0.5], scale: 0.42, speed: 1.4 },
]

export const CRYSTALS = [
  { position: [-1.75, 1.35, 0.3], scale: 0.85, speed: 1.3 },
  { position: [2.45, -0.35, -1], scale: 0.6, speed: 0.95 },
  { position: [-1.1, -1.55, -0.5], scale: 0.7, speed: 1.6 },
  { position: [0.35, 1.95, -1.1], scale: 0.5, speed: 1.1 },
]
