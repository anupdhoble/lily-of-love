"""Subsets Noto fonts to exactly the characters in the dataset -> public/fonts/*.woff2 + src/data/fonts.json
usage: python3 scripts/data/build-fonts.py <cache dir>     (pip install fonttools brotli)"""
import json, sys, urllib.request
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
ROOT = Path(__file__).resolve().parents[2]; CACHE = Path(sys.argv[1]); CACHE.mkdir(exist_ok=True, parents=True)
BASE = 'https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts'
CJK = 'https://raw.githubusercontent.com/notofonts/noto-cjk/main/Serif/SubsetOTF'
n = lambda fam, w='Medium', d='hinted': f'{BASE}/{fam}/{d}/ttf/{fam}-{w}.ttf'
FONTS = [  # first font that covers a character wins
    ('latin', n('NotoSerif', 'MediumItalic')), ('latin-fallback', n('NotoSans', 'Italic')),
    ('devanagari', n('NotoSerifDevanagari')), ('bengali', n('NotoSerifBengali')), ('gurmukhi', n('NotoSerifGurmukhi')),
    ('gujarati', n('NotoSerifGujarati')), ('oriya', n('NotoSerifOriya')), ('tamil', n('NotoSerifTamil')),
    ('telugu', n('NotoSerifTelugu')), ('kannada', n('NotoSerifKannada')), ('malayalam', n('NotoSerifMalayalam')),
    ('sinhala', n('NotoSerifSinhala')), ('arabic', n('NotoNaskhArabic')), ('hebrew', n('NotoSerifHebrew')),
    ('syriac', n('NotoSansSyriacEastern', 'Regular')), ('limbu', n('NotoSansLimbu', 'Regular')), ('armenian', n('NotoSerifArmenian')), ('georgian', n('NotoSerifGeorgian')),
    ('ethiopic', n('NotoSerifEthiopic')), ('thai', n('NotoSerifThai')), ('lao', n('NotoSerifLao')),
    ('khmer', n('NotoSerifKhmer')), ('myanmar', n('NotoSerifMyanmar')), ('tibetan', n('NotoSerifTibetan')),
    ('cherokee', n('NotoSansCherokee')), ('aboriginal', n('NotoSansCanadianAboriginal')), ('gothic', n('NotoSansGothic', 'Regular')),
    ('coptic', n('NotoSansCoptic', 'Regular')), ('newa', n('NotoSansNewa', 'Regular')), ('tifinagh', n('NotoSansTifinagh', 'Regular')),
    ('sylheti', n('NotoSansSylotiNagri', 'Regular')),
    ('jp', f'{CJK}/JP/NotoSerifJP-Medium.otf'), ('kr', f'{CJK}/KR/NotoSerifKR-Medium.otf'), ('sc', f'{CJK}/SC/NotoSerifSC-Medium.otf'), ('tc', f'{CJK}/TC/NotoSerifTC-Medium.otf'),
    ('symbols', n('NotoSansSymbols2', 'Regular')), ('math', n('NotoSansMath', 'Regular')),
]
text = ''.join(e[3] for e in json.loads((ROOT/'src/data/translations.json').read_text())['entries'])
left = {ord(c) for c in text} - {32, 10}; common = {32, 0x200c, 0x200d, 0x25cc, *map(ord, '.,;:!?()«»“”‘’\'"-')}
out = []
for old in (ROOT/'public/fonts').glob('lily-*.woff2'): old.unlink()
for name, url in FONTS:
    if not left: break
    p = CACHE/url.rsplit('/', 1)[1]
    if not p.exists():
        try: p.write_bytes(urllib.request.urlopen(url, timeout=60).read())
        except Exception as e: print('skip', name, e); continue
    font = TTFont(p); cmap = set(font.getBestCmap()); own = left & cmap
    if not own: continue
    opt = subset.Options(flavor='woff2', layout_features=['*'], hinting=False, desubroutinize=True, notdef_outline=True)
    s = subset.Subsetter(opt); s.populate(unicodes=own | (common & cmap)); s.subset(font); font.flavor = 'woff2'
    f = ROOT/f'public/fonts/lily-{name}.woff2'; font.save(f)
    out.append([f'Lily {name}', f.name]); left -= own
    print(f'{name:16}{len(own):5} chars {f.stat().st_size/1024:7.1f} KB')
print('uncovered:', [hex(c) for c in sorted(left)])
(ROOT/'src/data/fonts.json').write_text(json.dumps(out))
