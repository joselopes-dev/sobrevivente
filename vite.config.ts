import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const APP_VERSION = '1.3.0';

function collectDistFiles(rootDir: string, currentDir = rootDir): { url: string; size: number; essential: boolean }[] {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  const results: { url: string; size: number; essential: boolean }[] = [];
  const skipNames = new Set(['sw.js', 'registerSW.js', 'offline-manifest.json']);
  const allowedExt = new Set(['.html', '.js', '.css', '.woff2', '.woff', '.png', '.jpg', '.jpeg', '.svg', '.webp', '.webmanifest', '.json']);

  for (const entry of entries) {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectDistFiles(rootDir, full));
      continue;
    }
    if (skipNames.has(entry.name) || entry.name.startsWith('workbox-') || entry.name.endsWith('.map')) {
      continue;
    }
    const ext = path.extname(entry.name).toLowerCase();
    if (!allowedExt.has(ext)) continue;

    const rel = path.relative(rootDir, full).replace(/\\/g, '/');
    const url = rel === 'index.html' ? '/' : `/${rel}`;
    const size = fs.statSync(full).size;
    // Essential files include app shell, JS/CSS modules, fonts, icons, manifest, and cinematic backdrops
    const essential = true;
    results.push({ url, size, essential });
  }
  return results;
}

export default defineConfig(() => {
  return {
    define: {
      __APP_VERSION__: JSON.stringify(APP_VERSION),
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ before offline manifest generation so
      // root-relative URLs like "/src/assets/images/..." resolve offline too.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        manifestFilename: 'manifest.webmanifest',
        includeAssets: [
          'icon.svg',
          'favicon.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'Ecos da Mata — O Sobrevivente',
          short_name: 'Ecos da Mata',
          description:
            'Jogo 3D de sobrevivência e aventura na Floresta Amazônica com 10 capítulos, animais com IA, lendas brasileiras, fabricação e resgate — jogável offline.',
          lang: 'pt-BR',
          dir: 'ltr',
          theme_color: '#08100b',
          background_color: '#08100b',
          display: 'standalone',
          display_override: ['fullscreen', 'standalone'],
          orientation: 'landscape',
          start_url: '/',
          scope: '/',
          categories: ['games', 'adventure', 'action'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,svg,webp,woff,woff2,webmanifest}'],
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.origin === self.location.origin,
              handler: 'CacheFirst',
              options: {
                cacheName: `ecos-da-mata-runtime-v${APP_VERSION}`,
                expiration: {
                  maxEntries: 150,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
          navigateFallback: 'index.html',
        },
      }),
      // Emit exact offline asset inventory after copy-unbundled-src-assets and VitePWA
      // so the in-app preparation screen tracks real byte counts and file verification.
      {
        name: 'emit-offline-manifest',
        apply: 'build',
        closeBundle: {
          order: 'post',
          handler(error?: Error): void {
            if (error) return;
            const distDir = path.resolve(__dirname, 'dist');
            if (!fs.existsSync(distDir)) return;
            const files = collectDistFiles(distDir);
            // Include index.html explicitly alongside "/" if needed? Wait: "/" maps to index.html.
            const totalBytes = files.reduce((acc, f) => acc + f.size, 0);
            const manifest = {
              version: APP_VERSION,
              builtAt: new Date().toISOString(),
              totalFiles: files.length,
              totalBytes,
              files,
            };
            fs.writeFileSync(
              path.join(distDir, 'offline-manifest.json'),
              JSON.stringify(manifest, null, 2),
              'utf8'
            );
          },
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
