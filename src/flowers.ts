/** Names and wording for each flower. Nothing here imports three.js, so the page can use it at once. */
export const FLOWER_IDS = ['lily', 'lotus', 'sunflower'] as const
export type FlowerId = (typeof FLOWER_IDS)[number]

export interface FlowerCopy {
  /** Lowercase, for use inside sentences. */
  name: string
  title: string
  emoji: string
  description: string
}

export const FLOWERS: Record<FlowerId, FlowerCopy> = {
  lily: { name: 'lily', title: 'Lily', emoji: '🌸', description: 'An interactive pink lily' },
  lotus: { name: 'lotus', title: 'Lotus', emoji: '🪷', description: 'An interactive blush lotus floating on dark water' },
  sunflower: { name: 'sunflower', title: 'Sunflower', emoji: '🌻', description: 'An interactive golden sunflower' },
}

/** Reads the flower from the last part of the path: /lily-of-love/lotus?to=Priya. Anything unknown is a lily. */
export function flowerFromPath(pathname: string): FlowerId {
  const last = pathname.replace(/\/+$/, '').split('/').pop()?.replace(/\.html$/, '')
  return FLOWER_IDS.find((id) => id === last) ?? 'lily'
}
