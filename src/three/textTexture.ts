import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGFormat, UnsignedByteType } from 'three'
import { Kind, type LoveEntry } from '../data/languages'
import { TEXT_FONT } from '../data/textFonts'
import { hash, type Outline } from './petalGeometry'

const RTL = /[\u0590-\u08ff\ufb1d-\ufeff]/
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null

/**
 * Splits text into runs that can each be placed on the curve in one piece.
 * Never splits inside a word: Arabic, Indic and Southeast Asian scripts need whole words to shape.
 */
export function toRuns(text: string): string[] {
  let runs = text.split(' ').filter(Boolean)
  if (segmenter && runs.some((r) => r.length > 16))
    runs = runs.flatMap((run) => {
      if (run.length <= 16) return [run]
      const pieces: string[] = []
      for (const { segment, isWordLike } of segmenter.segment(run)) {
        // Punctuation stays attached to the word before it.
        if (!isWordLike && pieces.length) pieces[pieces.length - 1] += segment
        else pieces.push(segment)
      }
      return pieces
    })
  return RTL.test(text) ? runs.reverse() : runs
}

/** Splits every entry between the petals, so together they hold the full dataset. */
export function dealEntries(entries: LoveEntry[], petals: number): LoveEntry[][] {
  const hands: LoveEntry[][] = Array.from({ length: petals }, () => [])
  entries.forEach((entry, i) => hands[i % petals].push(entry))
  return hands
}

/** Line sizes as fractions of petal width; the lettering narrows with the petal as veins do. */
const LINES: [size: number, slot: 'phrase' | 'word' | 'sentence'][] = [
  [0.041, 'phrase'], [0.0125, 'sentence'], [0.0135, 'sentence'], [0.0125, 'sentence'], [0.025, 'word'],
  [0.0125, 'sentence'], [0.0135, 'sentence'], [0.0125, 'sentence'], [0.034, 'phrase'],
  [0.0135, 'sentence'], [0.0125, 'sentence'], [0.012, 'sentence'], [0.023, 'word'],
  [0.0125, 'sentence'], [0.0125, 'sentence'], [0.012, 'sentence'], [0.029, 'phrase'],
  [0.0125, 'sentence'], [0.012, 'sentence'], [0.021, 'word'], [0.0125, 'sentence'], [0.012, 'sentence'],
  [0.024, 'phrase'], [0.012, 'sentence'], [0.0115, 'sentence'], [0.018, 'word'],
]

export interface WovenPetal {
  texture: DataTexture
  /** Entries that made it onto the petal at least once. */
  woven: number
}

/**
 * Sets type along the petal's veins. The result is a two-channel texture:
 * R = ink coverage, G = coverage x tint (0 rose gold … 1 white).
 */
export function weavePetal(entries: LoveEntry[], width: number, height: number, seed: number, outline: Outline, lanes = LINES.length): WovenPetal {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, width, height)
  ctx.textBaseline = 'middle'

  const phrases = entries.filter((e) => e.kind <= Kind.Historic)
  const queues = {
    phrase: [...phrases],
    word: entries.filter((e) => e.kind === Kind.Word),
    sentence: entries.filter((e) => e.kind === Kind.Sentence),
  }
  let woven = 0
  let repeat = 0
  const next = (slot: keyof typeof queues): LoveEntry => {
    const queue = queues[slot].length ? queues[slot] : queues.word.length ? queues.word : queues.phrase.length ? queues.phrase : queues.sentence
    const entry = queue.shift()
    if (entry) {
      woven++
      return entry
    }
    // The dataset is exhausted: fill the rest with real "I love you" phrases.
    return phrases[repeat++ % phrases.length]
  }

  // Lay lines outwards from the midrib, alternating sides.
  const lines = LINES.slice(0, lanes)
  const total = lines.reduce((sum, [size]) => sum + size * 1.2, 0)
  const scale = 0.485 / total
  let offset = 0.004
  for (let l = 0; l < lines.length; l++) {
    const [size, slot] = lines[l]
    const lane = size * 1.2 * scale
    for (const side of [1, -1]) drawLine(side * (offset + lane / 2) * 2, size * scale, slot, l * 2 + side)
    offset += lane
  }

  function drawLine(s: number, size: number, slot: keyof typeof queues, id: number) {
    const xAt = (t: number) => (0.5 + 0.5 * s * outline(t)) * width
    let t = 0.035 + hash(id + seed * 17) * 0.05
    let lastFont = 0
    while (t < 0.975) {
      const entry = next(slot)
      const tint = Math.round((0.25 + 0.75 * hash(id * 31 + t * 97 + seed)) * 255)
      ctx.fillStyle = `rgb(255 ${tint} 0)`
      for (const run of toRuns(entry.text)) {
        const px = Math.max(3, Math.round(size * width * outline(t) * 2) / 2)
        if (px !== lastFont) {
          ctx.font = `${px}px ${TEXT_FONT}`
          lastFont = px
        }
        const advance = ctx.measureText(run).width / height
        const mid = Math.min(0.99, t + advance / 2)
        const slope = Math.atan2(xAt(mid + 0.004) - xAt(mid - 0.004), 0.008 * height)
        ctx.setTransform(1, 0, 0, 1, xAt(mid), (1 - mid) * height)
        ctx.rotate(slope - Math.PI / 2)
        ctx.fillText(run, (-advance * height) / 2, 0)
        t += advance + (px * 0.28) / height
      }
      t += (size * width * outline(Math.min(t, 0.95)) * 0.75) / height
    }
  }

  const rgba = ctx.getImageData(0, 0, width, height).data
  const rg = new Uint8Array(width * height * 2)
  for (let y = 0; y < height; y++) {
    // Canvas rows run top-down and texture rows bottom-up.
    let from = (height - 1 - y) * width * 4
    let to = y * width * 2
    for (let x = 0; x < width; x++, from += 4, to += 2) {
      rg[to] = rgba[from]
      rg[to + 1] = rgba[from + 1]
    }
  }
  canvas.width = canvas.height = 0 // release the backing store promptly on iOS

  const texture = new DataTexture(rg, width, height, RGFormat, UnsignedByteType)
  texture.generateMipmaps = true
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.unpackAlignment = 1
  texture.anisotropy = 8
  texture.needsUpdate = true
  return { texture, woven }
}
