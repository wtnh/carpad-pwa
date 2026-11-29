import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import legacy from '@vitejs/plugin-legacy';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    target: 'es2015',
    cssTarget: 'chrome61',
    rollupOptions: {
      input: {
        main: 'index.html',
        admin: 'admin/index.html'
      }
    }
  },
  plugins: [
    vue(),
    legacy({
      targets: ['chrome >= 60', 'android >= 7']
    }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['thumbs/*.webp'],
      manifest: { name: 'Revs CarPad', short_name: 'CarPad', theme_color: '#1a202c', display: 'standalone' },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webp,json}'],
        globIgnores: ['**/admin*', '**/*-legacy*'],
        maximumFileSizeToCacheInBytes: 5242880,
        navigateFallbackDenylist: [/^\/admin/]
      }
    })
  ]
});
