// What every component gets: the store and the translator for the store's current language.
// A component is a function `mount(container, context, …) → dispose`. It reads from the
// store and calls `store.set`; components do not call each other.

import { translate } from '../i18n';
import type { Translate } from '../i18n';
import type { AppState } from '../state';
import type { Store } from '../store';

export interface Context {
  readonly store: Store<AppState>;
  /** Translates into the language the store has at the moment of the call. */
  readonly t: Translate;
}

export type Dispose = () => void;

export function createContext(store: Store<AppState>): Context {
  return { store, t: (key, values) => translate(store.get().locale, key, values) };
}

/** Patches `view` without losing its other fields. */
export function setView(store: Store<AppState>, patch: Partial<AppState['view']>): void {
  store.set((state) => ({ view: { ...state.view, ...patch } }));
}
