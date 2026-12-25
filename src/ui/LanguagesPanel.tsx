import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Kind, KIND_LABEL, loadEntries, sourceLabel, stats, type LoveEntry } from '../data/languages'
import { loadTextFonts, TEXT_FONT } from '../data/textFonts'
import { Dialog } from './Dialog'

const PAGE = 60
const FILTERS: [string, Kind[]][] = [
  ['Everything', [Kind.Phrase, Kind.Historic, Kind.Word, Kind.Sentence]],
  ['I love you', [Kind.Phrase, Kind.Historic]],
  ['The word “love”', [Kind.Word]],
  ['Sentences', [Kind.Sentence]],
]
const n = (x: number) => x.toLocaleString('en')
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function LanguagesPanel({ onClose }: { onClose: () => void }) {
  const [entries, setEntries] = useState<LoveEntry[]>()
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState(0)
  const [shown, setShown] = useState(PAGE)
  const search = useDeferredValue(fold(query.trim()))

  useEffect(() => {
    loadTextFonts()
    loadEntries().then(setEntries, () => setFailed(true))
  }, [])

  const matches = useMemo(
    () => (entries ?? []).filter((e) => FILTERS[filter][1].includes(e.kind) && (!search || fold(`${e.language} ${e.variety} ${e.text}`).includes(search))),
    [entries, filter, search],
  )

  return (
    <Dialog title="The languages in this flower" onClose={onClose} wide>
      <h2 className="font-script text-5xl leading-tight text-blush">Every word on the petals</h2>
      <p className="mt-2 text-lg leading-relaxed text-white/80">
        {n(stats.entries)} entries from {n(stats.languages)} languages, copied from published sources apart from {n(stats.editorial)} added in editorial review. {n(stats.phrases)} of them, in{' '}
        {n(stats.phraseLanguages)} languages, say “I love you”. The rest are a language’s word for love, or its translation of “We love because he first loved us”.
      </p>
      <input type="search" className="field mt-5!" placeholder="Find a language" aria-label="Find a language" value={query} onChange={(e) => (setQuery(e.target.value), setShown(PAGE))} />
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by kind">
        {FILTERS.map(([label], i) => (
          <button key={label} type="button" aria-pressed={i === filter} className="chip" onClick={() => (setFilter(i), setShown(PAGE))}>{label}</button>
        ))}
      </div>
      {failed && <p role="alert" className="mt-6 text-lg">The list didn’t load. Check your connection and open this again.</p>}
      {entries && !matches.length && <p className="mt-6 text-lg text-white/75">No language matches “{query}”.</p>}
      <ul className="mt-5 divide-y divide-white/10">
        {matches.slice(0, shown).map((e, i) => (
          <li key={i} className="py-3">
            <p dir="auto" className="text-xl leading-snug text-white" style={{ fontFamily: TEXT_FONT }}>{e.text}</p>
            <p className="mt-1 text-base text-white/70">
              <span className="text-blush">{e.language}</span>
              {e.variety && `, ${e.variety}`}. {KIND_LABEL[e.kind]}. {sourceLabel(e.source)}{e.credit && ` (${e.credit})`}
            </p>
          </li>
        ))}
      </ul>
      {matches.length > shown && (
        <button type="button" className="glass-button mt-5 w-full" onClick={() => setShown(shown + PAGE * 3)}>Show more ({n(matches.length - shown)} left)</button>
      )}
    </Dialog>
  )
}
