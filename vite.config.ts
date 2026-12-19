import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    target: 'es2020',
    cssTarget: 'chrome61',
    modulePreload: false,
    rollupOptions: {
      input: {
        main: 'index.html',
        admin: 'admin/index.html'
      },
      output: {
        inlineDynamicImports: false
      }
    }
  },
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      includeAssets: ['thumbs/*.webp'],
      manifest: {
        name: 'Revs CarPad',
        short_name: 'CarPad',
        theme_color: '#1a202c',
        display: 'standalone'
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webp,json}'],
        globIgnores: ['**/admin*'],
        maximumFileSizeToCacheInBytes: 5242880,
        navigateFallbackDenylist: [/^\/admin/]
      }
    })
  ]
});