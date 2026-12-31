import { useThree } from '@react-three/fiber'
import type { EffectComposer } from 'postprocessing'
import { useEffect, type RefObject } from 'react'
import { type PerspectiveCamera, Vector2 } from 'three'
import type { Snap } from '../wallpaper/wallpaper'
import { BLOOM_SECONDS, type BloomClock } from './bloom'
import { fitDistance, type Species } from './species'

interface Props {
  clock: RefObject<BloomClock>
  composer: RefObject<EffectComposer | null>
  species: Species
  snap: RefObject<Snap | null>
}

const nextFrame = () => new Promise(requestAnimationFrame)

/** Renders the scene once at any size, from the visitor's own angle and zoom, without disturbing the page. */
export function Snapshot({ clock, composer, species, snap }: Props) {
  const gl = useThree((s) => s.gl)
  const get = useThree((s) => s.get)
  useEffect(() => {
    snap.current = async ({ width, height, fill, shift }) => {
      // Let the last petals settle and the lettering finish first.
      while (clock.current.playing && clock.current.time < BLOOM_SECONDS) await nextFrame()
      const effects = composer.current
      if (!effects || gl.getContext().isContextLost()) throw new Error('The scene is not available')
      const camera = get().camera as PerspectiveCamera
      const before = { size: gl.getSize(new Vector2()), ratio: gl.getPixelRatio(), aspect: camera.aspect, position: camera.position.clone(), view: { ...camera.view! } }
      const image = document.createElement('canvas')
      image.width = width
      image.height = height
      // Everything until `finally` ends is one task, so the resized canvas is never painted on screen.
      try {
        const zoom = camera.position.length() / camera.userData.fit
        camera.aspect = width / height
        camera.position.setLength(fitDistance(species, camera, fill) * zoom)
        camera.setViewOffset(width, height, shift[0] * width, shift[1] * height, width, height)
        gl.setPixelRatio(1)
        effects.setSize(width, height, false)
        effects.render(0)
        image.getContext('2d')!.drawImage(gl.domElement, 0, 0)
      } finally {
        const { view } = before
        camera.aspect = before.aspect
        camera.position.copy(before.position)
        camera.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height)
        gl.setPixelRatio(before.ratio)
        effects.setSize(before.size.x, before.size.y, false)
        effects.render(0)
      }
      return image
    }
    return () => void (snap.current = null)
  }, [clock, composer, species, snap, gl, get])
  return null
}
