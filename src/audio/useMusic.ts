import { useCallback, useEffect, useRef, useState } from 'react'
import { Music } from './music'

const KEY = 'lily-sound'
const remembered = () => {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

/** `wanted` is the visitor's choice. Nothing plays until start() runs inside a tap or click. */
export function useMusic() {
  const music = useRef<Music>(null)
  const started = useRef(false)
  const [wanted, setWanted] = useState(remembered)

  const run = useCallback((on: boolean) => {
    if (on) (music.current ??= new Music()).play().catch(() => {})
    else music.current?.pause()
  }, [])

  const start = useCallback(() => {
    started.current = true
    run(wanted)
  }, [run, wanted])

  const toggle = useCallback(() => {
    const on = !wanted
    setWanted(on)
    try {
      localStorage.setItem(KEY, on ? 'on' : 'off')
    } catch { /* private mode: the choice just isn't remembered */ }
    if (started.current) run(on)
  }, [run, wanted])

  useEffect(() => {
    const onVisibility = () => started.current && run(!document.hidden && wanted)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [run, wanted])
  useEffect(() => () => music.current?.pause(), [])

  return { wanted, toggle, start }
}
