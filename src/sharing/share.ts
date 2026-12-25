import type { FlowerCopy } from '../flowers'

export const shareTitle = ({ name }: FlowerCopy) => `A ${name} that says I love you`
/** The language count is real (see src/data/stats.json), and most languages carry a word or sentence of love rather than the full phrase. */
export const shareText = ({ name, emoji }: FlowerCopy) =>
  `I made something special for you ${emoji} A flower that says I Love You, woven from words of love in over a thousand languages. Open your ${name} here ❤️`

export const canShareNatively = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function'

export type ShareResult = 'shared' | 'cancelled' | 'failed'

export async function shareNatively(flower: FlowerCopy, url: string): Promise<ShareResult> {
  try {
    await navigator.share({ title: shareTitle(flower), text: shareText(flower), url })
    return 'shared'
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError' ? 'cancelled' : 'failed'
  }
}

export const whatsappUrl = (flower: FlowerCopy, url: string) => `https://wa.me/?text=${encodeURIComponent(`${shareText(flower)}\n${url}`)}`

export async function copyLink(url: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(url)
    return true
  } catch {
    return false // The sheet then selects the link so it can be copied by hand.
  }
}
