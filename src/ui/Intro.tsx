import { motion } from 'framer-motion'
import { FLOWERS, type FlowerId } from '../flowers'
import type { Dedication } from '../personalization/params'
import { FlowerPicker } from './FlowerPicker'
import { rise } from './motion'

interface Props {
  dedication: Dedication
  flower: FlowerId
  ready: boolean
  onFlower: (flower: FlowerId) => void
  onBloom: () => void
  onPersonalize: () => void
}

export function Intro({ dedication: { to, from }, flower, ready, onFlower, onBloom, onPersonalize }: Props) {
  return (
    <motion.section className="stage-text" initial="hidden" animate="show" exit="gone" transition={{ staggerChildren: 0.18, delayChildren: 0.3 }}>
      {to && (
        <motion.p variants={rise} className="name-text mb-3 text-4xl sm:text-5xl">{from ? `${to}, a gift from ${from}` : `${to}, this is for you`}</motion.p>
      )}
      <motion.h1 variants={rise} className="mx-auto max-w-[17ch] text-balance text-[clamp(2rem,5.2vmin+0.6rem,3.6rem)] font-light leading-[1.08] text-white">
        A flower that speaks the language of love.
      </motion.h1>
      <motion.div variants={rise} className="mt-5 flex flex-col items-center gap-3">
        {/* A gift arrives as one flower; only makers get to choose. */}
        {!to && <FlowerPicker name="intro-flower" value={flower} onChange={onFlower} />}
        <button type="button" className="primary-button" onClick={onBloom} disabled={!ready} aria-busy={!ready}>
          {ready ? `Bloom My ${FLOWERS[flower].title} ${FLOWERS[flower].emoji}` : 'Gathering the words…'}
        </button>
        {!to && <button type="button" className="text-button" onClick={onPersonalize}>Write it for someone</button>}
      </motion.div>
    </motion.section>
  )
}
