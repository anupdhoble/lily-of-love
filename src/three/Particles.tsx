import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, InstancedBufferAttribute, InstancedMesh,
  Object3D, PlaneGeometry, ShaderMaterial, Vector2, type WebGLRenderer, SRGBColorSpace,
} from 'three'
import { Kind, loadEntries } from '../data/languages'
import { flowerOpen, type BloomClock } from './bloom'
import { BASE_SHAPE, createPetalGeometry, hash, updatePetalGeometry, type PetalShape } from './petalGeometry'
import { loadTextFonts, TEXT_FONT } from '../data/textFonts'

interface Props {
  clock: RefObject<BloomClock>
  count: number
  calm: boolean
}

/** Drifting motes, a few soft bokeh discs, and a burst of light as the flower opens. */
export function Sparkles({ clock, count, calm }: Props) {
  const { geometry, material } = useMemo(() => {
    const geometry = new BufferGeometry()
    const position = new Float32Array(count * 3)
    const seed = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const angle = hash(i) * Math.PI * 2
      const radius = 0.6 + Math.pow(hash(i + 0.3), 0.7) * 6.5
      position.set([Math.cos(angle) * radius, (hash(i + 0.6) - 0.5) * 9, Math.sin(angle) * radius], i * 3)
      seed.set([hash(i + 0.1), hash(i + 0.2), hash(i + 0.4), i % 23 === 0 ? 1 : 0], i * 4)
    }
    geometry.setAttribute('position', new BufferAttribute(position, 3))
    geometry.setAttribute('aSeed', new BufferAttribute(seed, 4))
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uOpen: { value: 0 }, uBurst: { value: 0 }, uPixels: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; uniform float uTime, uOpen, uBurst, uPixels;
        varying float vAlpha; varying vec3 vColor; varying float vSoft;
        void main(){
          vec3 p = position;
          float rise = mod(p.y + 4.5 + uTime * (0.06 + aSeed.x * 0.14), 9.0) - 4.5;
          p.y = rise;
          float a = uTime * (0.03 + aSeed.y * 0.06) * (aSeed.z > 0.5 ? 1.0 : -1.0);
          p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
          p.x += sin(uTime * 0.4 + aSeed.x * 40.0) * 0.18;
          // During the bloom, half the motes spiral out of the opening throat.
          float b = step(0.5, aSeed.y) * (1.0 - aSeed.w);
          float w = aSeed.x * 6.283;
          vec3 dir = normalize(vec3(cos(w) * 0.75, 0.55 + aSeed.z * 0.7, sin(w) * 0.75 + 0.35));
          float k = clamp(uBurst * 1.5 - aSeed.z * 0.5, 0.0, 1.0);
          vec3 q = dir * (0.3 + k * 4.5); q.xz = mat2(cos(k*2.2), -sin(k*2.2), sin(k*2.2), cos(k*2.2)) * q.xz;
          float bursting = b * smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.75, 1.0, k));
          p = mix(p, q, step(0.001, bursting));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float twinkle = pow(0.5 + 0.5 * sin(uTime * (0.7 + aSeed.x * 1.8) + aSeed.y * 50.0), 3.0);
          float edge = smoothstep(4.5, 3.0, abs(rise));
          vSoft = aSeed.w;
          vAlpha = mix(edge * (0.12 + twinkle * 0.88) * mix(0.5, 1.0, uOpen), bursting, step(0.001, bursting));
          vAlpha *= mix(1.0, 0.07, aSeed.w);
          vColor = mix(vec3(1.0, 0.45, 0.70), vec3(1.0, 0.82, 0.62), aSeed.z);
          float size = mix(0.05 + aSeed.x * 0.08, 0.7 + aSeed.x * 0.7, aSeed.w) * (1.0 + bursting * 0.8);
          gl_PointSize = size * uPixels / -mv.z;
        }`,
      fragmentShader: /* glsl */ `
        varying float vAlpha; varying vec3 vColor; varying float vSoft;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float mote = exp(-d * d * 7.0) + exp(-d * d * 60.0) * 1.6;
          float disc = smoothstep(1.0, 0.82, d) * (0.75 + 0.35 * d);
          float a = mix(mote, disc, vSoft) * vAlpha * step(d, 1.0);
          gl_FragColor = vec4(vColor * a, a);
        }`,
    })
    return { geometry, material }
  }, [count])
  useEffect(() => () => (geometry.dispose(), material.dispose()), [geometry, material])

  useFrame(({ clock: { elapsedTime } }) => {
    const u = material.uniforms
    u.uTime.value = calm ? 20 : elapsedTime
    u.uOpen.value = flowerOpen(clock.current.time)
    u.uBurst.value = calm ? 0 : Math.min(1, Math.max(0, (clock.current.time - 1.2) / 5))
  })
  // Sized at draw time, so sparks keep their proportions in wallpapers too.
  const scale = (renderer: WebGLRenderer) => void (material.uniforms.uPixels.value = renderer.getDrawingBufferSize(buffer).y * 1.6)
  return <points geometry={geometry} material={material} frustumCulled={false} onBeforeRender={scale} />
}

const buffer = new Vector2()
const COLS = 4
const ROWS = 12

/** Whole phrases that lift off the petals like scent. */
export function FloatingWords({ clock, count, calm }: Props) {
  const [atlas, setAtlas] = useState<CanvasTexture>()
  useEffect(() => {
    let live = true
    Promise.all([loadEntries(), loadTextFonts()]).then(([entries]) => {
      if (!live) return
      const phrases = entries.filter((e) => e.kind === Kind.Phrase)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 1024
      const ctx = canvas.getContext('2d')!
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#fff'
      const w = canvas.width / COLS
      const h = canvas.height / ROWS
      for (let i = 0; i < COLS * ROWS; i++) {
        // A stride coprime with the list length visits scripts from all over it.
        const { text } = phrases[(i * 37) % phrases.length]
        ctx.font = `36px ${TEXT_FONT}`
        const fit = Math.min(1, (w - 14) / ctx.measureText(text).width)
        ctx.font = `${36 * fit}px ${TEXT_FONT}`
        ctx.fillText(text, (i % COLS + 0.5) * w, (Math.floor(i / COLS) + 0.5) * h)
      }
      const texture = new CanvasTexture(canvas)
      texture.colorSpace = SRGBColorSpace
      setAtlas(texture)
    }).catch(() => {}) // The flower reports dataset failures; these are only decoration.
    return () => void (live = false)
  }, [])

  const mesh = useMemo(() => {
    if (!atlas) return null
    const geometry = new PlaneGeometry(1.05, 1.05 * (COLS / ROWS))
    const seed = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) seed.set([hash(i + 0.7), hash(i + 1.9), hash(i + 3.1), i % (COLS * ROWS)], i * 4)
    geometry.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4))
    const material = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uShow: { value: 0 }, uAtlas: { value: atlas } },
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; uniform float uTime, uShow; varying vec2 vUv2; varying float vA; varying vec3 vC;
        void main(){
          float life = fract(uTime * (0.028 + aSeed.x * 0.022) + aSeed.y);
          float a = aSeed.z * 6.283 + life * 1.6;
          float r = 1.2 + life * 2.6 + aSeed.x * 0.8;
          vec3 c = vec3(cos(a) * r, -1.0 + life * 4.2 + aSeed.y * 0.8, sin(a) * r - 0.4);
          vec4 mv = modelViewMatrix * vec4(c, 1.0);
          mv.xy += position.xy * (0.6 + aSeed.x * 0.6);
          gl_Position = projectionMatrix * mv;
          vec2 cell = vec2(mod(aSeed.w, ${COLS}.0), floor(aSeed.w / ${COLS}.0));
          vUv2 = vec2((cell.x + uv.x) / ${COLS}.0, 1.0 - (cell.y + 1.0 - uv.y) / ${ROWS}.0);
          vA = smoothstep(0.0, 0.25, life) * (1.0 - smoothstep(0.6, 1.0, life)) * uShow * 0.55 * smoothstep(3.0, 6.5, -mv.z); // never loom over the lens
          vC = mix(vec3(1.0, 0.62, 0.76), vec3(1.0, 0.80, 0.66), aSeed.z);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas; varying vec2 vUv2; varying float vA; varying vec3 vC;
        void main(){ float a = texture2D(uAtlas, vUv2).a * vA; gl_FragColor = vec4(vC * a, a); }`,
    })
    const mesh = new InstancedMesh(geometry, material, count)
    const still = new Object3D()
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, still.matrix)
    mesh.frustumCulled = false
    return mesh
  }, [atlas, count])
  useEffect(() => () => {
    if (!mesh) return
    mesh.geometry.dispose()
    ;(mesh.material as ShaderMaterial).dispose()
  }, [mesh])

  useFrame(({ clock: { elapsedTime } }) => {
    if (!mesh) return
    const u = (mesh.material as ShaderMaterial).uniforms
    u.uTime.value = calm ? 10 : elapsedTime
    u.uShow.value = Math.min(1, Math.max(0, (clock.current.time - 4.5) / 3))
  })
  return mesh ? <primitive object={mesh} /> : null
}

