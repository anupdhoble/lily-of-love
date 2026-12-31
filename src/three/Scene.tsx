import { Environment, Lightformer, OrbitControls, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { type EffectComposer as Composer, ToneMappingMode } from 'postprocessing'
import { useEffect, useRef, useState } from 'react'
import { type DirectionalLight, HalfFloatType, type PerspectiveCamera, type PointLight } from 'three'
import { Backdrop } from './Backdrop'
import { advance, createClock, flowerOpen, NAME_AT, type BloomClock } from './bloom'
import { FLOWERS, type FlowerId } from '../flowers'
import { Flower } from './Flower'
import { FallingPetals, FloatingWords, Sparkles } from './Particles'
import { reducedMotion, type Quality } from './quality'
import { Snapshot } from './Snapshot'
import { fitDistance, SPECIES, type Species } from './species'
import type { Snap } from '../wallpaper/wallpaper'

interface Props {
  flower: FlowerId
  quality: Quality
  blooming: boolean
  onReady: () => void
  onBloomed: () => void
  onLost: () => void
  /** Filled with a function that photographs the flower. */
  snap: React.RefObject<Snap | null>
}

export default function Scene({ flower, quality, blooming, onReady, onBloomed, onLost, snap }: Props) {
  const clock = useRef<BloomClock>(createClock())
  const keyLight = useRef<DirectionalLight>(null)
  const composer = useRef<Composer>(null)
  const [dpr, setDpr] = useState(() => Math.min(devicePixelRatio, quality.maxDpr))
  const [calm] = useState(reducedMotion)
  const species = SPECIES[flower]

  return (
    <Canvas
      dpr={dpr}
      shadows="percentage"
      camera={{ fov: 32, position: [0, 0.6, 11], near: 0.1, far: 60 }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true // the pond hides the stem below the water line
        gl.domElement.addEventListener('webglcontextlost', onLost, { once: true })
      }}
      aria-label={`${FLOWERS[flower].description} whose petals are covered in words of love. Drag to turn it.`}
      role="img"
    >
      <PerformanceMonitor flipflops={3} onDecline={() => setDpr((d) => Math.max(1, d * 0.8))} />
      <Timeline clock={clock} blooming={blooming} calm={calm} onBloomed={onBloomed} />
      <Framing species={species} />
      <Snapshot clock={clock} composer={composer} species={species} snap={snap} />
      {import.meta.env.DEV && <DevHandle clock={clock} />}
      <Backdrop clock={clock} halo={species.halo} />

      <hemisphereLight args={[species.sky[0], '#2a0d3c', 0.28]} />
      <directionalLight
        ref={keyLight} position={[3.4, 5.4, 5.0]} intensity={3.1} color={species.sun} castShadow
        shadow-mapSize={[quality.shadowMap, quality.shadowMap]} shadow-bias={-0.0006} shadow-normalBias={0.035} shadow-radius={5} shadow-intensity={0.72}
      >
        <orthographicCamera attach="shadow-camera" args={[-3.6, 3.6, 3.6, -3.6, 0.5, 16]} />
      </directionalLight>
      <spotLight position={[-4.5, 3.4, -4.2]} angle={0.7} penumbra={1} decay={0} intensity={4.6} color={species.rim[0]} />
      <spotLight position={[4.6, -1.2, -3.4]} angle={0.7} penumbra={1} decay={0} intensity={1.7} color={species.rim[1]} />
      <HeartLight clock={clock} color={species.heart} />

      <Environment key={`sky-${flower}`} resolution={quality.tier === 'high' ? 128 : 64} frames={1}>
        <color attach="background" args={['#12061c']} />
        <Lightformer intensity={2.2} color={species.sky[0]} position={[2, 4, 4]} scale={[5, 3, 1]} />
        <Lightformer intensity={1.6} color={species.sky[1]} position={[-5, 1, -1]} scale={[3, 6, 1]} />
        <Lightformer intensity={1.1} color="#7a4bd8" position={[4, -2, -4]} scale={[5, 4, 1]} />
      </Environment>

      <Flower key={flower} flower={flower} clock={clock} quality={quality} keyLight={keyLight} calm={calm} onReady={onReady} />
      <Sparkles clock={clock} count={quality.sparkles} calm={calm} />
      <FloatingWords clock={clock} count={quality.words} calm={calm} />
      <FallingPetals color={species.fallen} clock={clock} count={quality.fallingPetals} calm={calm} />

      <OrbitControls makeDefault enablePan={false} enableDamping dampingFactor={0.05} rotateSpeed={0.55} minPolarAngle={0.45} maxPolarAngle={species.maxPolar} zoomSpeed={0.6} />

      <EffectComposer ref={composer} multisampling={quality.msaa} frameBufferType={HalfFloatType}>
        <Bloom mipmapBlur intensity={0.95} luminanceThreshold={0.62} luminanceSmoothing={0.3} radius={0.72} levels={quality.tier === 'high' ? 7 : 5} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette offset={0.22} darkness={0.62} />
      </EffectComposer>
    </Canvas>
  )
}

