// Translation. All user-facing text of the app goes through `translate` (usually as the
// `t` of a component), with the dictionaries de.ts and en.ts.

import type { Locale } from '../state';
import { de } from './de';
import { en } from './en';
import type { Dictionary, TextKey } from './en';

export type { Dictionary, TextKey } from './en';

export const DICTIONARIES: Readonly<Record<Locale, Dictionary>> = { de, en };

export type Values = Readonly<Record<string, string | number>>;
/** Translates a key in the current language of whoever handed out the function. */
export type Translate = (key: TextKey, values?: Values) => string;

/** The text for `key`, with every `{name}` replaced by `values.name`. */
export function translate(locale: Locale, key: TextKey, values: Values = {}): string {
  return DICTIONARIES[locale][key].replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in values ? String(values[name]) : placeholder,
  );
}

/** German for German-speaking browsers, English for everyone else. */
export function localeFromLanguage(language: string | undefined): Locale {
  return language?.toLowerCase().startsWith('de') ? 'de' : 'en';
}

/** A number as it is written in the language: 0.9 or 0,9. */
export function formatNumber(locale: Locale, value: number, maximumFractionDigits = 2): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits }).format(value);
}

const STORAGE_KEY = 'knitting-vis.locale';

/** The remembered language, if any. Storage that is missing or blocked counts as empty. */
export function loadLocale(storage: Pick<Storage, 'getItem'> | undefined): Locale | undefined {
  try {
    const stored = storage?.getItem(STORAGE_KEY);
    return stored === 'de' || stored === 'en' ? stored : undefined;
  } catch {
    return undefined;
  }
}

export function saveLocale(storage: Pick<Storage, 'setItem'> | undefined, locale: Locale): void {
  try {
    storage?.setItem(STORAGE_KEY, locale);
  } catch {
    // Private mode or blocked storage: the choice then lasts for this visit only.
  }
}
