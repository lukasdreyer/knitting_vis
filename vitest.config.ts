import { defineConfig } from 'vitest/config';

// Tests run in Node by default. A test that needs a DOM opts in per file with
//   // @vitest-environment happy-dom
// Coverage thresholds follow docs/plans/07-testing.md.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    setupFiles: ['tests/support/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/main.ts'],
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
