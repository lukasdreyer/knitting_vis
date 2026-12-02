import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

const page = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

// VITE_BASE is set by the deploy workflow (GitHub Pages serves from /<repo>/).
export default defineConfig({
  base: process.env['VITE_BASE'] ?? './',
  build: {
    // three.js alone is about 500 kB minified.
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      input: {
        main: page('./index.html'),
        // Test page for the renderer's Playwright tests, served at /e2e/fixtures/render.html.
        // It is built with the site because the tests run against the production build.
        renderFixture: page('./e2e/fixtures/render.html'),
      },
    },
  },
});
