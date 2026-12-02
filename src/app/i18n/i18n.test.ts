import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { DIAGRAM_KEYS } from '../../diagram';
import {
  DICTIONARIES,
  formatNumber,
  loadLocale,
  localeFromLanguage,
  saveLocale,
  translate,
} from './index';
import type { TextKey } from './index';

const { de, en } = DICTIONARIES;
const keys = Object.keys(en) as TextKey[];
const placeholders = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).toSorted();

describe('dictionaries', () => {
  it('German and English have the same keys', () => {
    expect(Object.keys(de).toSorted()).toEqual(Object.keys(en).toSorted());
  });

  it('no text is empty or padded with spaces', () => {
    for (const dictionary of [de, en]) {
      for (const key of keys) {
        expect(dictionary[key], key).not.toBe('');
        expect(dictionary[key], key).toBe(dictionary[key].trim());
      }
    }
  });

  it('a text has the same placeholders in both languages', () => {
    for (const key of keys) expect(placeholders(de[key]), key).toEqual(placeholders(en[key]));
  });

  it('every key of the cross-section diagram is translated', () => {
    for (const key of DIAGRAM_KEYS) {
      expect(en[key]).toBeTruthy();
      expect(de[key]).toBeTruthy();
    }
  });

  it('labels inside the diagram stay short', () => {
    for (const key of DIAGRAM_KEYS.filter((k) => k.startsWith('diagram.label.'))) {
      expect(en[key].length, key).toBeLessThanOrEqual(16);
      expect(de[key].length, key).toBeLessThanOrEqual(16);
    }
  });

  it('no text looks like an untranslated key', () => {
    for (const dictionary of [de, en]) {
      for (const key of keys) expect(dictionary[key]).not.toMatch(/^[a-z]+\.[a-zA-Z.]+$/);
    }
  });
});

/** All non-test source files of src/app. */
function sources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === 'testing' ? [] : sources(path);
    return /\.ts$/.test(entry.name) && !/\.test\.ts$/.test(entry.name) ? [path] : [];
  });
}

describe('keys used in the code', () => {
  const appDirectory = fileURLToPath(new URL('..', import.meta.url));
  const code = sources(appDirectory)
    .filter((path) => !/i18n[/\\](de|en)\.ts$/.test(path))
    .map((path) => readFileSync(path, 'utf8'))
    .join('\n');
  // t('key'), t(cond ? 'a' : 'b'), label: 'key' in tables, and t(`prefix.${x}`).
  const literal = [...code.matchAll(/'((?:[a-z][A-Za-z0-9]*\.)+[A-Za-z0-9]+)'/g)].map((m) => m[1]!);
  const templates = [...code.matchAll(/t\(\s*`([^`]*)`/g)].map((m) => m[1]!);

  it('finds the calls', () => {
    expect(literal.length).toBeGreaterThan(40);
    expect(templates.length).toBeGreaterThan(10);
  });

  it('every literal key exists', () => {
    for (const key of new Set(literal)) expect(keys, key).toContain(key);
  });

  it('every template key matches at least one key', () => {
    for (const template of new Set(templates)) {
      const pattern = new RegExp(
        `^${template
          .split(/\$\{[^}]*\}/)
          .map((part) => part.replace(/\./g, '\\.'))
          .join('[A-Za-z0-9]+')}$`,
      );
      expect(
        keys.some((key) => pattern.test(key)),
        template,
      ).toBe(true);
    }
  });

  it('every key is used: literally or through a template', () => {
    const patterns = [...new Set(templates)].map(
      (template) =>
        new RegExp(
          `^${template
            .split(/\$\{[^}]*\}/)
            .map((part) => part.replace(/\./g, '\\.'))
            .join('[A-Za-z0-9]+')}$`,
        ),
    );
    const used = new Set(literal);
    const unused = keys.filter(
      (key) =>
        !used.has(key) &&
        !patterns.some((pattern) => pattern.test(key)) &&
        // Asked for by src/diagram, not by the app's code.
        !(DIAGRAM_KEYS as readonly string[]).includes(key),
    );
    expect(unused).toEqual([]);
  });
});

describe('translate', () => {
  it('fills in the values', () => {
    expect(translate('en', 'unit.mm', { value: '0.9' })).toBe('0.9 mm');
    expect(translate('de', 'stepper.position.flat', { row: 3, n: 2, stitches: 8 })).toBe(
      'Reihe 3, Masche 2 von 8',
    );
  });

  it('leaves a placeholder without a value visible', () => {
    expect(translate('en', 'unit.mm')).toBe('{value} mm');
  });
});

describe('language', () => {
  it('is German for German browsers and English otherwise', () => {
    expect(localeFromLanguage('de')).toBe('de');
    expect(localeFromLanguage('de-AT')).toBe('de');
    expect(localeFromLanguage('DE-ch')).toBe('de');
    expect(localeFromLanguage('en-GB')).toBe('en');
    expect(localeFromLanguage('fr')).toBe('en');
    expect(localeFromLanguage(undefined)).toBe('en');
  });

  it('writes numbers the way the language does', () => {
    expect(formatNumber('en', 0.9)).toBe('0.9');
    expect(formatNumber('de', 0.9)).toBe('0,9');
    expect(formatNumber('de', 6.5)).toBe('6,5');
    expect(formatNumber('en', 50.4, 0)).toBe('50');
  });

  it('remembers the choice in storage', () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    };
    expect(loadLocale(storage)).toBeUndefined();
    saveLocale(storage, 'de');
    expect(loadLocale(storage)).toBe('de');
    data.set([...data.keys()][0]!, 'fr');
    expect(loadLocale(storage)).toBeUndefined();
  });

  it('works without storage and with storage that throws', () => {
    const broken = {
      getItem: (): string => {
        throw new Error('blocked');
      },
      setItem: (): void => {
        throw new Error('blocked');
      },
    };
    expect(loadLocale(undefined)).toBeUndefined();
    expect(loadLocale(broken)).toBeUndefined();
    expect(() => saveLocale(undefined, 'en')).not.toThrow();
    expect(() => saveLocale(broken, 'en')).not.toThrow();
  });
});