function Timeline({ clock, blooming, calm, onBloomed }: { clock: React.RefObject<BloomClock>; blooming: boolean; calm: boolean; onBloomed: () => void }) {
  useEffect(() => {
    clock.current.playing = blooming
    if (blooming) clock.current.announced = false
  }, [clock, blooming])
  useFrame((_, delta) => {
    const c = clock.current
    // Clamp long frames so a stall cannot skip the opening.
    advance(c, Math.min(delta, 0.1), calm)
    if (c.playing && !c.announced && c.time >= NAME_AT) {
      c.announced = true
      onBloomed()
    }
  }, -1)
  return null
}

/** Lets the browser console (and visual checks) scrub the bloom: __lily.clock.time = 8.5 */
function DevHandle({ clock }: { clock: React.RefObject<BloomClock> }) {
  const get = useThree((s) => s.get)
  useEffect(() => void Object.assign(window, { __lily: { clock: clock.current, get } }), [clock, get])
  return null
}

/** Light that wells up from the throat as the bud opens. */
function HeartLight({ clock, color }: { clock: React.RefObject<BloomClock>; color: string }) {
  const ref = useRef<PointLight>(null)
  useFrame(() => {
    const open = flowerOpen(clock.current.time)
    ref.current!.intensity = 0.8 + Math.sin(open * Math.PI) * 5
  })
  return <pointLight ref={ref} position={[0, 0.9, 1.3]} color={color} distance={5} decay={1.6} />
}

/** Fits the open flower to any aspect ratio and lifts it clear of the text below. */
function Framing({ species }: { species: Species }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const framed = useRef<Species>(null)
  const controls = useThree((s) => s.controls) as unknown as { minDistance: number; maxDistance: number } | null
  useEffect(() => {
    const aspect = size.width / size.height
    const portrait = aspect < 0.8
    // Matches the CSS that moves the text beside the flower on phones held sideways.
    const beside = size.height <= 520 && aspect > 1
    camera.aspect = aspect
    // Its span must fit across, and within the part of the screen above the text.
    const distance = fitDistance(species, camera, [1, beside ? 0.86 : portrait ? 0.6 : 0.68])
    camera.userData.fit = distance
    // A new flower starts from its own best angle; a resize keeps the visitor's.
    if (framed.current !== species) camera.position.set(...species.view)
    framed.current = species
    camera.position.setLength(distance)
    const lift = beside ? 0.05 : portrait ? 0.13 : 0.14
    camera.setViewOffset(size.width, size.height, beside ? size.width * 0.22 : 0, size.height * lift, size.width, size.height)
    camera.updateProjectionMatrix()
    if (controls) Object.assign(controls, { minDistance: distance * 0.32, maxDistance: distance * 1.35 })
  }, [camera, size, controls, species])
  return null
}
