import { useEffect, useState } from 'react'
import { Kind, loadEntries } from '../data/languages'
import { FLOWERS, type FlowerId } from '../flowers'
import { loadTextFonts, TEXT_FONT } from '../data/textFonts'

interface Props {
  flower: FlowerId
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
const ring = (count: number, from = 0) => Array.from({ length: count }, (_, i) => from + (i * 360) / count)
/** Petal angles in drawing order, petal width, length of each petal, and gradient stops from heart to tip. */
const LOOK: Record<FlowerId, { angles: number[]; wide: number; long: (i: number) => number; stops: [number, string][] }> = {
  lily: { angles: [0, 120, 240, 60, 180, 300], wide: 1, long: () => 1, stops: [[0, '#a9b13f'], [0.16, '#f0a6b8'], [0.42, '#d61f5c'], [0.8, '#f58aae'], [1, '#ffe3ea']] },
  lotus: { angles: [...ring(8), ...ring(7, 20)], wide: 0.95, long: (i) => (i < 8 ? 1 : 0.76), stops: [[0, '#f0d060'], [0.25, '#e79bb0'], [0.6, '#dc4a7c'], [1, '#b3154f']] },
  sunflower: { angles: [...ring(14), ...ring(14, 12.86)], wide: 0.44, long: (i) => (i < 14 ? 1 : 0.9), stops: [[0, '#7a2a04'], [0.45, '#c8650a'], [0.75, '#e08c12'], [1, '#f6b936']] },
}

/** Vector flower for devices without WebGL 2. Its phrases also run along the petals. */
export function FlowerFallback({ flower, blooming, onReady, onBloomed }: Props) {
  const { angles, wide, long, stops } = LOOK[flower]
  const petals = angles.length
  const [lines, setLines] = useState<string[]>([])
  useEffect(() => {
    let live = true
    Promise.all([loadEntries(), loadTextFonts()])
      .then(([entries]) => {
        if (!live) return
        const phrases = entries.filter((e) => e.kind === Kind.Phrase).map((e) => e.text)
        const count = petals * LINES
        setLines(Array.from({ length: count }, (_, i) => phrases.filter((_, j) => j % count === i).concat(phrases.slice(i * 3, i * 3 + 9)).join('  ')))
      })
      .catch(console.error)
      .finally(() => live && onReady())
    return () => void (live = false)
  }, [onReady, petals])
  useEffect(() => {
    if (!blooming) return
    const timer = setTimeout(onBloomed, 3600)
    return () => clearTimeout(timer)
  }, [blooming, onBloomed])

  return (
    <div className="fallback" data-blooming={blooming} role="img" aria-label={`${FLOWERS[flower].title} whose petals are covered in the words I love you in many languages`}>
      <svg viewBox="-250 -250 500 560">
        <defs>
          <radialGradient id="petal" gradientUnits="userSpaceOnUse" cx="0" cy="-20" r="215">
            {stops.map(([offset, color]) => <stop key={offset} offset={offset} stopColor={color} />)}
          </radialGradient>
          {Array.from({ length: LINES }, (_, i) => <path key={i} id={`vein-${i}`} d={vein(i)} />)}
          <clipPath id="petal-clip"><path d={PETAL} /></clipPath>
        </defs>
        <path d="M 0 0 C 6 120, -14 200, 8 320" stroke="#3f6a35" strokeWidth="9" fill="none" />
        {angles.map((angle, p) => (
          <g key={angle} transform={`rotate(${angle}) scale(${wide} ${long(p)})`}>
            <g className="fallback-petal" style={{ '--from': `${-angle + (angle > 180 ? 360 : 0)}deg`, transitionDelay: `${(p * 1.1) / petals}s` } as React.CSSProperties}>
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
          {flower === 'sunflower' && Array.from({ length: 260 }, (_, i) => (
            <circle key={i} cx={Math.sqrt(i) * 4.4 * Math.cos(i * 2.39996)} cy={Math.sqrt(i) * 4.4 * Math.sin(i * 2.39996)} r="3.4" fill={i > 190 ? '#c9720f' : i > 60 ? '#4a1f08' : '#7d6a1f'} />
          ))}
          {flower !== 'sunflower' && (flower === 'lily' ? ring(6, 15) : ring(22, 4)).map((a) => (
            <g key={a} transform={`rotate(${a})`}>
              <path d={flower === 'lily' ? 'M 0 0 Q 5 -40 0 -78' : 'M 0 0 Q 3 -24 0 -44'} stroke={flower === 'lily' ? '#e6e0a6' : '#f5b52e'} strokeWidth="2.500" fill="none" />
              {flower === 'lily' && <ellipse cy="-80" rx="11" ry="3.800" fill="#8a3410" />}
            </g>
          ))}
          {flower !== 'sunflower' && <circle r={flower === 'lily' ? 6 : 22} fill="#c9cf72" />}
        </g>
      </svg>
    </div>
  )
}
