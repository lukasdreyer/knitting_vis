import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Dependency rules from docs/plans/00-overview.md:
//   core      imports nothing from the project
//   geometry  imports only core *types*
//   render3d / diagram import geometry and core types; only render3d may import three
//   palette   plain colour data shared by render3d and diagram; imports nothing
//   app       may import everything; nothing imports app
// Each layer lists the sibling directories it must not import from.

const dirPattern = (dirs, message) => ({
  regex: `(^|/)(${dirs.join('|')})(/|$)`,
  message,
});

const THREE = {
  regex: '^three(/|$)',
  message: 'Only src/render3d may import three.',
};

const typeOnly = (dirs) => ({
  ...dirPattern(dirs, `Only type imports are allowed from ${dirs.join(', ')} here.`),
  allowTypeImports: true,
});

const restrict = (files, patterns) => ({
  files,
  rules: {
    '@typescript-eslint/no-restricted-imports': ['error', { patterns }],
  },
});

const DOM_GLOBALS = [
  'window',
  'document',
  'navigator',
  'localStorage',
  'sessionStorage',
  'location',
  'requestAnimationFrame',
  'HTMLElement',
].map((name) => ({ name, message: 'src/core and src/geometry must stay free of DOM access.' }));

export default defineConfig(
  globalIgnores(['dist', 'coverage', 'playwright-report', 'test-results', '.claude']),
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['eslint.config.js'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['src/app/**', 'src/render3d/**', 'src/diagram/**', 'src/main.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['*.config.{js,ts}', 'e2e/**', 'scripts/**'],
    languageOptions: { globals: globals.node },
  },
  { files: ['eslint.config.js'], extends: [tseslint.configs.disableTypeChecked] },

  restrict(
    ['src/core/**'],
    [
      THREE,
      dirPattern(
        ['geometry', 'render3d', 'diagram', 'app'],
        'src/core must not import from other project layers.',
      ),
    ],
  ),
  restrict(
    ['src/geometry/**'],
    [
      THREE,
      dirPattern(['render3d', 'diagram', 'app'], 'src/geometry may only import core types.'),
      typeOnly(['core']),
    ],
  ),
  restrict(
    ['src/render3d/**'],
    [
      dirPattern(['diagram', 'app'], 'src/render3d may only import geometry and core types.'),
      typeOnly(['core']),
    ],
  ),
  restrict(
    ['src/diagram/**'],
    [
      THREE,
      dirPattern(['render3d', 'app'], 'src/diagram may only import geometry and core types.'),
      typeOnly(['core']),
    ],
  ),
  restrict(
    ['src/palette/**'],
    [
      THREE,
      dirPattern(
        ['core', 'geometry', 'render3d', 'diagram', 'app'],
        'src/palette is plain data and imports nothing from the project.',
      ),
    ],
  ),
  restrict(['src/app/**', 'src/main.ts', 'tests/**', 'e2e/**'], [THREE]),
  {
    files: ['src/core/**', 'src/geometry/**'],
    rules: { 'no-restricted-globals': ['error', ...DOM_GLOBALS] },
  },
  prettier,
);
