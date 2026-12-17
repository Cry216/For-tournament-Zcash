import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Keep Vite's dev HMR available only during development. The built app embeds
// its own QR worker and WASM, with no network access after static assets load.
const csp = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "worker-src 'self' blob: data:",
  "connect-src 'none'",
  'font-src data:',
  "img-src 'self' data: blob:",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'zecguard-production-csp',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler() {
          return [
            {
              tag: 'meta',
              attrs: { 'http-equiv': 'Content-Security-Policy', content: csp },
              injectTo: 'head-prepend',
            },
          ];
        },
      },
    },
  ],
  preview: {
    headers: {
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    },
  },
  build: {
    target: 'es2022',
    // Loading a subset on demand could disclose the script used in a private memo.
    assetsInlineLimit: (file) => file.endsWith('.woff2') || undefined,
    chunkSizeWarningLimit: 1800,
  },
});
