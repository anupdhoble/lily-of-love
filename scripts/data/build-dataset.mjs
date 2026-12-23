// Compiles data/sources/*.tsv into src/data/translations.json, validating every row.
// Add a language: append a row to data/sources/phrases.tsv, then `npm run data`.
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../../', import.meta.url)
const tsv = (name) => {
  const [head, ...rows] = readFileSync(new URL(`data/sources/${name}.tsv`, root), 'utf8').trimEnd().split('\n')
  const keys = head.split('\t')
  return rows.map((row, i) => {
    const cells = row.split('\t')
    if (cells.length !== keys.length) throw new Error(`${name}.tsv:${i + 2} has ${cells.length} cells, expected ${keys.length}`)
    return Object.fromEntries(keys.map((k, j) => [k, cells[j].trim()]))
  })
}

const glottocode = Object.fromEntries(tsv('glottocodes').map((r) => [r.iso, r.glottocode]))
const entries = []
const seen = new Set()
const languages = new Set()
const phraseLanguages = new Set()

// Tuple layout is documented in src/data/languages.ts
const add = (kind, langId, language, variety, text, source, credit = '') => {
  if (!language || !text) throw new Error(`Empty language or text: ${JSON.stringify({ language, text })}`)
  const normal = text.normalize('NFC')
  const key = [kind, langId, language, variety, normal].join('|')
  if (seen.has(key)) throw new Error(`Duplicate entry: ${key}`)
  seen.add(key)
  languages.add(langId)
  if (kind <= 1) phraseLanguages.add(langId)
  entries.push(credit ? [kind, language, variety, normal, source, credit] : [kind, language, variety, normal, source])
}

for (const r of tsv('phrases')) add(0, glottocode[r.iso] ?? r.iso, r.language, r.variety, r.text, r.origin)
for (const r of tsv('wiktionary')) add(0, r.glottocode, r.language, r.variety, r.text, 'wiktionary')
for (const r of tsv('koelle')) add(1, r.glottocode, r.language, 'as recorded in 1854', r.text, r.dataset)
for (const r of tsv('lexemes')) add(2, r.glottocode, r.language, '', r.text, r.dataset)
for (const r of tsv('verses'))
  add(3, r.glottocode || r.iso, r.language, r.variety, r.text, 'ebible', [r.edition, r.licence, r.holder].filter(Boolean).join(' · '))

const stats = {
  entries: entries.length,
  languages: languages.size,
  phrases: entries.filter((e) => e[0] <= 1).length,
  phraseLanguages: phraseLanguages.size,
  editorial: entries.filter((e) => e[4] === 'editorial').length,
}
if (stats.entries < 2000) throw new Error(`Only ${stats.entries} entries; the site promises 2,000+`)
writeFileSync(new URL('src/data/translations.json', root), JSON.stringify({ stats, entries }))
writeFileSync(new URL('src/data/stats.json', root), JSON.stringify(stats, null, 2) + '\n')
console.log(stats)
