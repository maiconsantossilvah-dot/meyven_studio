import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const cloud = env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_AUTH_DOMAIN && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID
  return {
    base: env.VITE_BASE_PATH || '/',
    build: cloud ? {
      rollupOptions: {
        output: {
          onlyExplicitManualChunks: true,
          manualChunks(id) {
            if (id.replaceAll('\\', '/').includes('/node_modules/@firebase/firestore/')) return 'firestore'
          },
        },
      },
    } : undefined,
    plugins: [
      react(), tailwind(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'maskable-512.png', 'covers/*.jpg'],
        manifest: {
          id: './', start_url: './', scope: './', name: 'Meyven Studio',
          short_name: 'Meyven', lang: 'pt-BR', display: 'standalone',
          description: 'Central de produção criativa para seu canal de games.',
          background_color: '#0D0D0D', theme_color: '#0D0D0D',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,woff2,svg,png,jpg}'],
          navigateFallbackDenylist: [/\/__\/auth\//],
          cleanupOutdatedCaches: true,
        },
      }),
    ],
  }
})
