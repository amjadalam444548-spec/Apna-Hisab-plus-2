import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png', 'sw-reminders.js'],
        manifest: {
          id: '/',
          name: 'Apna Hisab Plus',
          short_name: 'Apna Hisab Plus',
          description: 'Offline personal savings and business ledger planner in 10 languages.',
          theme_color: '#0B7A43',
          background_color: '#FFF8F0',
          display: 'standalone',
          start_url: '/',
          scope: '/',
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
          importScripts: ['/sw-reminders.js'],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          navigateFallbackDenylist: [/\.zip$/i],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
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
          enabled: process.env.DISABLE_HMR !== 'true',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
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
      {
        name: 'serve-android-project-zip',
        configureServer(server) {
          const filename = 'ApnaHisaabPlus.zip';
          const zipPaths = [
            path.resolve(__dirname, filename),
            `/.aistudio/artifacts/brain/b925d83c-0209-4af7-aff4-18e4071b0f6e/${filename}`,
            path.resolve(__dirname, 'Apna-Hisab-Plus-GitHub-Ready.zip'),
            path.resolve(__dirname, 'Apna-Hisab-Plus-Final-Verified-Project.zip'),
            path.resolve(__dirname, 'Apna-Hisab-Android-Project.zip'),
          ];
          const handler = (_req: unknown, res: { setHeader: (k: string, v: string) => void }, next: () => void) => {
            const zipPath = zipPaths.find((p) => fs.existsSync(p));
            if (!zipPath) {
              next();
              return;
            }
            const stat = fs.statSync(zipPath);
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader('Content-Length', String(stat.size));
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            fs.createReadStream(zipPath).pipe(res as unknown as NodeJS.WritableStream);
          };
          server.middlewares.use(`/${filename}`, handler);
          server.middlewares.use('/Apna-Hisab-Plus-GitHub-Ready.zip', handler);
          server.middlewares.use('/Apna-Hisab-Plus-Final-Verified-Project.zip', handler);
          server.middlewares.use('/Apna-Hisab-Android-Project.zip', handler);
          server.middlewares.use('/Apna-Hisaab-Android-Project.zip', handler);
        },
        configurePreviewServer(server) {
          const filename = 'ApnaHisaabPlus.zip';
          const zipPaths = [
            path.resolve(__dirname, filename),
            `/.aistudio/artifacts/brain/b925d83c-0209-4af7-aff4-18e4071b0f6e/${filename}`,
            path.resolve(__dirname, 'Apna-Hisab-Plus-GitHub-Ready.zip'),
            path.resolve(__dirname, 'Apna-Hisab-Plus-Final-Verified-Project.zip'),
            path.resolve(__dirname, 'Apna-Hisab-Android-Project.zip'),
          ];
          const handler = (_req: unknown, res: { setHeader: (k: string, v: string) => void }, next: () => void) => {
            const zipPath = zipPaths.find((p) => fs.existsSync(p));
            if (!zipPath) {
              next();
              return;
            }
            const stat = fs.statSync(zipPath);
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader('Content-Length', String(stat.size));
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            fs.createReadStream(zipPath).pipe(res as unknown as NodeJS.WritableStream);
          };
          server.middlewares.use(`/${filename}`, handler);
          server.middlewares.use('/Apna-Hisab-Plus-GitHub-Ready.zip', handler);
          server.middlewares.use('/Apna-Hisab-Plus-Final-Verified-Project.zip', handler);
          server.middlewares.use('/Apna-Hisab-Android-Project.zip', handler);
          server.middlewares.use('/Apna-Hisaab-Android-Project.zip', handler);
        },
      },
    ],
    resolve: {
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
