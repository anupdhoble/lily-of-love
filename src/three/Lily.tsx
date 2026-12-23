import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import {
  CatmullRomCurve3, Color, DataTexture, type DirectionalLight, type Group, LatheGeometry, LinearFilter, MeshStandardMaterial, RepeatWrapping, SphereGeometry,
  TubeGeometry, Vector2, Vector3,
} from 'three'
import { loadEntries } from '../data/languages'
import { BLOOM_SECONDS, flowerOpen, petalOpen, textReveal, type BloomClock } from './bloom'
import { createPetalGeometry, hash, PETALS, updatePetalGeometry } from './petalGeometry'
import { createPetalMaterial } from './petalMaterial'
import type { Quality } from './quality'
import { Stem, StemPath } from './Stem'
import { loadTextFonts } from '../data/textFonts'
import { dealEntries, weavePetal } from './textTexture'

interface Props {
  clock: RefObject<BloomClock>
  quality: Quality
  keyLight: RefObject<DirectionalLight | null>
  calm: boolean
  onReady: () => void
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k

export function Lily({ clock, quality, keyLight, calm, onReady }: Props) {
  const head = useRef<Group>(null)
  const root = useRef<Group>(null)
  const heart = useRef<Group>(null)
  const drawn = useRef(-1)
  const path = useMemo(() => new StemPath(), [])
  const camera = useThree((s) => s.camera)

  const petals = useMemo(
    () =>
      PETALS.map((spec, i) => ({
        spec,
        geometry: createPetalGeometry(spec),
        ...createPetalMaterial(hash(i + 3), spec.inner),
      })),
    [],
  )
  useEffect(() => () => petals.forEach((p) => (p.geometry.dispose(), p.material.dispose(), p.uniforms.uText.value.dispose())), [petals])

  // Weave one petal per task, so typesetting never blocks the intro.
  useEffect(() => {
    let live = true
    ;(async () => {
      const [entries] = await Promise.all([loadEntries(), loadTextFonts()])
      const hands = dealEntries(entries, petals.length)
      let woven = 0
      for (let i = 0; i < petals.length && live; i++) {
        await new Promise((done) => setTimeout(done, 30))
        if (!live) return
        const petal = weavePetal(hands[i], quality.textWidth, quality.textHeight, i)
        petals[i].uniforms.uText.value = petal.texture
        woven += petal.woven
      }
      if (!live) return
      document.documentElement.dataset.woven = `${woven}/${entries.length}`
      onReady()
    })().catch((error) => {
      // A bare pink lily is still a lily: never strand the visitor on the intro.
      console.error('Could not weave the lettering', error)
      if (live) onReady()
    })
    return () => void (live = false)
  }, [petals, quality, onReady])

  const light = useMemo(() => new Vector3(), [])
  useFrame(({ clock: { elapsedTime: now } }) => {
    const { time } = clock.current
    const open = flowerOpen(time)
    if (drawn.current !== time) {
      const tilt = lerp(0.12, 1.1, open)
      for (const { spec, geometry } of petals) updatePetalGeometry(geometry, spec, petalOpen(time, spec.delay))
      path.update(tilt)
      drawn.current = time
      head.current!.rotation.x = tilt
      // The bud stands tall, so it starts lower and rises to centre as it nods open.
      root.current!.position.y = lerp(-1.05, 0, open)
      heart.current!.children.forEach((stamen, i) => {
        const inner = stamen.children[0]
        if (inner) inner.rotation.z = -lerp(0.015, i === 6 ? 0.06 : 0.2 + hash(i + 5) * 0.09, open)
      })
      heart.current!.scale.setScalar(lerp(0.72, 1, open))
    }
    if (keyLight.current) light.copy(keyLight.current.position).normalize().transformDirection(camera.matrixWorldInverse)
    for (const { uniforms } of petals) {
      uniforms.uTime.value = calm ? 0 : now
      uniforms.uReveal.value = textReveal(time)
      uniforms.uGlow.value = 1 - open * 0.97
      uniforms.uLight.value.copy(light)
    }
    // A slow drift that always comes back to face the viewer.
    const sway = calm ? 0 : 1
    root.current!.rotation.y = sway * (Math.sin(now * 0.21) * 0.3 * open + Math.sin(now * 0.5) * 0.05)
    root.current!.rotation.z = sway * Math.sin(now * 0.43) * 0.022
    const breath = 1 + sway * (1 - open) * Math.sin(now * 1.4) * 0.012
    const grow = lerp(0.92, 1, Math.min(1, time / BLOOM_SECONDS)) * breath
    head.current!.scale.setScalar(grow)
  })

  return (
    <group ref={root}>
      <group ref={head}>
        {petals.map(({ spec, geometry, material }, i) => (
          <mesh key={i} geometry={geometry} material={material} rotation-y={spec.azimuth} castShadow receiveShadow frustumCulled={false} />
        ))}
        <Heart groupRef={heart} />
      </group>
      <Stem path={path} />
    </group>
  )
}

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
function Heart({ groupRef }: { groupRef: RefObject<Group | null> }) {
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
    <group ref={groupRef}>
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
