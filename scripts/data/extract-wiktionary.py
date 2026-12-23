"""Imports accepted translations from Wiktionary's "I love you" entry -> data/sources/wiktionary.tsv
usage: python3 scripts/data/extract-wiktionary.py <raw wikitext> <linguameta.tsv>
Skips the "to be checked" table and every {{t-check}} item."""
import csv, re, sys, unicodedata
from pathlib import Path
SRC = Path(__file__).resolve().parents[2] / 'data/sources'
rows = lambda p: list(csv.DictReader(open(p, encoding='utf8'), delimiter='\t', quoting=csv.QUOTE_NONE))
meta = {}
for r in rows(sys.argv[2]):
    meta.setdefault(r['bcp_47_code'], r); meta.setdefault(r['iso_639_3_code'], r)
phrases = rows(SRC/'phrases.tsv')
# Same language under another heading, so it is not counted twice.
ALIAS = {'norwegian (bokmål)': 'norwegian', 'norwegian (nynorsk)': 'norwegian', 'mongolian (cyrillic)': 'mongolian', 'northern kurdish': 'kurmanji kurdish',
         'sinhalese': 'sinhala', 'slovene': 'slovenian', 'serbo-croatian (cyrillic)': 'serbian', 'serbo-croatian (latin)': 'croatian',
         'iranian persian': 'persian', 'german low german': 'low german', 'old tupi': 'tupinambá', 'sotho': 'southern sotho'}
# Reviewed out: text our fonts can't draw (Hakka 𠊎), family (not romantic) love, "I like you", bare verbs, misspellings and misfiled entries.
FAMILY = re.compile(r'child|sibling|friend|father|mother|I like you|impersonal|humorous')
SKIP = {'thương', 'yêu', 'ich mag dich', 'tlazohtla', 'jeg er glad i deg', 'eg er glad i deg', 'ke a go rata', 'مەن سئىزنئى سئۆيئىمەن', 'saya cintakan mu',
        'saya sayangkan mu', 'アイ・ラブ・ユー', 'Ahuru m gi na anya', 'afulu m gi na anya', 'Мин эйигин таптыыбын', 'मलाई तिमी मन पर्छ',
        'ನಾನು ನಿನ್ನನ್ನು ಇಷ್ಟಪಟ್ಟಿರುವೆ', '좋아해요', '𠊎愛你', 'Yr wyf i yn dy garu di chwi', 'saya cinta kamu'}
glotto = {r['iso']: r['glottocode'] for r in rows(SRC/'glottocodes.tsv')}
known = {r['language'].lower(): glotto.get(r['iso'], r['iso']) for r in phrases}
fold = lambda s: re.sub(r'[\W_ʼʻˈ]', '', ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c) or not ('\u0300' <= c <= '\u036f' or '\u0591' <= c <= '\u05c7' or '\u064b' <= c <= '\u0652'))).lower()
seen = {(known[r['language'].lower()], fold(r['text'])) for r in phrases}
out, parent, table = [], '', None
for line in open(sys.argv[1], encoding='utf8'):
    if m := re.match(r'\{\{trans-top\|(affirmation[^}|]*)', line): table = m[1]
    elif line.startswith('{{trans-bottom'): table = None
    m = re.match(r'\*(:*)\s*([^:{]+):\s*(.*)', line)
    if not table or not m: continue
    if not m[1]: parent = m[2].strip()
    name = m[2].strip()
    if m[1] and re.fullmatch(r'(Cyrillic|Latin|Roman|Arabic|Traditional|Simplified|Old|Middle|Ancient|Northern|Southern|Central|Eastern|Western|Tosk|Gheg|Bokmål|Nynorsk|Hebrew|Devanagari|Gurmukhi|Shahmukhi)( script)?', name): name = f'{parent} ({name})'
    pending, last, leading = '', None, m[3].lstrip().startswith(('{{q', '{{i|'))
    for kind, body in re.findall(r'\{\{(t\+?|t-check|t-needed|q|qualifier|qual|i)\|((?:[^{}]|\{\{[^{}]*\}\})*)\}\}', m[3]):
        parts = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', body).split('|')
        if kind in ('q', 'qualifier', 'qual', 'i'):
            note = re.sub(r"''+|\{\{[^}]*\}\}", '', ', '.join(p for p in parts if '=' not in p)).strip()
            if leading: pending = note
            elif last is not None and not last[3]: last[3] = note
            continue
        if kind not in ('t', 't+') or len(parts) < 2: last = None; continue
        code, text = parts[0], parts[1].strip(' \u200b\u200c').replace('\u200b', '')
        if not text or re.search(r'[{}<>=@\[\]]|Side|\(', text) or code == 'ase': last = None; continue
        text = unicodedata.normalize('NFC', re.sub('\u0301', '', unicodedata.normalize('NFD', text)) if re.search('[а-я]', text, re.I) else text)
        lang = known.get(ALIAS.get(name.lower(), name.lower())) or (meta.get(code) or {}).get('glottocode') or code
        if (lang, fold(text)) in seen: last = None; continue
        seen.add((lang, fold(text)))
        if text in SKIP: last = None; continue
        last = [lang, name, text, pending if leading else '']
        out.append(last)
out = [o for o in out if not FAMILY.search(o[3])]
with open(SRC/'wiktionary.tsv', 'w', encoding='utf8') as f:
    f.write('glottocode\tlanguage\tvariety\ttext\n' + ''.join(f'{g}\t{n}\t{v}\t{t}\n' for g, n, t, v in sorted(out)))
print(len(out), 'new phrases;', len({o[0] for o in out} - set(known.values())), 'new languages')
