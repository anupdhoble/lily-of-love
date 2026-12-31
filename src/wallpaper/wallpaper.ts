import type { FlowerId } from '../flowers'
import type { Dedication } from '../personalization/params'

export type Device = 'phone' | 'desktop'

export interface Shot {
  width: number
  height: number
  /** Share of the picture's width and height that the flower may fill. */
  fill: [number, number]
  /** Moves the flower left and up, as a share of the picture. */
  shift: [number, number]
}
export type Snap = (shot: Shot) => Promise<HTMLCanvasElement>

/** On a phone the lock-screen clock stays clear above the flower. On a desktop the icons keep the left side. */
const LAYOUT: Record<Device, Pick<Shot, 'fill' | 'shift'>> = {
  phone: { fill: [1, 0.6], shift: [0, 0] },
  desktop: { fill: [0.6, 0.86], shift: [-0.17, 0] },
}

export interface ScreenInfo {
  width: number
  height: number
  ratio: number
  touch: boolean
  /** Weaker devices get a smaller desktop picture. */
  light: boolean
}

/** A phone gets a picture of exactly its own screen. Anyone else gets a tall size that phones crop cleanly. */
export function wallpaperSize(device: Device, screen: ScreenInfo): [number, number] {
  if (device === 'desktop') return screen.light ? [2560, 1440] : [3840, 2160]
  const short = Math.min(screen.width, screen.height) * screen.ratio
  const long = Math.max(screen.width, screen.height) * screen.ratio
  if (!screen.touch || long / short < 1.6) return [1440, 3120]
  const scale = Math.min(1, 1440 / short)
  return [Math.round(short * scale), Math.round(long * scale)]
}

export const wallpaperName = (flower: FlowerId, device: Device, [w, h]: [number, number]) => `${flower}-of-love-${device}-${w}x${h}.jpg`

export async function paintWallpaper(snap: Snap, device: Device, [width, height]: [number, number], names: Dedication | null) {
  const image = await snap({ width, height, ...LAYOUT[device] })
  if (device === 'phone') sinkStem(image)
  if (names?.to) await writeNames(image, device, names)
  return image
}

/** Tall pictures can show where the stem ends, so the last stretch fades into midnight. */
function sinkStem(image: HTMLCanvasElement) {
  const ctx = image.getContext('2d')!
  const { width, height } = image
  const fade = ctx.createLinearGradient(0, height * 0.78, 0, height * 0.965)
  fade.addColorStop(0, 'rgb(11 4 22 / 0)')
  fade.addColorStop(0.6, 'rgb(11 4 22 / 0.6)')
  fade.addColorStop(1, 'rgb(11 4 22 / 1)')
  ctx.fillStyle = fade
  ctx.fillRect(0, height * 0.78, width, height * 0.22)
}

async function writeNames(image: HTMLCanvasElement, device: Device, { to, from }: Dedication) {
  const ctx = image.getContext('2d')!
  const { width, height } = image
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-script')
  const phone = device === 'phone'
  const x = width * (phone ? 0.5 : 0.23)
  const room = width * (phone ? 0.84 : 0.36)
  const lines = [
    { text: `For ${to}`, size: width * (phone ? 0.14 : 0.052), y: height * (phone ? 0.8 : 0.5) },
    ...(from ? [{ text: `with love, ${from}`, size: width * (phone ? 0.075 : 0.026), y: height * (phone ? 0.85 : 0.59) }] : []),
  ]
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const { text, size, y } of lines) {
    await document.fonts.load(`${size}px ${family}`, text)
    ctx.font = `${size}px ${family}`
    // Long names shrink to fit instead of running off the picture.
    ctx.font = `${size * Math.min(1, room / ctx.measureText(text).width)}px ${family}`
    ctx.shadowColor = 'rgb(255 80 140 / 0.6)'
    ctx.shadowBlur = size * 0.35
    ctx.fillStyle = '#ffc7d6'
    ctx.fillText(text, x, y)
  }
}

export const toFile = (image: HTMLCanvasElement, name: string) =>
  new Promise<File>((done, fail) =>
    image.toBlob((blob) => (blob ? done(new File([blob], name, { type: 'image/jpeg' })) : fail(new Error('Could not encode the picture'))), 'image/jpeg', 0.94),
  )

/** iPhones and iPads file ordinary downloads away from Photos; their share sheet has "Save Image". */
const isApplePhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/** 'tap' means the browser wants a fresh tap before it will open the share sheet. */
export async function saveFile(file: File): Promise<'saved' | 'shared' | 'cancelled' | 'tap'> {
  if (isApplePhone() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (error) {
      const { name } = error as DOMException
      if (name === 'AbortError') return 'cancelled'
      if (name === 'NotAllowedError') return 'tap'
    }
  }
  const url = URL.createObjectURL(file)
  const link = Object.assign(document.createElement('a'), { href: url, download: file.name })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return 'saved'
}
