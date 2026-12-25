import { FLOWER_IDS, FLOWERS, type FlowerId } from '../flowers'

const fan = (count: number, path: string, fill: string, from = 0, to = 360) =>
  Array.from({ length: count }, (_, i) => (
    <path key={`${fill}${i}`} d={path} fill={fill} transform={`rotate(${from + (i * (to - from)) / (to - from === 360 ? count : count - 1)})`} />
  ))

const ICONS: Record<FlowerId, React.ReactNode> = {
  lily: (
    <>
      {fan(3, 'M0 0C-7-6-7-15 0-22 7-15 7-6 0 0Z', '#f47fa9', 60)}
      {fan(3, 'M0 0C-8-6-8-15 0-22 8-15 8-6 0 0Z', '#ffc7d6')}
      <circle r="3" fill="#e8d36a" />
    </>
  ),
  lotus: (
    <g transform="translate(0 9)">
      {fan(6, 'M0 0C-8-7-8-18 0-26 8-18 8-7 0 0Z', '#ee7fa6', -84, 84)}
      {fan(5, 'M0 0C-7-7-7-15 0-22 7-15 7-7 0 0Z', '#ffc7d6', -52, 52)}
    </g>
  ),
  sunflower: (
    <>
      {fan(14, 'M0 0C-4-8-4-16 0-23 4-16 4-8 0 0Z', '#f6b02c')}
      <circle r="8.5" fill="#5a2a0c" />
    </>
  ),
}

/** Radio group, so arrow keys move between flowers. */
export function FlowerPicker({ value, onChange, name }: { value: FlowerId; onChange: (flower: FlowerId) => void; name: string }) {
  return (
    <fieldset className="flower-picker">
      <legend className="sr-only">Choose a flower</legend>
      {FLOWER_IDS.map((id) => (
        <label key={id}>
          <input type="radio" name={name} className="sr-only" checked={value === id} onChange={() => onChange(id)} />
          <svg viewBox="-25 -25 50 50" aria-hidden="true">{ICONS[id]}</svg>
          {FLOWERS[id].title}
        </label>
      ))}
    </fieldset>
  )
}
