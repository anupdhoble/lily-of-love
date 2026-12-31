import { AnimatePresence, MotionConfig } from 'framer-motion'
import { Component, lazy, Suspense, useCallback, useRef, useState, type ReactNode } from 'react'
import { useMusic } from './audio/useMusic'
import { FlowerFallback } from './fallback/FlowerFallback'
import { flowerFromPath, type FlowerId } from './flowers'
import { flowerUrl, readDedication, type Dedication } from './personalization/params'
import { pickQuality, supportsWebGL } from './three/quality'
import { Intro } from './ui/Intro'
import { LanguagesPanel } from './ui/LanguagesPanel'
import { FlowerForm } from './ui/FlowerForm'
import { Reveal } from './ui/Reveal'
import { ShareSheet } from './ui/ShareSheet'
import { SoundToggle } from './ui/SoundToggle'
import { WallpaperSheet } from './ui/WallpaperSheet'
import type { Snap } from './wallpaper/wallpaper'

const Scene = lazy(() => import('./three/Scene'))

/** 'folding' closes an open flower before the next one grows. */
type Phase = 'bud' | 'folding' | 'blooming' | 'bloomed'
type Panel = 'form' | 'share' | 'languages' | 'wallpaper' | null

export default function App() {
  const [dedication, setDedication] = useState(() => readDedication(location.search))
  const [flower, setFlower] = useState(() => flowerFromPath(location.pathname))
  const [phase, setPhase] = useState<Phase>('bud')
  const [panel, setPanel] = useState<Panel>(null)
  const [ready, setReady] = useState(false)
  const [use3d, setUse3d] = useState(supportsWebGL)
  const [quality] = useState(pickQuality)
  const snap = useRef<Snap>(null)
  const music = useMusic()

  const onReady = useCallback(() => setReady(true), [])
  const onBloomed = useCallback(() => setPhase((p) => (p === 'blooming' ? 'bloomed' : p)), [])
  const toFallback = useCallback(() => setUse3d(false), [])
  const close = useCallback(() => setPanel(null), [])

  const bloom = () => {
    music.start()
    setPhase('blooming')
  }

  const changeFlower = (next: FlowerId) => {
    if (next === flower) return
    // The new petals need their own lettering before they can bloom.
    setReady(false)
    setFlower(next)
  }
  const choose = (next: FlowerId) => {
    changeFlower(next)
    history.replaceState(null, '', flowerUrl(next, dedication))
  }

  const create = (next: Dedication, nextFlower: FlowerId) => {
    setPanel(null)
    history.replaceState(null, '', flowerUrl(nextFlower, next))
    music.start()
    // Fold back into a bud first, so a new name always gets its own bloom.
    const wasOpen = phase !== 'bud'
    setPhase('folding')
    setTimeout(() => {
      setDedication(next)
      changeFlower(nextFlower)
      setPhase('blooming')
    }, wasOpen ? 1700 : 350)
  }

  const blooming = (phase === 'blooming' || phase === 'bloomed') && ready
  const fallback = <FlowerFallback key={flower} flower={flower} blooming={blooming} onReady={onReady} onBloomed={onBloomed} />

  return (
    <MotionConfig reducedMotion="user">
      <main data-phase={phase} data-renderer={use3d ? '3d' : '2d'}>
        <div className="stage">
          {use3d ? (
            <SceneBoundary onError={toFallback} fallback={null}>
              <Suspense fallback={null}>
                <Scene flower={flower} quality={quality} blooming={blooming} onReady={onReady} onBloomed={onBloomed} onLost={toFallback} snap={snap} />
              </Suspense>
            </SceneBoundary>
          ) : fallback}
        </div>
        <SoundToggle on={music.wanted} onToggle={music.toggle} />
        <AnimatePresence mode="wait">
          {phase === 'bud' && <Intro key="intro" dedication={dedication} flower={flower} ready={ready} onFlower={choose} onBloom={bloom} onPersonalize={() => setPanel('form')} />}
          {phase === 'bloomed' && (
            <Reveal key="reveal" flower={flower} dedication={dedication} onShare={() => setPanel('share')} onPersonalize={() => setPanel('form')} onLanguages={() => setPanel('languages')} onWallpaper={use3d ? () => setPanel('wallpaper') : undefined} />
          )}
        </AnimatePresence>
        {panel === 'form' && <FlowerForm flower={flower} initial={phase === 'bloomed' && dedication.to ? { to: '', from: '' } : dedication} onCreate={create} onClose={close} />}
        {panel === 'share' && <ShareSheet flower={flower} dedication={dedication} onClose={close} />}
        {panel === 'wallpaper' && use3d && <WallpaperSheet flower={flower} dedication={dedication} light={quality.tier === 'low'} snap={snap} onClose={close} />}
        {panel === 'languages' && <LanguagesPanel onClose={close} />}
      </main>
    </MotionConfig>
  )
}

/** Any failure in the 3D scene falls back to the vector flower. */
class SceneBoundary extends Component<{ onError: () => void; fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  componentDidCatch(error: unknown) {
    console.error('3D scene failed, showing the 2D flower', error)
    this.props.onError()
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
