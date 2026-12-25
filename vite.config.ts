import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'
import { FLOWER_IDS, FLOWERS } from './src/flowers'

// BASE_PATH: "/repo-name" for project pages, "/" for a user page or custom domain.
// SITE_ORIGIN: absolute origin; link previews need absolute image URLs.
// The deploy workflow sets both from the repository's Pages settings.
const base = `/${(process.env.BASE_PATH ?? '').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/')
const siteUrl = `${(process.env.SITE_ORIGIN ?? 'http://localhost:4173').replace(/\/+$/, '')}${base}`

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    { name: 'site-url', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', siteUrl) } },
    {
      // Static hosts have no rewrites. lotus.html answers /lotus with a 200, and
      // its own title and image are what WhatsApp and other apps show in a link preview.
      // 404.html catches every other path.
      name: 'static-routes',
      apply: 'build',
      closeBundle() {
        const out = resolve(import.meta.dirname, 'dist')
        const page = readFileSync(resolve(out, 'index.html'), 'utf8')
        writeFileSync(resolve(out, '404.html'), page)
        for (const id of FLOWER_IDS) {
          const { name, emoji } = FLOWERS[id]
          const html = page
            .replaceAll('Someone made you a lily 🌸', `Someone made you a ${name} ${emoji}`)
            .replaceAll('og-lily.jpg', `og-${id}.jpg`)
            .replaceAll('A 3D lily', `A 3D ${name}`)
            .replaceAll('A glowing pink lily', `A glowing ${name}`)
            .replace(`property="og:url" content="${siteUrl}"`, `property="og:url" content="${siteUrl}${id}"`)
          writeFileSync(resolve(out, `${id}.html`), html)
        }
      },
    },
  ],
  build: { target: 'es2022', chunkSizeWarningLimit: 1300 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
