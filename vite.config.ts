/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig(({ command, mode }) => ({
  // Relatív útvonalak: gyökérben (nginx) és alútvonalon (GitHub Pages) is működik.
  base: './',
  plugins: [
    // HTTPS csak fejlesztéskor: a Wake Lock és a service worker csak biztonságos kapcsolaton működik (tabletes teszt a helyi hálón).
    ...(command === 'serve' && mode !== 'test' ? [basicSsl()] : []),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'Autós játék',
        short_name: 'Autós',
        description: 'Nyugodt autós játék kicsiknek: koppints, gyűjts csillagot, nyiss ki új járműveket.',
        lang: 'hu',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f4efe6',
        theme_color: '#f4efe6',
        start_url: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'], navigateFallback: 'index.html' },
    }),
  ],
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
}));
