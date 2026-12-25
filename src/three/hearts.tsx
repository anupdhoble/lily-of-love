import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import {
  CapsuleGeometry, CatmullRomCurve3, Color, ConeGeometry, DataTexture, DoubleSide, type Group, InstancedMesh, LatheGeometry, LinearFilter,
  MeshStandardMaterial, Object3D, RepeatWrapping, SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import { flowerOpen, petalOpen, type BloomClock } from './bloom'
import { BASE_SHAPE, createPetalGeometry, hash, updatePetalGeometry, type PetalShape } from './petalGeometry'
import { DISC_RADIUS } from './species'

interface HeartProps {
  clock: RefObject<BloomClock>
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const GOLDEN = Math.PI * (3 - Math.sqrt(5))

/** Fine grain so the anthers look dusted with pollen. */
function pollen() {
  const size = 64
  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) data.fill(Math.floor(hash(i * 1.7) * 255), i * 4, i * 4 + 4)
  const texture = new DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

/** Six stamens with rust-coloured anthers around a three-lobed pistil. */
export function LilyHeart({ clock }: HeartProps) {
  const group = useRef<Group>(null)
  useFrame(() => {
    const open = flowerOpen(clock.current.time)
    group.current!.children.forEach((stamen, i) => {
      stamen.children[0].rotation.z = -lerp(0.015, i === 6 ? 0.06 : 0.2 + hash(i + 5) * 0.09, open)
    })
    group.current!.scale.setScalar(lerp(0.72, 1, open))
  })
  const parts = useMemo(() => {
    const curve = (h: number, bend: number) =>
      new CatmullRomCurve3([0, 0.35, 0.7, 1].map((k) => new Vector3(0.05 + bend * k * k * k, h * k, 0)))
    const antherProfile = Array.from({ length: 13 }, (_, i) => {
      const k = i / 12
      return new Vector2(Math.pow(Math.sin(Math.PI * k), 0.6) * 0.048 + 0.0005, (k - 0.5) * 0.42)
    })
    return {
      filament: new TubeGeometry(curve(1.72, 0.2), 20, 0.02, 7),
      style: new TubeGeometry(curve(1.98, 0.1), 20, 0.03, 8),
      anther: new LatheGeometry(antherProfile, 10),
      lobe: new SphereGeometry(0.06, 18, 12),
      filamentMat: new MeshStandardMaterial({ color: new Color('#e9d9a0'), roughness: 0.5, emissive: '#6d7a2a', emissiveIntensity: 0.12 }),
      antherMat: new MeshStandardMaterial({ color: '#9c4216', roughness: 1, emissive: '#5a1c04', emissiveIntensity: 0.25, bumpMap: pollen(), bumpScale: 2.2 }),
      stigmaMat: new MeshStandardMaterial({ color: '#8c3f63', roughness: 0.22 }),
    }
  }, [])
  return (
    <group ref={group}>
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} rotation-y={(i * Math.PI) / 3 + 0.3 + (hash(i + 80) - 0.5) * 0.2} scale={0.94 + hash(i + 70) * 0.12}>
          <group>
            <mesh geometry={parts.filament} material={parts.filamentMat} castShadow />
            <mesh geometry={parts.anther} material={parts.antherMat} position={[0.26, 1.73, 0]} rotation={[1.35 + hash(i + 90) * 0.35, hash(i + 30) * 0.8 - 0.4, 0.35]} castShadow />
          </group>
        </group>
      ))}
      <group>
        <group>
          <mesh geometry={parts.style} material={parts.filamentMat} castShadow />
          {[0, 1, 2].map((k) => (
            <mesh key={k} geometry={parts.lobe} material={parts.stigmaMat} rotation-y={-k * 2.094} scale={[1.3, 0.62, 0.78]} castShadow
              position={[0.15 + Math.cos(k * 2.094) * 0.045, 1.985, Math.sin(k * 2.094) * 0.045]} />
          ))}
        </group>
      </group>
    </group>
  )
}

