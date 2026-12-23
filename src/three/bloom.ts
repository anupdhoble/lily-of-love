import { smooth } from './petalGeometry'

export const BLOOM_SECONDS = 8.5
/** The name appears while the last petals are still settling. */
export const NAME_AT = 5.6

/** Mutable clock shared by the scene, so a frame never causes a React render. */
export interface BloomClock {
  /** Seconds into the bloom, 0…BLOOM_SECONDS. */
  time: number
  playing: boolean
  announced: boolean
}

export const createClock = (): BloomClock => ({ time: 0, playing: false, announced: false })

export function advance(clock: BloomClock, delta: number, calm: boolean) {
  if (clock.playing) clock.time = Math.min(BLOOM_SECONDS, clock.time + delta * (calm ? 3 : 1))
  else clock.time = Math.max(0, clock.time - delta * 6)
}

export const petalOpen = (time: number, delay: number) => smooth(0, 5.2, time - delay)
export const flowerOpen = (time: number) => smooth(0.4, 6.2, time)
export const textReveal = (time: number) => Math.min(1, Math.max(0, (time - 3) / 4.6))
