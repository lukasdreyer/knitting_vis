import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

const page = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

// VITE_BASE is set by the deploy workflow (GitHub Pages serves from /<repo>/).
// VITE_E2E=1 is set by the e2e scripts: it adds the renderer's test page to the build, which
// the Playwright tests of src/render3d need (they run against the production build). A plain
// `npm run build`, and with it the deployed site, does not contain that page.
export default defineConfig({
  base: process.env['VITE_BASE'] ?? './',
  build: {
    // three.js alone is about 500 kB minified.
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      input: {
        main: page('./index.html'),
        ...(process.env['VITE_E2E'] === '1'
          ? { renderFixture: page('./e2e/fixtures/render.html') }
          : {}),
      },
    },
  },
});
