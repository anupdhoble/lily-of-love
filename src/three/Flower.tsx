import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { type DirectionalLight, type Group, Vector3 } from 'three'
import { loadEntries } from '../data/languages'
import { loadTextFonts } from '../data/textFonts'
import type { FlowerId } from '../flowers'
import { BLOOM_SECONDS, flowerOpen, petalOpen, textReveal, type BloomClock } from './bloom'
import { LilyHeart, LotusHeart, SunflowerHeart } from './hearts'
import { createPetalGeometry, hash, updatePetalGeometry } from './petalGeometry'
import { createPetalMaterial } from './petalMaterial'
import type { Quality } from './quality'
import { SPECIES } from './species'
import { LilyStem, StemPath } from './Stem'
import { Pond, SunflowerStem } from './surroundings'
import { dealEntries, weavePetal } from './textTexture'

interface Props {
  flower: FlowerId
  clock: RefObject<BloomClock>
  quality: Quality
  keyLight: RefObject<DirectionalLight | null>
  calm: boolean
  onReady: () => void
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const HEARTS = { lily: LilyHeart, lotus: LotusHeart, sunflower: SunflowerHeart }
const THICKNESS: Record<FlowerId, number> = { lily: 1, lotus: 1.15, sunflower: 1.9 }

/** Any of the flowers: petals, heart and stem, all driven by the shared bloom clock. */
export function Flower({ flower, clock, quality, keyLight, calm, onReady }: Props) {
  const head = useRef<Group>(null)
  const root = useRef<Group>(null)
  const drawn = useRef(-1)
  const path = useMemo(() => new StemPath(), [])
  const camera = useThree((s) => s.camera)
  const species = SPECIES[flower]
  const Heart = HEARTS[flower]

  // Petals that carry the same words share one material.
  const { petals, skins } = useMemo(() => {
    const skins = Array.from({ length: species.weaves }, (_, i) => createPetalMaterial(flower, hash(i + 3)))
    const petals = species.petals.map((spec, i) => ({ spec, geometry: createPetalGeometry(spec), skin: skins[i % skins.length] }))
    return { petals, skins }
  }, [flower, species])
  useEffect(
    () => () => {
      petals.forEach((p) => p.geometry.dispose())
      skins.forEach((s) => (s.material.dispose(), s.uniforms.uText.value.dispose()))
    },
    [petals, skins],
  )

  // Weave one texture per task, so typesetting never blocks the intro.
  useEffect(() => {
    let live = true
    ;(async () => {
      const [entries] = await Promise.all([loadEntries(), loadTextFonts()])
      const hands = dealEntries(entries, skins.length)
      const width = Math.round((quality.textWidth * species.weaveScale[0]) / 4) * 4
      const height = Math.round((quality.textHeight * species.weaveScale[1]) / 4) * 4
      let woven = 0
      for (let i = 0; i < skins.length && live; i++) {
        await new Promise((done) => setTimeout(done, 12))
        if (!live) return
        const petal = weavePetal(hands[i], width, height, i, species.outline, species.lanes)
        skins[i].uniforms.uText.value = petal.texture
        woven += petal.woven
      }
      if (!live) return
      document.documentElement.dataset.woven = `${woven}/${entries.length}`
      onReady()
    })().catch((error) => {
      // A bare flower is still a flower: never strand the visitor on the intro.
      console.error('Could not weave the lettering', error)
      if (live) onReady()
    })
    return () => void (live = false)
  }, [skins, species, quality, onReady])

  const light = useMemo(() => new Vector3(), [])
  useFrame(({ clock: { elapsedTime: now } }) => {
    const { time } = clock.current
    const open = flowerOpen(time)
    if (drawn.current !== time) {
      const tilt = lerp(...species.tilt, open)
      for (const { spec, geometry } of petals) updatePetalGeometry(geometry, spec, petalOpen(time, spec.delay))
      path.update(tilt, THICKNESS[flower])
      drawn.current = time
      head.current!.rotation.x = tilt
      // A bud stands tall, so it starts lower and rises to centre as it opens.
      root.current!.position.y = lerp(...species.lift, open)
    }
    if (keyLight.current) light.copy(keyLight.current.position).normalize().transformDirection(camera.matrixWorldInverse)
    for (const { uniforms } of skins) {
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
    head.current!.scale.setScalar(lerp(0.92, 1, Math.min(1, time / BLOOM_SECONDS)) * breath)
  })

  return (
    <>
      <group ref={root}>
        <group ref={head}>
          {petals.map(({ spec, geometry, skin }, i) => (
            <mesh key={i} geometry={geometry} material={skin.material} rotation-y={spec.azimuth} castShadow receiveShadow frustumCulled={false} />
          ))}
          <Heart clock={clock} />
        </group>
        {flower === 'sunflower' ? <SunflowerStem path={path} /> : flower === 'lily' ? <LilyStem path={path} /> : null}
      </group>
      {flower === 'lotus' && <Pond clock={clock} path={path} calm={calm} />}
    </>
  )
}
