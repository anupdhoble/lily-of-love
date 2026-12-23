export interface Quality {
  tier: 'high' | 'low'
  maxDpr: number
  textWidth: number
  textHeight: number
  sparkles: number
  words: number
  fallingPetals: number
  shadowMap: number
  msaa: number
}

const HIGH: Quality = { tier: 'high', maxDpr: 2, textWidth: 1536, textHeight: 3584, sparkles: 520, words: 34, fallingPetals: 16, shadowMap: 2048, msaa: 4 }
const LOW: Quality = { tier: 'low', maxDpr: 1.75, textWidth: 896, textHeight: 2048, sparkles: 220, words: 16, fallingPetals: 8, shadowMap: 1024, msaa: 2 }

export function pickQuality(): Quality {
  const { deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number }
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600
  return phone || deviceMemory <= 4 || navigator.hardwareConcurrency <= 4 ? LOW : HIGH
}

/** True when the browser can create the WebGL 2 context the scene needs. */
export function supportsWebGL(): boolean {
  if (new URLSearchParams(location.search).get('render') === '2d') return false
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
