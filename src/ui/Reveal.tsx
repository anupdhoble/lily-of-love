import { motion } from 'framer-motion'
import { FLOWERS, type FlowerId } from '../flowers'
import type { Dedication } from '../personalization/params'
import { rise, write } from './motion'

interface Props {
  flower: FlowerId
  dedication: Dedication
  onShare: () => void
  onPersonalize: () => void
  onLanguages: () => void
  /** Absent for the 2D flower, which has no scene to photograph. */
  onWallpaper?: () => void
}

export function Reveal({ dedication: { to, from }, flower, onShare, onPersonalize, onLanguages, onWallpaper }: Props) {
  return (
    <motion.section className="stage-text" aria-live="polite" initial="hidden" animate="show" exit="gone" transition={{ staggerChildren: 0.55 }}>
      <motion.h1 variants={write} className="name-text text-[clamp(2.9rem,8vmin,5rem)]">For {to || 'you'} <span className="align-[0.08em] text-[0.5em]">❤️</span></motion.h1>
      <motion.p variants={rise} className="mt-2 text-balance text-[clamp(1.2rem,2.6vmin+0.4rem,1.65rem)] italic leading-snug text-white/90">
        A thousand languages, one feeling.<br />And every petal whispers… I Love You.
      </motion.p>
      {from && <motion.p variants={rise} className="name-text mt-1 text-[1.75rem]">with love, {from}</motion.p>}
      <motion.div variants={rise} className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
        <button type="button" className="primary-button" onClick={onShare}>Share This {FLOWERS[flower].title} ❤️</button>
        <button type="button" className="glass-button" onClick={onPersonalize}>{to ? 'Create another' : 'Create your own'}</button>
      </motion.div>
      <motion.div variants={rise} className="mt-1 flex flex-wrap items-center justify-center">
        {onWallpaper && <button type="button" className="text-button" onClick={onWallpaper}>Save as wallpaper</button>}
        <button type="button" className="text-button" onClick={onLanguages}>Read what its petals say</button>
      </motion.div>
    </motion.section>
  )
}
