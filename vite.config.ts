import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['thumbs/*.webp'],
      manifest: { name: 'Revs CarPad', short_name: 'CarPad', theme_color: '#1a202c', display: 'standalone' },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webp,json}'],
        maximumFileSizeToCacheInBytes: 5242880,
        navigateFallbackDenylist: [/^\/admin/]
      }
    })
  ]
});
