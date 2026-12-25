import { BufferAttribute, BufferGeometry } from 'three'

/**
 * Parametric petal, shared by every flower.
 *   t in [0,1]  runs along the midrib, base to tip
 *   s in [-1,1] runs across the petal, edge to edge
 * The midrib is integrated from an angle profile, and each cross-section is an arc.
 * In the closed state that arc wraps the flower's axis, so six petals form a bud.
 */
export interface PetalShape {
  length: number
  halfWidth: number
  /** Half-width at t, as a fraction of halfWidth. */
  outline: Outline
  /** Radial scale of the closed bud; keeps the inner whorl inside the outer one. */
  budScale: number
  /** Bulge of the closed bud, and where along the petal it peaks. */
  budAmp: number
  budPow: number
  /** Distance of the petal's base from the flower's axis, closed and open. */
  rootClosed: number
  rootOpen: number
  /** Angle from the axis at the base when open, and how much the petal gains by its middle. */
  openBase: number
  openGain: number
  /** Cross-section curl when open, at the base, the middle and the tip. */
  cup: [number, number, number]
  /** How far the tip curls back when open, in radians. */
  recurve: number
  ruffle: number
  phase: number
  /** Raised or sunken midrib, as a fraction of the lily's. */
  groove: number
}

export type Outline = (t: number) => number

export const SEG_T = 44
export const SEG_S = 18

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const smooth = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}

/** Lily: narrow base, broad middle, pointed tip. */
export const lilyOutline: Outline = (t) =>
  (0.2 + 0.8 * smooth(0, 0.48, t)) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.5)), 0.82)

export function createPetalGeometry(shape: PetalShape): BufferGeometry {
  const count = (SEG_T + 1) * (SEG_S + 1)
  const geometry = new BufferGeometry()
  const uv = new Float32Array(count * 2)
  const st = new Float32Array(count * 2)
  const index: number[] = []
  let i = 0
  for (let a = 0; a <= SEG_T; a++) {
    for (let b = 0; b <= SEG_S; b++, i++) {
      const t = a / SEG_T
      const s = (b / SEG_S) * 2 - 1
      // UVs hold true surface distance, so type is never stretched near the tip.
      uv[i * 2] = 0.5 + 0.5 * s * shape.outline(t)
      uv[i * 2 + 1] = t
      st[i * 2] = s
      st[i * 2 + 1] = t
      if (a < SEG_T && b < SEG_S) {
        const n = i + SEG_S + 1
        index.push(i, i + 1, n, i + 1, n + 1, n)
      }
    }
  }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  geometry.setAttribute('aSt', new BufferAttribute(st, 2))
  geometry.setIndex(index)
  updatePetalGeometry(geometry, shape, 0)
  return geometry
}

