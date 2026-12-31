import { useEffect, useRef, useState, type RefObject } from 'react'
import { FLOWERS, type FlowerId } from '../flowers'
import type { Dedication } from '../personalization/params'
import { paintWallpaper, saveFile, toFile, wallpaperName, wallpaperSize, type Device, type Snap } from '../wallpaper/wallpaper'
import { Dialog } from './Dialog'

interface Props {
  flower: FlowerId
  dedication: Dedication
  light: boolean
  snap: RefObject<Snap | null>
  onClose: () => void
}

const LABEL: Record<Device, string> = { phone: 'Phone', desktop: 'Windows' }
const HELP: Record<Device, string> = {
  phone: 'Saved. Open it in your photos and choose “Set as wallpaper”.',
  desktop: 'Saved. Right-click the picture in Downloads and choose “Set as desktop background”.',
}

export function WallpaperSheet({ flower, dedication, light, snap, onClose }: Props) {
  const [named, setNamed] = useState(!!dedication.to)
  const [busy, setBusy] = useState<Device | null>(null)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<File | null>(null)
  const [previews, setPreviews] = useState<Partial<Record<Device, string>>>({})
  const alive = useRef(true)
  const names = named ? dedication : null
  const sizes: Record<Device, [number, number]> = (() => {
    const info = { width: screen.width, height: screen.height, ratio: devicePixelRatio, touch: matchMedia('(pointer: coarse)').matches, light }
    return { phone: wallpaperSize('phone', info), desktop: wallpaperSize('desktop', info) }
  })()

  useEffect(() => {
    alive.current = true
    return () => void (alive.current = false)
  }, [])

  useEffect(() => {
    let live = true
    ;(async () => {
      for (const device of ['phone', 'desktop'] as const) {
        const [w, h] = sizes[device]
        const scale = 640 / Math.max(w, h)
        const image = await paintWallpaper(snap.current!, device, [Math.round(w * scale), Math.round(h * scale)], names)
        if (!live) return
        setPreviews((p) => ({ ...p, [device]: image.toDataURL('image/jpeg', 0.85) }))
      }
    })().catch((error) => console.error('No wallpaper preview', error))
    return () => void (live = false)
  }, [named, snap])

  const finish = async (file: File, device: Device | null) => {
    const result = await saveFile(file)
    if (!alive.current) return
    setPending(result === 'tap' ? file : null)
    setMessage(result === 'saved' && device ? HELP[device] : result === 'tap' ? 'Your wallpaper is ready.' : '')
  }

  const save = async (device: Device) => {
    setBusy(device)
    setMessage('')
    setPending(null)
    // Let the button repaint before the large render holds the page.
    await new Promise((done) => setTimeout(done, 60))
    try {
      const image = await paintWallpaper(snap.current!, device, sizes[device], names)
      await finish(await toFile(image, wallpaperName(flower, device, sizes[device])), device)
    } catch (error) {
      console.error('Could not make the wallpaper', error)
      if (alive.current) setMessage('This device couldn’t make the picture. Close other tabs and try again.')
    }
    if (alive.current) setBusy(null)
  }

  return (
    <Dialog title="Save as wallpaper" onClose={onClose}>
      <h2 className="font-script text-5xl leading-tight text-blush">Keep it close</h2>
      <p className="mt-3 text-lg leading-snug text-white/80">Save this {FLOWERS[flower].name} as a wallpaper, just as you turned it. To change the angle or zoom, close this and move the flower.</p>
      <div className="mt-5 flex items-end justify-center gap-4">
        {(['phone', 'desktop'] as const).map((device) => (
          <div key={device} className={`wallpaper-frame ${device === 'phone' ? 'h-44' : 'min-w-0 flex-1'}`} style={{ aspectRatio: sizes[device].join('/') }}>
            {previews[device] && <img src={previews[device]} alt={`${LABEL[device]} wallpaper preview`} />}
          </div>
        ))}
      </div>
      {dedication.to && (
        <label className="mt-4 flex min-h-11 cursor-pointer items-center justify-center gap-3 text-lg">
          <input type="checkbox" className="size-5 accent-magenta" checked={named} onChange={(e) => setNamed(e.target.checked)} />
          Include the names
        </label>
      )}
      <div className="mt-4 grid gap-3">
        {pending && <button type="button" className="primary-button" onClick={() => finish(pending, null)}>Save the picture</button>}
        {(['phone', 'desktop'] as const).map((device) => (
          <button key={device} type="button" className={device === 'phone' && !pending ? 'primary-button' : 'glass-button'} disabled={!!busy} onClick={() => save(device)}>
            {busy === device ? 'Preparing…' : `Download for ${LABEL[device]}`}
          </button>
        ))}
      </div>
      <p role="status" className="mt-3 min-h-6 text-base text-white/75">{message}</p>
    </Dialog>
  )
}
