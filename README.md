# Lily of Love 🌸

An interactive 3D flower (a lily, a lotus or a sunflower) whose petals are typeset from words of love in 1,476 languages. Someone enters a name, a bud opens, and the flower becomes a link they can send.

Built with React, TypeScript, Vite, Three.js (React Three Fiber, Drei), Framer Motion and Tailwind CSS. There is no backend.

## Run it

```bash
npm install
npm run dev
```

`npm test` runs the unit tests and `npm run build` type-checks and builds to `dist/`. Add `?render=2d` to any URL to see the version served to devices without WebGL 2.

## Deploy to GitHub Pages

1. Push this folder to the `main` branch of a GitHub repository.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push again, or run **Deploy to GitHub Pages** from the Actions tab.

The workflow reads the base path and origin from your Pages settings, so project pages, user pages and custom domains need no code change. To build for a subpath by hand:

```bash
BASE_PATH=/lily-of-love SITE_ORIGIN=https://you.github.io npm run build
```

Links look like `/lotus?to=Priya&from=Anup`, and the path picks the flower: `/lily`, `/lotus` or `/sunflower`. The build writes one page per flower (`lotus.html` answers `/lotus` with a 200), each with its own preview title and image, so refreshes and link previews work. `404.html` catches other paths.

Link previews show the same card for everyone. Crawlers don't run JavaScript, so putting the recipient's name in the preview would need a server.

## What is on the petals

No source we found has "I love you" in 2,000 languages, so nothing was invented to reach that number. Each of the 2,253 entries has a kind and a source, and the site shows both.

| Kind | Entries | Source |
|---|---|---|
| "I love you" | 238 | Open-source phrase lists, cross-checked and corrected. Rows marked `editorial` in `phrases.tsv` were added during review and have no list behind them |
| "I love you" | 249 | [Wiktionary](https://en.wiktionary.org/wiki/I_love_you) (CC BY-SA 4.0). Unchecked, family and "I like you" entries are left out |
| "I love thee", recorded in 1854 | 187 | S. W. Koelle, *Polyglotta Africana*, via Lexibank |
| The word for "love" | 697 | Published wordlists, via [Lexibank](https://github.com/lexibank/lexibank-analysed) (CC BY 4.0) |
| "We love because he first loved us" | 882 | Published translations of 1 John 4:19, via the [eBible corpus](https://github.com/BibleNLP/ebible) |

A native speaker has not reviewed every phrase. Corrections are welcome.

**Licences.** Many of the quoted translations are CC BY-NC-ND. They appear verbatim with their edition, licence and rights holder. Before any commercial use, delete those rows from `data/sources/verses.tsv`; the build stops if fewer than 2,000 entries remain, so lower that check too.

### Add a language

Append a row to `data/sources/phrases.tsv`, then:

```bash
npm run data
```

If the phrase uses characters the site hasn't needed before, rebuild the font subsets (needs `pip install fonttools brotli`):

```bash
python3 scripts/data/build-fonts.py .font-cache
```

## Where things live

| Path | What it does |
|---|---|
| `src/three/petalGeometry.ts` | Petal shape and the bud-to-bloom motion |
| `src/three/textTexture.ts` | Sets the words along the petal veins |
| `src/three/petalMaterial.ts` | Petal colour, veins, freckles, glow and inlaid lettering |
| `src/three/Scene.tsx`, `bloom.ts`, `quality.ts` | Lighting and camera, bloom timing, device tiers |
| `src/data/`, `data/sources/`, `scripts/data/` | Dataset, its sources, and the scripts that build it |
| `src/personalization/` | Names and personal URLs |
| `src/sharing/` | Web Share, WhatsApp and copy link |
| `src/audio/` | Music synthesised in the browser |
| `src/wallpaper/`, `src/three/Snapshot.tsx` | Phone and desktop wallpapers, rendered from the live scene at full size |
| `src/fallback/` | Vector flowers for devices without WebGL 2 |

Fonts are subsets of Noto, Cormorant Garamond, Great Vibes and Kalam, all under the SIL Open Font License.

## Adding a flower

1. Add its name and emoji to `src/flowers.ts`. That creates its link, page and wording.
2. Describe its petals, camera and lights in `src/three/species.ts`.
3. Give it a pigment in `src/three/petalMaterial.ts`, a centre in `src/three/hearts.tsx`, and an icon in `src/ui/FlowerPicker.tsx`.
4. Add its 2D look in `src/fallback/FlowerFallback.tsx` and a 1200×630 preview at `public/og-<name>.jpg`.