/** Rewrites positions and normals for an opening amount between 0 (bud) and 1 (full bloom). */
export function updatePetalGeometry(geometry: BufferGeometry, shape: PetalShape, open: number) {
  const position = geometry.attributes.position as BufferAttribute
  const out = position.array as Float32Array
  const step = shape.length / SEG_T
  let r = mix(shape.rootClosed, shape.rootOpen, smooth(0, 1, open))
  let y = 0
  let i = 0
  for (let a = 0; a <= SEG_T; a++) {
    const t = a / SEG_T
    // Tips part first, then the throat follows.
    const k = smooth(0, 1, open * 1.35 - (1 - t) * 0.35)

    const closed = Math.asin(shape.budAmp * shape.budScale * Math.cos(Math.PI * Math.pow(t, shape.budPow)))
    const opened = shape.openBase + shape.openGain * smooth(0.04, 0.62, t) + shape.recurve * smooth(0.5, 1.05, t)
    const theta = mix(closed, opened, k)
    const sin = Math.sin(theta)
    const cos = Math.cos(theta)
    if (a > 0) {
      r = Math.max(0.004, r + sin * step)
      y += cos * step
    }

    const w = shape.halfWidth * shape.outline(t) * mix(1, 1.04, k) + 1e-4
    const wrap = Math.min(2.3, w / (r + 0.03))
    const cup = mix(mix(shape.cup[0], shape.cup[1], smooth(0.05, 0.6, t)), shape.cup[2], smooth(0.7, 1, t))
    let arc = mix(wrap, cup, k)
    if (Math.abs(arc) < 1e-3) arc = 1e-3
    const radius = w / arc
    const flutter = shape.ruffle * k * smooth(0.12, 0.5, t) * (1 - smooth(0.86, 1, t))

    for (let b = 0; b <= SEG_S; b++, i++) {
      const s = (b / SEG_S) * 2 - 1
      const e = Math.abs(s)
      const lateral = Math.sin(arc * s) * radius
      const lift =
        (1 - Math.cos(arc * s)) * radius -
        0.026 * shape.groove * Math.exp(-(s * s) / 0.012) * smooth(0, 0.15, t) * (1 - t) + // midrib groove
        flutter * e * e * e * Math.sin(t * 13 + shape.phase + s * 1.6) -
        0.045 * s * (1 - k) // each petal overlaps its neighbour in the bud
      // Inner-face normal of the midrib is (-cos, sin) in the (radial, up) plane.
      out[i * 3] = r - cos * lift
      out[i * 3 + 1] = y + sin * lift
      out[i * 3 + 2] = lateral
    }
  }
  position.needsUpdate = true
  computeGridNormals(geometry)
}

/** Central differences on the grid: smoother and cheaper than computeVertexNormals. */
function computeGridNormals(geometry: BufferGeometry) {
  const p = geometry.attributes.position.array as Float32Array
  const attr = geometry.attributes.normal as BufferAttribute
  const n = attr.array as Float32Array
  const row = SEG_S + 1
  for (let a = 0; a <= SEG_T; a++) {
    // The tip row collapses to a point, so borrow the row beneath it.
    const ra = Math.min(a, SEG_T - 1)
    for (let b = 0; b <= SEG_S; b++) {
      const base = ra * row + b
      const t0 = (base - (ra > 0 ? row : 0)) * 3
      const t1 = (ra < SEG_T - 1 ? base + row : base) * 3
      const s0 = (base - (b > 0 ? 1 : 0)) * 3
      const s1 = (base + (b < SEG_S ? 1 : 0)) * 3
      const tx = p[t1] - p[t0], ty = p[t1 + 1] - p[t0 + 1], tz = p[t1 + 2] - p[t0 + 2]
      const sx = p[s1] - p[s0], sy = p[s1 + 1] - p[s0 + 1], sz = p[s1 + 2] - p[s0 + 2]
      const nx = sy * tz - sz * ty, ny = sz * tx - sx * tz, nz = sx * ty - sy * tx
      const len = Math.hypot(nx, ny, nz) || 1
      const i = (a * row + b) * 3
      n[i] = nx / len
      n[i + 1] = ny / len
      n[i + 2] = nz / len
    }
  }
  attr.needsUpdate = true
}

/** Lotus: broad and spoon-shaped, with a small point. */
export const lotusOutline: Outline = (t) =>
  (0.24 + 0.76 * smooth(0, 0.55, t)) * Math.pow(Math.max(0, 1 - Math.pow(t, 3.6)), 0.72)

/** Sunflower ray: a long strap that tapers to a fine tip. */
export const rayOutline: Outline = (t) =>
  (0.42 + 0.58 * smooth(0, 0.42, t)) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.2)), 0.78)

/** Lily defaults; other shapes spread these and change what differs. */
export const BASE_SHAPE: PetalShape = {
  length: 1, halfWidth: 0.25, outline: lilyOutline, budScale: 1, budAmp: 0.5, budPow: 0.86, rootClosed: 0.05, rootOpen: 0.05,
  openBase: 0.34, openGain: 1.12, cup: [0.8, 0.42, -0.13], recurve: 0.7, ruffle: 0.02, phase: 0, groove: 1,
}

/** Deterministic pseudo-random number in [0,1). */
export const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

