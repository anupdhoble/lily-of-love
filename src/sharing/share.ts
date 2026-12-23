export const SHARE_TITLE = 'A lily that says I love you'
/** The language count is real (see src/data/stats.json), and most languages carry a word or sentence of love rather than the full phrase. */
export const SHARE_TEXT =
  'I made something special for you 🌸 A flower that says I Love You, woven from words of love in over a thousand languages. Open your lily here ❤️'

export const canShareNatively = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function'

export type ShareResult = 'shared' | 'cancelled' | 'failed'

export async function shareNatively(url: string): Promise<ShareResult> {
  try {
    await navigator.share({ title: SHARE_TITLE, text: SHARE_TEXT, url })
    return 'shared'
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError' ? 'cancelled' : 'failed'
  }
}

export const whatsappUrl = (url: string) => `https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT}\n${url}`)}`

export async function copyLink(url: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(url)
    return true
  } catch {
    return false // The sheet then selects the link so it can be copied by hand.
  }
}
