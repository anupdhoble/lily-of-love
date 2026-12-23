import { AnimatePresence, MotionConfig } from 'framer-motion'
import { Component, lazy, Suspense, useCallback, useState, type ReactNode } from 'react'
import { useMusic } from './audio/useMusic'
import { LilyFallback } from './fallback/LilyFallback'
import { lilyUrl, readDedication, type Dedication } from './personalization/params'
import { pickQuality, supportsWebGL } from './three/quality'
import { Intro } from './ui/Intro'
import { LanguagesPanel } from './ui/LanguagesPanel'
import { LilyForm } from './ui/LilyForm'
import { Reveal } from './ui/Reveal'
import { ShareSheet } from './ui/ShareSheet'
import { SoundToggle } from './ui/SoundToggle'

const Scene = lazy(() => import('./three/Scene'))

type Phase = 'bud' | 'blooming' | 'bloomed'
type Panel = 'form' | 'share' | 'languages' | null

export default function App() {
  const [dedication, setDedication] = useState(() => readDedication(location.search))
  const [phase, setPhase] = useState<Phase>('bud')
  const [panel, setPanel] = useState<Panel>(null)
  const [ready, setReady] = useState(false)
  const [use3d, setUse3d] = useState(supportsWebGL)
  const [quality] = useState(pickQuality)
  const music = useMusic()

  const onReady = useCallback(() => setReady(true), [])
  const onBloomed = useCallback(() => setPhase((p) => (p === 'blooming' ? 'bloomed' : p)), [])
  const toFallback = useCallback(() => setUse3d(false), [])
  const close = useCallback(() => setPanel(null), [])

  const bloom = () => {
    music.start()
    setPhase('blooming')
  }

  const create = (next: Dedication) => {
    setDedication(next)
    setPanel(null)
    history.replaceState(null, '', lilyUrl(next))
    music.start()
    // Fold back into a bud first, so a new name always gets its own bloom.
    const wasOpen = phase !== 'bud'
    setPhase('bud')
    setTimeout(() => setPhase('blooming'), wasOpen ? 1700 : 350)
  }

  const blooming = phase !== 'bud'
  const fallback = <LilyFallback blooming={blooming} onReady={onReady} onBloomed={onBloomed} />

  return (
    <MotionConfig reducedMotion="user">
      <main data-phase={phase} data-renderer={use3d ? '3d' : '2d'}>
        <div className="stage">
          {use3d ? (
            <SceneBoundary onError={toFallback} fallback={null}>
              <Suspense fallback={null}>
                <Scene quality={quality} blooming={blooming && ready} onReady={onReady} onBloomed={onBloomed} onLost={toFallback} />
              </Suspense>
            </SceneBoundary>
          ) : fallback}
        </div>
        <SoundToggle on={music.wanted} onToggle={music.toggle} />
        <AnimatePresence mode="wait">
          {phase === 'bud' && <Intro key="intro" dedication={dedication} ready={ready} onBloom={bloom} onPersonalize={() => setPanel('form')} />}
          {phase === 'bloomed' && (
            <Reveal key="reveal" dedication={dedication} onShare={() => setPanel('share')} onPersonalize={() => setPanel('form')} onLanguages={() => setPanel('languages')} />
          )}
        </AnimatePresence>
        {panel === 'form' && <LilyForm initial={phase === 'bloomed' && dedication.to ? { to: '', from: '' } : dedication} onCreate={create} onClose={close} />}
        {panel === 'share' && <ShareSheet dedication={dedication} onClose={close} />}
        {panel === 'languages' && <LanguagesPanel onClose={close} />}
      </main>
    </MotionConfig>
  )
}

/** Any failure in the 3D scene falls back to the vector lily. */
class SceneBoundary extends Component<{ onError: () => void; fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  componentDidCatch(error: unknown) {
    console.error('3D scene failed, showing the 2D lily', error)
    this.props.onError()
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
