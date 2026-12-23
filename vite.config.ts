import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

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
      // Static hosts have no rewrites. lily.html answers /lily with a 200 (link previews need that);
      // 404.html catches every other path.
      name: 'static-routes',
      apply: 'build',
      closeBundle() {
        const out = resolve(import.meta.dirname, 'dist')
        for (const file of ['lily.html', '404.html']) copyFileSync(resolve(out, 'index.html'), resolve(out, file))
      },
    },
  ],
  build: { target: 'es2022', chunkSizeWarningLimit: 1300 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
