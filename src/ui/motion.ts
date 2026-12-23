import type { Variants } from 'framer-motion'

const ease = [0.22, 1, 0.36, 1] as const
export const rise: Variants = {
  hidden: { opacity: 0, y: 22, filter: 'blur(8px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 1.3, ease } },
  gone: { opacity: 0, y: -10, filter: 'blur(8px)', transition: { duration: 0.6, ease } },
}
/** Wipes left to right, as if the name were being written. */
export const write: Variants = {
  hidden: { opacity: 0, clipPath: 'inset(-40% 100% -40% -10%)' },
  show: { opacity: 1, clipPath: 'inset(-40% -10% -40% -10%)', transition: { duration: 2.2, ease: [0.45, 0, 0.25, 1], opacity: { duration: 0.3 } } },
  gone: { opacity: 0, transition: { duration: 0.5 } },
}
