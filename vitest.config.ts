import { defineConfig } from 'vitest/config';

// Tests run in Node by default. A test that needs a DOM opts in per file with
//   // @vitest-environment happy-dom
// Coverage thresholds follow docs/plans/07-testing.md.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    setupFiles: ['tests/support/setup.ts'],
    // Property tests build thousands of scenes; CI runs 1000 cases each, with coverage.
    testTimeout: 120_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // src/render3d/webgl needs a GL context; it is covered by Playwright (e2e/render.spec.ts).
      exclude: ['src/**/*.test.ts', 'src/main.ts', 'src/render3d/webgl/**'],
      reporter: ['text-summary', 'html'],
      thresholds: {
        'src/core/**': { lines: 100, branches: 100 },
        'src/geometry/**': { lines: 95, branches: 90 },
        'src/diagram/**': { lines: 95, branches: 90 },
        'src/render3d/**': { lines: 90, branches: 85 },
        'src/app/**': { lines: 85, branches: 80 },
      },
    },
  },
});
