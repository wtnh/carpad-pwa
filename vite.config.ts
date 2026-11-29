import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    target: 'es2015',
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
    {
      name: 'classic-script-fallback',
      enforce: 'post',
      generateBundle(_, bundle) {
        const html = bundle['index.html'];
        if (html && html.type === 'asset' && typeof html.source === 'string') {
          html.source = html.source
            .replace(/ crossorigin/g, '')
            .replace(/<script type="module" src="([^"]+)"><\/script>/g, '<script defer src="$1"></script>');
        }
      }
    },
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      includeAssets: ['thumbs/*.webp'],
      manifest: { name: 'Revs CarPad', short_name: 'CarPad', theme_color: '#1a202c', display: 'standalone' },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webp,json}'],
        globIgnores: ['**/admin*'],
        maximumFileSizeToCacheInBytes: 5242880,
        navigateFallbackDenylist: [/^\/admin/]
      }
    })
  ]
});
