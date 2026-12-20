/** @type {import('vite').UserConfig} */
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'fs'

// The edition year lives in src/edition.ts; the splash in index.html shows it too
const EDITION = readFileSync(new URL('./src/edition.ts', import.meta.url), 'utf8').match(/EDITION = (\d+)/)[1]

// Bump when the icon changes: browsers keep icons by URL, so a new URL forces a fresh copy
const ICON_VERSION = '2'

// Each build gets an id; the app compares it with version.json on the server to spot a new release
const BUILD_ID = Date.now().toString()

// https://vitejs.dev/config/
export default defineConfig({
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID)
  },
  plugins: [
    vue(),
    {
      name: 'edition-in-html',
      transformIndexHtml: html => html.replace(/__EDITION__/g, EDITION).replace(/__ICON_VERSION__/g, ICON_VERSION)
    },
    {
      name: 'version-json',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) })
      }
    },
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json}'],
        globIgnores: ['version.json', 'forum-tips.json'], // must always come from the network (tips: network first, below)
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // 5MB limit for large images
        runtimeCaching: [
          {
            // Refreshed on the server between releases; the last copy still works offline
            urlPattern: /\/forum-tips\.json$/,
            handler: 'NetworkFirst',
            options: { cacheName: 'forum-tips', networkTimeoutSeconds: 5 }
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      },
      includeAssets: ['images/*.webp', 'images/*.png', 'answers.json'],
      manifest: {
        name: 'Dr. Denker Image Puzzle',
        short_name: 'Dr. Denker',
        description: 'Dr. Denker Interactive Image Puzzle',
        theme_color: '#f5f5f5', // page background, so the phone's bars blend in
        background_color: '#f5f5f5',
        display: 'standalone',
        orientation: 'any',
        start_url: '/dr-denker-app/',
        scope: '/dr-denker-app/',
        icons: [
          {
            src: 'icons/icon-72x72.png?v=' + ICON_VERSION,
            sizes: '72x72',
            type: 'image/png'
          },
          {
            src: 'icons/icon-96x96.png?v=' + ICON_VERSION,
            sizes: '96x96',
            type: 'image/png'
          },
          {
            src: 'icons/icon-128x128.png?v=' + ICON_VERSION,
            sizes: '128x128',
            type: 'image/png'
          },
          {
            src: 'icons/icon-144x144.png?v=' + ICON_VERSION,
            sizes: '144x144',
            type: 'image/png'
          },
          {
            src: 'icons/icon-152x152.png?v=' + ICON_VERSION,
            sizes: '152x152',
            type: 'image/png'
          },
          {
            src: 'icons/icon-192x192.png?v=' + ICON_VERSION,
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/icon-192x192-maskable.png?v=' + ICON_VERSION,
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'icons/icon-384x384.png?v=' + ICON_VERSION,
            sizes: '384x384',
            type: 'image/png'
          },
          {
            src: 'icons/icon-512x512.png?v=' + ICON_VERSION,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/icon-512x512-maskable.png?v=' + ICON_VERSION,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      }
    })
  ],
  base: '/dr-denker-app/',
  build: {
    target: 'es2020',
    minify: 'terser'
  },
  preview: {
    // let the local preview be reached through Tailscale (tailscale serve)
    allowedHosts: ['.ts.net'],
    headers: {
      'Cache-Control': 'public, max-age=5184000' // 2 months
    }
  },
  server: {
    headers: {
      'Cache-Control': 'public, max-age=5184000' // 2 months
    }
  }
})
