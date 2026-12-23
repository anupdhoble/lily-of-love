import { useState, type FormEvent } from 'react'
import { cleanName, type Dedication } from '../personalization/params'
import { Dialog } from './Dialog'

interface Props {
  initial: Dedication
  onCreate: (dedication: Dedication) => void
  onClose: () => void
}

export function LilyForm({ initial, onCreate, onClose }: Props) {
  const [to, setTo] = useState(initial.to)
  const [from, setFrom] = useState(initial.from)
  const [missing, setMissing] = useState(false)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const dedication = { to: cleanName(to), from: cleanName(from) }
    if (!dedication.to) return setMissing(true)
    onCreate(dedication)
  }

  return (
    <Dialog title="Create your lily" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <h2 className="font-script text-5xl leading-tight text-blush">Who is it for?</h2>
        <p className="mt-1 text-lg text-white/75">Their name will be written beneath the flower.</p>
        <label className="mt-7 block">
          <span className="text-base text-white/75">Your loved one’s name</span>
          <input
            className="field" value={to} maxLength={60} autoFocus autoComplete="off" enterKeyHint="next" placeholder="Priya" required
            aria-invalid={missing} aria-describedby={missing ? 'to-error' : undefined}
            onChange={(e) => (setTo(e.target.value), setMissing(false))}
          />
        </label>
        {missing && <p id="to-error" role="alert" className="mt-2 text-base text-rose-300">Enter a name so the lily knows who it belongs to.</p>}
        <label className="mt-5 block">
          <span className="text-base text-white/75">Your name (optional)</span>
          <input className="field" value={from} maxLength={60} autoComplete="given-name" enterKeyHint="go" placeholder="Anup" onChange={(e) => setFrom(e.target.value)} />
        </label>
        <button className="primary-button mt-8 w-full">Create Your Lily</button>
      </form>
    </Dialog>
  )
}
