import type { FlowerId } from '../flowers'
import { BASE_SHAPE, hash, lotusOutline, rayOutline, type Outline, type PetalShape } from './petalGeometry'

export interface PetalSpec extends PetalShape {
  azimuth: number
  /** Seconds after the bloom starts. */
  delay: number
}

export interface Species {
  petals: PetalSpec[]
  outline: Outline
  /** Text textures. Petals share them in turn, so together they still hold every entry. */
  weaves: number
  /** Texture size relative to the quality tier's. */
  weaveScale: [number, number]
  /** Text lines on each side of the midrib. */
  lanes: number
  /** Head tilt towards the viewer, as a bud and in bloom. */
  tilt: [number, number]
  /** Height offset of the plant, as a bud and in bloom. */
  lift: [number, number]
  /** Direction the camera starts from. */
  view: [number, number, number]
  maxPolar: number
  /** Widest extent of the open flower, for framing. */
  span: number
  fallen: string
  /** Backdrop halo, linear RGB. */
  halo: [number, number, number]
  rim: [string, string]
  heart: string
  /** Key light, then the colours reflected from above and from the side. */
  sun: string
  sky: [string, string]
}

const jitter = (i: number, amount: number) => (hash(i) - 0.5) * amount

/** Three outer sepals and three broader inner petals, as in a real Lilium. */
const lily: PetalSpec[] = Array.from({ length: 6 }, (_, i) => {
  const inner = i >= 3
  const j = i % 3
  return {
    ...BASE_SHAPE,
    azimuth: (j * Math.PI * 2) / 3 + (inner ? Math.PI / 3 : 0) + jitter(i, 0.1),
    length: (inner ? 2.62 : 2.7) + jitter(i + 9, 0.16),
    halfWidth: inner ? 0.68 : 0.5,
    budScale: inner ? 0.86 : 1.06,
    rootClosed: 0.05 * (inner ? 0.86 : 1.06),
    rootOpen: 0.05 * (inner ? 0.86 : 1.06),
    openGain: 1.12 + (inner ? -0.1 : 0.06) + jitter(i + 60, 0.14),
    recurve: (inner ? 0.95 : 1.2) + jitter(i + 20, 0.4),
    ruffle: inner ? 0.085 : 0.05,
    phase: hash(i + 40) * 6.28,
    delay: (inner ? 1.5 : 0.5) + j * 0.32,
  }
})

/** Four whorls: the outermost lie almost flat, the innermost still cradle the heart. */
const LOTUS_WHORLS = [
  { count: 6, length: 2.25, halfWidth: 0.68, openBase: 1.2, openGain: 0.34, recurve: -0.5, bud: 1.12, delay: 0.3 },
  { count: 7, length: 2.2, halfWidth: 0.7, openBase: 1.0, openGain: 0.24, recurve: -0.55, bud: 1.0, delay: 1.1 },
  { count: 6, length: 2.0, halfWidth: 0.66, openBase: 0.8, openGain: 0.12, recurve: -0.5, bud: 0.88, delay: 1.9 },
  { count: 5, length: 1.7, halfWidth: 0.56, openBase: 0.6, openGain: 0.06, recurve: -0.45, bud: 0.76, delay: 2.6 },
]
const lotus: PetalSpec[] = LOTUS_WHORLS.flatMap((w, k) =>
  Array.from({ length: w.count }, (_, j) => {
    const id = k * 10 + j
    return {
      ...BASE_SHAPE,
      outline: lotusOutline,
      azimuth: ((j + k * 0.5) * Math.PI * 2) / w.count + k * 0.35 + jitter(id, 0.12),
      length: w.length + jitter(id + 5, 0.14),
      halfWidth: w.halfWidth,
      budScale: w.bud,
      budAmp: 0.72,
      budPow: 0.78,
      rootClosed: 0.1 * w.bud,
      rootOpen: 0.3 - k * 0.035,
      openBase: w.openBase + jitter(id + 15, 0.12),
      openGain: w.openGain,
      cup: [0.85, 0.95, 0.75] as [number, number, number],
      recurve: w.recurve + jitter(id + 25, 0.2),
      ruffle: 0.02,
      phase: hash(id + 40) * 6.28,
      groove: 0.35,
      delay: w.delay + hash(id + 50) * 0.7,
    }
  }),
)