const FALLEN: PetalShape = { ...BASE_SHAPE, length: 0.34, halfWidth: 0.1, recurve: 0.5, ruffle: 0.01, phase: 2, openGain: 0.72 }

/** A handful of loose petals drifting down past the flower. */
export function FallingPetals({ clock, count, calm, color }: Props & { color: string }) {
  const mesh = useRef<InstancedMesh>(null)
  const geometry = useMemo(() => {
    const g = createPetalGeometry(FALLEN)
    updatePetalGeometry(g, FALLEN, 0.7)
    return g.center()
  }, [])
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(({ clock: { elapsedTime: now } }) => {
    const show = calm ? 0 : Math.min(1, Math.max(0, (clock.current.time - 3.5) / 4))
    for (let i = 0; i < count; i++) {
      const life = (now * (0.035 + hash(i) * 0.025) + hash(i + 2)) % 1
      const a = hash(i + 4) * Math.PI * 2 + life * 1.5
      const r = 1.9 + hash(i + 6) * 3.2
      dummy.position.set(Math.cos(a) * r + Math.sin(now * 0.7 + i) * 0.25, 4.4 - life * 9, Math.sin(a) * r - 1)
      dummy.rotation.set(now * 0.5 + i, now * 0.3 + i * 2, Math.sin(now * 0.8 + i))
      dummy.scale.setScalar(show * (0.7 + hash(i + 8) * 0.7) * Math.min(1, life * 8, (1 - life) * 8))
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(i, dummy.matrix)
    }
    mesh.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.16} roughness={0.6} side={DoubleSide} />
    </instancedMesh>
  )
}
