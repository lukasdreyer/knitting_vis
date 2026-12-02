// Puts the app together: the store, the link in the address bar, language and theme, and the
// components. `main.ts` calls `mountApp` with the real renderer; tests pass a fake one.

import type { Theme } from '../palette';
import type { Renderer, RendererInit } from '../render3d';
import { createContext } from './components/context';
import { mountControls } from './components/controls';
import { mountHeader } from './components/header';
import { mountLessonCard } from './components/lessons';
import { mountStepper } from './components/stepper';
import { mountViews } from './components/views';
import { createDerived } from './derived';
import { h, setText } from './dom';
import { loadLocale, localeFromLanguage, saveLocale } from './i18n';
import { mountKeyboard, startPlayer } from './player';
import { DEFAULT_STATE } from './state';
import type { AppState } from './state';
import { createStore } from './store';
import type { Store } from './store';
import { decodeState, encodeState } from './url';

export interface AppInit {
  readonly createRenderer: (container: HTMLElement, init?: RendererInit) => Renderer;
  /** Delay before a change is written to the address bar, in ms. Default 200. */
  readonly urlDelayMs?: number;
  /** See `ViewsInit.requestFrame`. */
  readonly requestFrame?: (callback: () => void) => void;
}

export interface App {
  readonly store: Store<AppState>;
  dispose(): void;
}

/** The state the page starts with: the link if there is one, else the defaults. */
export function initialState(win: Window): AppState {
  let storage: Storage | undefined;
  try {
    storage = win.localStorage;
  } catch {
    // Storage blocked: use the browser's language.
  }
  const locale = loadLocale(storage) ?? localeFromLanguage(win.navigator.language);
  return decodeState(win.location.hash, { ...DEFAULT_STATE, locale });
}

export function mountApp(root: HTMLElement, init: AppInit, win: Window = window): App {
  const store = createStore(initialState(win));
  const context = createContext(store);
  const { t } = context;
  const doc = win.document;
  const offs: (() => void)[] = [];

  // ── theme ──
  const darkQuery =
    typeof win.matchMedia === 'function' ? win.matchMedia('(prefers-color-scheme: dark)') : null;
  const theme = (): Theme => {
    const choice = store.get().view.theme;
    if (choice !== 'auto') return choice;
    return darkQuery?.matches ? 'dark' : 'light';
  };

  // ── page ──
  const skip = h('a', { class: 'skip-link', href: '#stepper' });
  const main = h('main', { class: 'app__main' });
  const shell = h('div', { class: 'app' });
  root.append(skip, shell);

  // ── link in the address bar ──
  let urlTimer: ReturnType<typeof setTimeout> | null = null;
  const writeUrl = (): void => {
    if (urlTimer !== null) clearTimeout(urlTimer);
    urlTimer = null;
    const hash = `#${encodeState(store.get())}`;
    if (win.location.hash !== hash) win.history.replaceState(null, '', hash);
  };
  const copyLink = async (): Promise<boolean> => {
    writeUrl();
    const clipboard = win.navigator.clipboard as Clipboard | undefined;
    if (!clipboard) return false;
    await clipboard.writeText(win.location.href);
    return true;
  };

  offs.push(mountHeader(shell, context, { copyLink }));
  shell.append(main);
  offs.push(mountLessonCard(main, context));
  const views = mountViews(main, context, {
    derived: createDerived(),
    createRenderer: init.createRenderer,
    theme,
    ...(init.requestFrame ? { requestFrame: init.requestFrame } : {}),
  });
  offs.push(
    views.dispose,
    mountStepper(main, context),
    mountControls(shell, context),
    startPlayer(store),
    mountKeyboard(doc, store),
  );

  const applyDocument = (): void => {
    const state = store.get();
    doc.documentElement.lang = state.locale;
    doc.documentElement.dataset['theme'] = theme();
    doc.title = `${t('app.title')} – ${t('app.subtitle')}`;
    setText(skip, t('app.skip'));
  };
  applyDocument();

  offs.push(
    store.subscribe((state) => state, applyDocument),
    store.subscribe(
      (state) => state.locale,
      (locale) => {
        try {
          saveLocale(win.localStorage, locale);
        } catch {
          // Storage blocked.
        }
      },
    ),
    store.subscribe(encodeState, () => {
      if (urlTimer !== null) clearTimeout(urlTimer);
      urlTimer = setTimeout(writeUrl, init.urlDelayMs ?? 200);
    }),
  );
  // A link pasted into the address bar of the open page.
  const onHashChange = (): void => {
    if (win.location.hash === `#${encodeState(store.get())}`) return;
    store.set(decodeState(win.location.hash, { ...DEFAULT_STATE, ...pickLocal(store.get()) }));
  };
  win.addEventListener('hashchange', onHashChange);
  offs.push(() => win.removeEventListener('hashchange', onHashChange));
  if (darkQuery) {
    const onSystemTheme = (): void => {
      applyDocument();
      views.refresh();
    };
    darkQuery.addEventListener('change', onSystemTheme);
    offs.push(() => darkQuery.removeEventListener('change', onSystemTheme));
  }

  return {
    store,
    dispose() {
      if (urlTimer !== null) clearTimeout(urlTimer);
      for (const off of offs.reverse()) off();
      skip.remove();
      shell.remove();
    },
  };
}

/** What a link does not carry and therefore stays as it is when a link is opened. */
function pickLocal(state: AppState): Pick<AppState, 'locale' | 'playing' | 'speed'> {
  return { locale: state.locale, playing: state.playing, speed: state.speed };
}
