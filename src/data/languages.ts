import stats from './stats.json'

/** What a dataset entry actually is. The UI always labels these honestly. */
export const enum Kind {
  /** The sentence "I love you" in current or documented use. */
  Phrase = 0,
  /** "I love thee", as transcribed in S. W. Koelle's Polyglotta Africana (1854). */
  Historic = 1,
  /** The word for "love" (usually the verb) from a published wordlist. */
  Word = 2,
  /** The sentence "We love because he first loved us" from a published translation. */
  Sentence = 3,
}

export interface LoveEntry {
  kind: Kind
  language: string
  /** Dialect, script, register or speaker, when the text is one variant among several. */
  variety: string
  text: string
  source: string
  /** Edition, licence and rights holder, for quoted translations. */
  credit: string
}

export const KIND_LABEL: Record<Kind, string> = {
  [Kind.Phrase]: 'I love you',
  [Kind.Historic]: 'I love thee, 1854',
  [Kind.Word]: 'the word “love”',
  [Kind.Sentence]: 'a sentence about love',
}

export const SOURCE_LABEL: Record<string, string> = {
  list: 'Open-source phrase lists, reviewed',
  editorial: 'Added in editorial review',
  wiktionary: 'Wiktionary contributors, “I love you” (CC BY-SA 4.0)',
  polyglottaafricana: 'Koelle, Polyglotta Africana (1854), via Lexibank',
  ebible: 'eBible corpus, 1 John 4:19',
}
export const sourceLabel = (source: string) => SOURCE_LABEL[source] ?? `Lexibank: ${source}`

export { stats }

type Row = [Kind, string, string, string, string, string?]
let cache: Promise<LoveEntry[]> | undefined

/** Loaded on demand so the first paint never waits for the dataset. */
export function loadEntries(): Promise<LoveEntry[]> {
  cache ??= import('./translations.json').then(({ default: data }) =>
    (data.entries as unknown as Row[]).map(([kind, language, variety, text, source, credit = '']) => ({
      kind, language, variety, text, source, credit,
    })),
  )
  return cache
}
