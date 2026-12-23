import { useEffect, useState } from 'react'
import { Kind, loadEntries } from '../data/languages'
import { loadTextFonts, TEXT_FONT } from '../data/textFonts'

interface Props {
  blooming: boolean
  onReady: () => void
  onBloomed: () => void
}

const LINES = 9
/** Vein-like curves inside a petal that points up from the origin. */
const vein = (i: number) => {
  const s = (i / (LINES - 1)) * 2 - 1
  return `M ${s * 5} -22 C ${s * 52} -80, ${s * 62} -140, ${s * 14} -206`
}
const PETAL = 'M 0 0 C -16 -34, -62 -76, -50 -134 C -42 -172, -14 -200, 0 -226 C 14 -200, 42 -172, 50 -134 C 62 -76, 16 -34, 0 0 Z'
const ORDER = [0, 120, 240, 60, 180, 300]

/** Vector lily for devices without WebGL 2. Its phrases also run along the petals. */
export function LilyFallback({ blooming, onReady, onBloomed }: Props) {
  const [lines, setLines] = useState<string[]>([])
  useEffect(() => {
    let live = true
    Promise.all([loadEntries(), loadTextFonts()])
      .then(([entries]) => {
        if (!live) return
        const phrases = entries.filter((e) => e.kind === Kind.Phrase).map((e) => e.text)
        const count = ORDER.length * LINES
        setLines(Array.from({ length: count }, (_, i) => phrases.filter((_, j) => j % count === i).concat(phrases.slice(i * 3, i * 3 + 9)).join('  ')))
      })
      .catch(console.error)
      .finally(() => live && onReady())
    return () => void (live = false)
  }, [onReady])
  useEffect(() => {
    if (!blooming) return
    const timer = setTimeout(onBloomed, 3600)
    return () => clearTimeout(timer)
  }, [blooming, onBloomed])

  return (
    <div className="fallback" data-blooming={blooming} role="img" aria-label="A pink lily whose petals are covered in the words I love you in many languages">
      <svg viewBox="-250 -250 500 560">
        <defs>
          <radialGradient id="petal" gradientUnits="userSpaceOnUse" cx="0" cy="-20" r="215">
            <stop offset="0" stopColor="#a9b13f" /><stop offset=".16" stopColor="#f0a6b8" /><stop offset=".42" stopColor="#d61f5c" />
            <stop offset=".8" stopColor="#f58aae" /><stop offset="1" stopColor="#ffe3ea" />
          </radialGradient>
          {Array.from({ length: LINES }, (_, i) => <path key={i} id={`vein-${i}`} d={vein(i)} />)}
          <clipPath id="petal-clip"><path d={PETAL} /></clipPath>
        </defs>
        <path d="M 0 0 C 6 120, -14 200, 8 320" stroke="#3f6a35" strokeWidth="9" fill="none" />
        {ORDER.map((angle, p) => (
          <g key={angle} transform={`rotate(${angle})`}>
            <g className="fallback-petal" style={{ '--from': `${-angle + (angle > 180 ? 360 : 0)}deg`, transitionDelay: `${p * 0.18}s` } as React.CSSProperties}>
              <path d={PETAL} fill="url(#petal)" stroke="#fff3" strokeWidth=".6" />
              <g clipPath="url(#petal-clip)" className="fallback-text" fontFamily={TEXT_FONT}>
                {Array.from({ length: LINES }, (_, i) => (
                  <text key={i} fontSize={i % 2 ? 6 : 8.500} fill={i % 3 ? '#fff4f4' : '#ffd2b8'}>
                    <textPath href={`#vein-${i}`}>{lines[p * LINES + i]}</textPath>
                  </text>
                ))}
              </g>
            </g>
          </g>
        ))}
        <g className="fallback-heart">
          {[15, 75, 135, 195, 255, 315].map((a) => (
            <g key={a} transform={`rotate(${a})`}>
              <path d="M 0 0 Q 5 -40 0 -78" stroke="#e6e0a6" strokeWidth="2.500" fill="none" />
              <ellipse cy="-80" rx="11" ry="3.800" fill="#8a3410" />
            </g>
          ))}
          <circle r="6" fill="#c9cf72" />
        </g>
      </svg>
    </div>
  )
}
