import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, MeshStandardMaterial, Vector3 } from 'three'
import { createPetalGeometry, updatePetalGeometry, type PetalShape } from './petalGeometry'

const ROWS = 40
const RING = 10

/** Bezier stem whose top always meets the flower head, whatever angle it nods to. */
export class StemPath {
  readonly geometry = new BufferGeometry()
  private readonly p = [new Vector3(), new Vector3(), new Vector3(0, -3.1, -1.15), new Vector3(0.18, -7, -1.0)]

  constructor() {
    const n = (ROWS + 1) * (RING + 1)
    this.geometry.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3))
    this.geometry.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3))
    const index: number[] = []
    for (let a = 0; a < ROWS; a++)
      for (let b = 0; b < RING; b++) {
        const i = a * (RING + 1) + b
        index.push(i, i + 1, i + RING + 1, i + 1, i + RING + 2, i + RING + 1)
      }
    this.geometry.setIndex(index)
    this.update(0.12)
  }

  at(k: number, out: Vector3) {
    const [a, b, c, d] = this.p
    const m = 1 - k
    return out.set(0, 0, 0).addScaledVector(a, m * m * m).addScaledVector(b, 3 * m * m * k).addScaledVector(c, 3 * m * k * k).addScaledVector(d, k * k * k)
  }

  /** `tilt` is the flower head's rotation about X. */
  update(tilt: number) {
    this.p[1].set(0, -Math.cos(tilt), -Math.sin(tilt)).multiplyScalar(1.5)
    const pos = this.geometry.attributes.position as BufferAttribute
    const nor = this.geometry.attributes.normal as BufferAttribute
    const c = new Vector3(), next = new Vector3(), tan = new Vector3(), side = new Vector3(), up = new Vector3(), n = new Vector3()
    let i = 0
    for (let a = 0; a <= ROWS; a++) {
      const k = a / ROWS
      this.at(k, c)
      this.at(k + 0.01, next)
      tan.subVectors(next, c).normalize()
      // The stem lies close to the YZ plane, so X is a stable reference.
      up.crossVectors(tan, side.set(1, 0, 0)).normalize()
      side.crossVectors(up, tan)
      const r = 0.062 + 0.05 * Math.exp(-k * 26) + 0.02 * k
      for (let b = 0; b <= RING; b++, i++) {
        const w = (b / RING) * Math.PI * 2
        n.copy(side).multiplyScalar(Math.cos(w)).addScaledVector(up, Math.sin(w))
        nor.setXYZ(i, n.x, n.y, n.z)
        pos.setXYZ(i, c.x + n.x * r, c.y + n.y * r, c.z + n.z * r)
      }
    }
    pos.needsUpdate = nor.needsUpdate = true
  }
}

const LEAF: PetalShape = { length: 2.1, halfWidth: 0.23, budScale: 1, recurve: 0.7, ruffle: 0.02, phase: 1, lean: -0.5 }
const BUD: PetalShape = { length: 1.35, halfWidth: 0.36, budScale: 1, recurve: 0, ruffle: 0, phase: 0, lean: 0 }
// [position on stem, azimuth, scale]
const LEAVES = [[0.42, 0.5, 0.8], [0.5, 2.7, 0.95], [0.6, 5.5, 1.05], [0.7, 1.5, 1.1], [0.8, 3.6, 1.15], [0.66, 3.3, 0.9]]

export function Stem({ path }: { path: StemPath }) {
  const leaves = useRef<Group>(null)
  const { leaf, bud, green, leafMat, budMat } = useMemo(() => {
    const leaf = createPetalGeometry(LEAF)
    updatePetalGeometry(leaf, LEAF, 0.85)
    return {
      leaf,
      bud: createPetalGeometry(BUD),
      green: new MeshStandardMaterial({ color: '#41682f', roughness: 0.55 }),
      leafMat: new MeshStandardMaterial({ color: '#3b7040', roughness: 0.42, side: DoubleSide }),
      budMat: new MeshStandardMaterial({ color: new Color('#cf6f8b'), roughness: 0.5, side: DoubleSide, emissive: '#5c0f30', emissiveIntensity: 0.35 }),
    }
  }, [])
  const point = useMemo(() => new Vector3(), [])
  useFrame(() => leaves.current?.children.forEach((child, i) => child.position.copy(path.at(i < LEAVES.length ? LEAVES[i][0] : 0.36, point))))

  return (
    <>
      <mesh geometry={path.geometry} material={green} castShadow receiveShadow frustumCulled={false} />
      <group ref={leaves}>
        {LEAVES.map(([, azimuth, scale], i) => (
          <mesh key={i} geometry={leaf} material={leafMat} rotation-y={azimuth} scale={scale} castShadow receiveShadow />
        ))}
        {/* A younger bud waits lower on the stem. */}
        <group rotation={[0.35, 0, -0.95]}>
          <mesh material={green} position-y={0.42}>
            <cylinderGeometry args={[0.045, 0.035, 0.9, 8]} />
          </mesh>
          <group position-y={0.84}>
            {[0, 1, 2].map((k) => (
              <mesh key={k} geometry={bud} material={budMat} rotation-y={(k * Math.PI * 2) / 3} castShadow />
            ))}
          </group>
        </group>
      </group>
    </>
  )
}
