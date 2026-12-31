import { describe, expect, it } from 'vitest'
import data from './data/translations.json'
import stats from './data/stats.json'
import { cleanName, flowerUrl, readDedication } from './personalization/params'
import { FLOWER_IDS, flowerFromPath, FLOWERS } from './flowers'
import { shareText, whatsappUrl } from './sharing/share'
import { createPetalGeometry, updatePetalGeometry } from './three/petalGeometry'
import { SPECIES } from './three/species'
import { wallpaperSize } from './wallpaper/wallpaper'
import { dealEntries, toRuns } from './three/textTexture'
import type { LoveEntry } from './data/languages'

const url = (to: string, from = '') => flowerUrl('lily', { to, from }, 'https://anup.github.io', '/lily-of-love/')

describe('personal links', () => {
  it('matches the documented shape', () => {
    expect(url('Priya', 'Anup')).toBe('https://anup.github.io/lily-of-love/lily?to=Priya&from=Anup')
    expect(url('')).toBe('https://anup.github.io/lily-of-love/lily')
  })
  it.each(['Priya', 'प्रिया', 'Zoë & Łukasz', 'O’Brien + 1', '小愛 ❤️', 'a=b?c#d%20', '<b>x</b>'])('round-trips %s', (name) => {
    expect(readDedication(new URL(url(name, name)).search)).toEqual({ to: name, from: name })
  })
  it('cleans hostile or sloppy names', () => {
    expect(cleanName('  Priya \n  Sharma ')).toBe('Priya Sharma')
    expect(cleanName('a\u202eb\u0000c')).toBe('abc')
    expect(Array.from(cleanName('🌸'.repeat(90)))).toHaveLength(40)
    expect(cleanName(null)).toBe('')
  })
  it.each(FLOWER_IDS)('remembers that the gift is a %s', (id) => {
    const link = new URL(flowerUrl(id, { to: 'Priya', from: '' }, 'https://x.io', '/lily-of-love/'))
    expect(flowerFromPath(link.pathname)).toBe(id)
    expect(flowerFromPath(`${link.pathname}/`)).toBe(id)
  })
  it('treats the home page and unknown paths as a lily', () => {
    expect(flowerFromPath('/lily-of-love/')).toBe('lily')
    expect(flowerFromPath('/lily-of-love/rose')).toBe('lily')
  })
  it('puts the message and full link in WhatsApp', () => {
    expect(new URL(whatsappUrl(FLOWERS.lotus, url('Priya', 'Anup'))).searchParams.get('text')).toBe(`${shareText(FLOWERS.lotus)}\n${url('Priya', 'Anup')}`)
  })
})

describe('dataset', () => {
  it('backs every number the site shows', () => {
    expect(stats.entries).toBe(data.entries.length)
    expect(stats.entries).toBeGreaterThanOrEqual(2000)
    expect(stats.languages).toBeGreaterThan(1000)
  })
  it('names a language and a source for every entry, and a licence for every quotation', () => {
    for (const [kind, language, , text, source, credit] of data.entries as unknown as [number, string, string, string, string, string?][]) {
      expect(language && text && source).toBeTruthy()
      expect(text).not.toMatch(/\ufffd|[\ue000-\uf8ff]/)
      if (kind === 3) expect(credit).toBeTruthy()
    }
  })
})

describe('type setting', () => {
  it('deals every entry to exactly one petal', () => {
    const entries = Array.from({ length: 100 }, (_, i) => ({ text: String(i) }) as LoveEntry)
    expect(dealEntries(entries, 6).flat()).toHaveLength(100)
  })
  it('keeps words whole and lays right-to-left text in reading order', () => {
    expect(toRuns('Je t’aime')).toEqual(['Je', 't’aime'])
    expect(toRuns('دوستت دارم')).toEqual(['دارم', 'دوستت'])
  })
})

describe('petal geometry', () => {
  const reach = (p: Float32Array) => Math.max(...Array.from({ length: p.length / 3 }, (_, i) => Math.hypot(p[i * 3], p[i * 3 + 2])))
  it.each(FLOWER_IDS)('every %s petal opens from a bud without breaking', (id) => {
   for (const spec of SPECIES[id].petals) {
    const g = createPetalGeometry(spec)
    const position = g.attributes.position.array as Float32Array
    expect(reach(position)).toBeLessThan(0.95)
    for (const open of [0.25, 0.5, 0.75, 1]) {
      updatePetalGeometry(g, spec, open)
      expect(position.every(Number.isFinite)).toBe(true)
      expect((g.attributes.normal.array as Float32Array).every(Number.isFinite)).toBe(true)
    }
    expect(reach(position)).toBeGreaterThan(id === 'lotus' ? 0.9 : 1.6)
   }
  })
})

describe('wallpaper', () => {
  const pc = { width: 1920, height: 1080, ratio: 1, touch: false, light: false }
  it('matches the visitor’s own phone screen, whichever way it is held', () => {
    const phone = { width: 393, height: 852, ratio: 3, touch: true, light: true }
    expect(wallpaperSize('phone', phone)).toEqual([1179, 2556])
    expect(wallpaperSize('phone', { ...phone, width: 852, height: 393 })).toEqual([1179, 2556])
  })
  it('uses standard sizes when made for another device', () => {
    expect(wallpaperSize('phone', pc)).toEqual([1440, 3120])
    expect(wallpaperSize('desktop', pc)).toEqual([3840, 2160])
    expect(wallpaperSize('desktop', { ...pc, light: true })).toEqual([2560, 1440])
  })
})