/** Seed pod with its flat, pitted top, inside a ring of golden stamens. */
export function LotusHeart({ clock }: HeartProps) {
  const group = useRef<Group>(null)
  const stamens = useRef<InstancedMesh>(null)
  const parts = useMemo(() => {
    const profile = [[0.001, 0], [0.16, 0.02], [0.2, 0.18], [0.29, 0.38], [0.35, 0.49], [0.35, 0.53], [0.31, 0.55], [0.001, 0.545]]
    return {
      pod: new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 40),
      podMat: new MeshStandardMaterial({ color: '#a3a83a', roughness: 0.62, emissive: '#3f4a08', emissiveIntensity: 0.25 }),
      seed: new SphereGeometry(0.036, 12, 8),
      seedMat: new MeshStandardMaterial({ color: '#56661f', roughness: 0.45 }),
      stamen: new CapsuleGeometry(0.013, 0.42, 3, 6).translate(0, 0.23, 0),
      stamenMat: new MeshStandardMaterial({ color: '#f5b52e', roughness: 0.6, emissive: '#a35a06', emissiveIntensity: 0.4 }),
    }
  }, [])
  const seeds = useMemo(
    () => Array.from({ length: 17 }, (_, i) => [Math.sqrt((i + 0.4) / 17) * 0.27 * Math.cos(i * GOLDEN), 0.55, Math.sqrt((i + 0.4) / 17) * 0.27 * Math.sin(i * GOLDEN)] as const),
    [],
  )
  const drawn = useRef(-1)
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(() => {
    const open = flowerOpen(clock.current.time)
    if (drawn.current === open) return
    drawn.current = open
    group.current!.scale.setScalar(lerp(0.55, 1, open))
    for (let i = 0; i < STAMENS; i++) {
      const angle = i * GOLDEN
      const spread = lerp(0.06, 0.42 + hash(i + 11) * 0.72, open)
      dummy.position.set(Math.cos(angle) * 0.2, 0.02, Math.sin(angle) * 0.2)
      dummy.rotation.set(0, -angle, -spread, 'YXZ')
      dummy.scale.set(1, 1.05 + hash(i + 33) * 0.5, 1)
      dummy.updateMatrix()
      stamens.current!.setMatrixAt(i, dummy.matrix)
    }
    stamens.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <group ref={group}>
      <mesh geometry={parts.pod} material={parts.podMat} castShadow receiveShadow />
      {seeds.map((p, i) => <mesh key={i} geometry={parts.seed} material={parts.seedMat} position={p} scale={[1, 0.5, 1]} />)}
      <instancedMesh ref={stamens} args={[parts.stamen, parts.stamenMat, STAMENS]} castShadow frustumCulled={false} />
    </group>
  )
}
const STAMENS = 130

const FLORETS = 620
const BRACTS = 20
const BRACT: PetalShape = {
  ...BASE_SHAPE, length: 1.25, halfWidth: 0.34, budAmp: 0.62, budPow: 0.52, budScale: 1.0, rootClosed: 0.53, rootOpen: 0.86,
  openBase: 1.62, openGain: 0.3, recurve: 0.5, groove: 0.6,
}

/** The disc: florets in a golden-angle spiral, opening from the rim inwards, held by green bracts. */
export function SunflowerHeart({ clock }: HeartProps) {
  const florets = useRef<InstancedMesh>(null)
  const dome = useRef<Group>(null)
  const parts = useMemo(() => {
    const bract = createPetalGeometry(BRACT)
    return {
      bract,
      bractMat: new MeshStandardMaterial({ color: '#4f7d33', roughness: 0.62, side: DoubleSide, emissive: '#16300c', emissiveIntensity: 0.5 }),
      floret: new ConeGeometry(0.036, 0.13, 6).translate(0, 0.06, 0),
      floretMat: new MeshStandardMaterial({ roughness: 0.85 }),
      dome: new SphereGeometry(1, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      domeMat: new MeshStandardMaterial({ color: '#2a1206', roughness: 1 }),
    }
  }, [])
  useLayoutEffect(() => {
    // Green heart, dark chocolate ring, then a bright rim of pollen.
    const stops: [number, Color][] = [[0, new Color('#8c8f2e')], [0.26, new Color('#5b3a12')], [0.55, new Color('#3a1707')], [0.78, new Color('#7a3408')], [1, new Color('#f0a21c')]]
    const color = new Color()
    for (let i = 0; i < FLORETS; i++) {
      const k = Math.sqrt(i / FLORETS)
      const to = Math.max(1, stops.findIndex(([at]) => at >= k))
      const [a, from] = stops[to - 1]
      const [b, until] = stops[to]
      color.copy(from).lerp(until, (k - a) / (b - a)).multiplyScalar(0.8 + hash(i) * 0.45)
      florets.current!.setColorAt(i, color)
    }
    florets.current!.instanceColor!.needsUpdate = true
  }, [])
  const drawn = useRef(-1)
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(() => {
    const { time } = clock.current
    if (drawn.current === time) return
    drawn.current = time
    const open = flowerOpen(time)
    const radius = lerp(0.4, DISC_RADIUS, open)
    dome.current!.scale.set(radius, radius * 0.24, radius)
    updatePetalGeometry(parts.bract, BRACT, petalOpen(time, 0.2))
    for (let i = 0; i < FLORETS; i++) {
      const k = Math.sqrt((i + 0.5) / FLORETS)
      const angle = i * GOLDEN
      const r = k * radius
      const lean = k * 0.75
      dummy.position.set(Math.cos(angle) * r, Math.sqrt(1 - k * k * 0.98) * radius * 0.24, Math.sin(angle) * r)
      dummy.rotation.set(0, -angle, -lean, 'YXZ')
      const size = lerp(0.45, 1, open)
      // Outer florets have opened and stand proud; the centre is still in bud.
      dummy.scale.set(size, size * (0.55 + 0.9 * k * k * (0.7 + hash(i + 5) * 0.6)), size)
      dummy.updateMatrix()
      florets.current!.setMatrixAt(i, dummy.matrix)
    }
    florets.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <group ref={dome}><mesh geometry={parts.dome} material={parts.domeMat} receiveShadow /></group>
      <instancedMesh ref={florets} args={[parts.floret, parts.floretMat, FLORETS]} receiveShadow castShadow frustumCulled={false} />
      {Array.from({ length: BRACTS }, (_, i) => (
        <mesh key={i} geometry={parts.bract} material={parts.bractMat} rotation-y={(i * Math.PI * 2) / BRACTS} scale={0.94 + hash(i + 2) * 0.14} castShadow frustumCulled={false} />
      ))}
    </>
  )
}
