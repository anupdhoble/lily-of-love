"""Rebuilds data/sources/{koelle,lexemes,verses}.tsv from the upstream corpora.

usage: python3 scripts/data/extract.py <workdir>
<workdir> holds: lb/forms.csv, lb/languages.csv   (lexibank/lexibank-analysed, cldf/)
                 verses/<file>                    (BibleNLP/ebible corpus, canonical lines 30688-30690)
                 lic.tsv                          (BibleNLP/ebible metadata/licences.tsv)
                 lm.tsv                           (google-research/url-nlp linguameta.tsv)
Nothing here generates or guesses a translation: every row is copied from a cited source.
"""
import csv, os, re, sys, unicodedata
from pathlib import Path
W = Path(sys.argv[1]); OUT = Path(__file__).resolve().parents[2] / 'data/sources'
csv.field_size_limit(10**9)
rd = lambda p, d=',': csv.DictReader(open(W/p, encoding='utf8', newline=''), delimiter=d, quoting=csv.QUOTE_NONE if d == '\t' else csv.QUOTE_MINIMAL)
meta = {r['iso_639_3_code']: r for r in rd('lm.tsv', '\t')}

def write(name, head, rows):
    rows = sorted(rows)
    with open(OUT/name, 'w', encoding='utf8') as f:
        f.write('\n'.join('\t'.join(r) for r in [head, *rows]) + '\n')
    print(name, len(rows))

def first(v):
    """First variant only, editorial marks removed."""
    v = re.split(r'\s*(?:[;,~&|/]|\s=\s)\s*', re.sub(r'\([^)]*\)|\[[^\]]*\]', '', v).strip())[0]
    return re.sub(r'\s+', ' ', re.sub(r'[*?+^!"\d<>{}]|◦', '', v)).strip(' .·')

dupes = set()  # the same language and form reported by two datasets counts once
langs = {r['ID']: r for r in rd('lb/languages.csv')}
koelle, lex, seen = [], [], set()
for r in rd('lb/forms.csv'):
    if r['Parameter_ID'] not in ('love', 'loveaffection') or r['Language_ID'] in seen: continue
    l = langs[r['Language_ID']]
    if 'proto' in (l['Name'] + r['Language_ID']).lower() or not l['Glottocode']: continue
    keep_tones = re.search(r'[⁰¹²³⁴⁵]', r['Value'])
    t = first(r['Value'])
    if len(t.strip('-')) < 2 or len(t) > 40 or any(unicodedata.category(c) == 'Co' for c in t): continue
    seen.add(r['Language_ID'])
    key = (l['Glottocode'], l['Name'], unicodedata.normalize('NFC', t))
    if key in dupes: continue
    dupes.add(key)
    row = (l['Glottocode'], l['Name'], t, l['Family'] or l['Family_in_Data'], l['Dataset'])
    (koelle if l['Dataset'] == 'polyglottaafricana' else lex).append(row)
write('koelle.tsv', ('glottocode', 'language', 'text', 'family', 'dataset'), koelle)
write('lexemes.tsv', ('glottocode', 'language', 'text', 'family', 'dataset'), lex)

lic = {r['ID']: r for r in rd('lic.tsv', '\t')}
verses, have = [], set()
for f in sorted(os.listdir(W/'verses')):
    iso, ident = f.split('-', 1)
    L = open(W/'verses'/f, encoding='utf8').read().split('\n')
    l = lic.get(ident)
    if len(L) < 3 or not l or l['Licence Type'] in ('Unknown', ''): continue
    t = re.sub(r'\s+', ' ', L[1]).strip()
    if any(unicodedata.category(c) == 'Co' for c in t): continue  # private-use glyphs need the publisher's font
    if not 8 <= len(t) <= 260 or '<range>' in L[1] + L[2]: continue
    name = meta.get(iso, {}).get('english_name') or l['Language']
    dialect = l['Dialect'].strip()
    if dialect.lower() == name.lower(): dialect = ''
    # one edition per language, unless the source names a separate dialect or uses another script
    script = next((unicodedata.name(c, '?').split()[0] for c in t if c.isalpha()), '?')
    key = (iso, dialect.lower(), script)
    if key in have: continue
    have.add(key)
    licence = l['Licence Type'] + (' ' + l['Licence Version'] if l['Licence Version'] else '')
    verses.append((iso, meta.get(iso, {}).get('glottocode', ''), name, dialect, t, licence.strip(), ident, re.sub(r'\s+', ' ', l['Copyright Holder']).strip()))
write('verses.tsv', ('iso', 'glottocode', 'language', 'variety', 'text', 'licence', 'edition', 'holder'), verses)

need = {r['iso'] for r in csv.DictReader(open(OUT/'phrases.tsv', encoding='utf8'), delimiter='\t')}
write('glottocodes.tsv', ('iso', 'glottocode'), [(i, meta[i]['glottocode']) for i in need if i in meta and meta[i]['glottocode']])
print('no glottocode:', sorted(need - {i for i in meta if meta[i]['glottocode']}))