export const DISC_RADIUS = 0.98

/** Two overlapping rows of rays around the disc. In the bud they fold inwards over it. */
const RAYS = 21
const sunflower: PetalSpec[] = Array.from({ length: RAYS * 2 }, (_, i) => {
  const front = i >= RAYS
  return {
    ...BASE_SHAPE,
    outline: rayOutline,
    azimuth: (((i % RAYS) + (front ? 0.5 : 0)) * Math.PI * 2) / RAYS + jitter(i, 0.1),
    length: (front ? 1.42 : 1.62) + jitter(i + 100, 0.24),
    halfWidth: 0.24 + jitter(i + 200, 0.04),
    budScale: front ? 0.92 : 1.04,
    budAmp: 0.62,
    budPow: 0.5,
    rootClosed: front ? 0.32 : 0.36,
    rootOpen: DISC_RADIUS * (front ? 0.9 : 0.95),
    openBase: (front ? 1.02 : 1.3) + jitter(i + 300, 0.16),
    openGain: (front ? 0.32 : 0.24) + jitter(i + 400, 0.24),
    cup: [0.75, 0.5, 0.35] as [number, number, number],
    recurve: jitter(i + 500, 0.75),
    ruffle: 0.03,
    phase: hash(i + 600) * 6.28,
    groove: 0.8,
    delay: 0.9 + hash(i + 700) * 1.6,
  }
})

export const SPECIES: Record<FlowerId, Species> = {
  lily: {
    petals: lily, outline: BASE_SHAPE.outline, weaves: 6, weaveScale: [1, 1], lanes: 26,
    tilt: [0.12, 1.1], lift: [-1.05, 0], view: [0, 0.055, 1], maxPolar: 2.05, span: 4.7,
    fallen: '#ef7fa6', halo: [0.24, 0.035, 0.085], rim: ['#ff4f9a', '#8a5bff'], heart: '#ff9ec4',
    sun: '#fff0ea', sky: ['#ffe6ee', '#ff6fae'],
  },
  lotus: {
    petals: lotus, outline: lotusOutline, weaves: 12, weaveScale: [0.66, 0.5], lanes: 17,
    tilt: [0.04, 0.56], lift: [-1.0, -0.22], view: [0, 0.42, 1], maxPolar: 1.5, span: 5.3,
    fallen: '#f6a3bd', halo: [0.2, 0.04, 0.1], rim: ['#ff6fae', '#5b7dff'], heart: '#ffc48a',
    sun: '#fff0ea', sky: ['#ffe6ee', '#ff6fae'],
  },
  sunflower: {
    petals: sunflower, outline: rayOutline, weaves: 21, weaveScale: [0.34, 0.5], lanes: 9,
    tilt: [0.3, 1.26], lift: [-0.55, 0.34], view: [0, 0.055, 1], maxPolar: 2.05, span: 5.9,
    fallen: '#f2a51f', halo: [0.26, 0.085, 0.022], rim: ['#ffb13d', '#ff7a4a'], heart: '#ffb545',
    sun: '#fff3c4', sky: ['#ffeeb0', '#ffb648'],
  },
}

/** Camera distance at which the open flower fits within the given share of the picture's width and height. */
export function fitDistance(species: Species, camera: { fov: number; aspect: number }, [across, up]: [number, number]) {
  const half = Math.tan((camera.fov * Math.PI) / 360)
  return Math.max(species.span / (2 * half * camera.aspect * across), species.span / (2 * half * up)) + 0.6
}
