import type { FlowerId } from '../flowers'

export interface Dedication {
  to: string
  from: string
}

const MAX_NAME = 40

/** Collapses whitespace, drops control and bidi-override characters, and caps length by visible character. */
export function cleanName(raw: string | null | undefined): string {
  const text = (raw ?? '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069\ufeff]/gu, '')
    .trim()
  return Array.from(text).slice(0, MAX_NAME).join('').trim()
}

export function readDedication(search: string): Dedication {
  const params = new URLSearchParams(search)
  return { to: cleanName(params.get('to')), from: cleanName(params.get('from')) }
}

/** Builds e.g. https://anup.github.io/lily-of-love/lotus?to=Priya&from=Anup */
export function flowerUrl(flower: FlowerId, { to, from }: Dedication, origin = location.origin, base = import.meta.env.BASE_URL): string {
  const params = new URLSearchParams()
  if (to) params.set('to', to)
  if (from) params.set('from', from)
  const query = params.toString()
  return `${origin}${base}${flower}${query ? `?${query}` : ''}`
}
