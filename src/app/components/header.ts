// The top bar: title, compare toggle, copy link, language.

import { h, on, setAttr, setText, setValue, uid } from '../dom';
import { LOCALES, comparePartner } from '../state';
import type { AppState, Locale } from '../state';
import type { Store } from '../store';
import type { Context, Dispose } from './context';
import { buttonField, fieldSet } from './fields';

export interface HeaderInit {
  /** Puts the link to the current view on the clipboard; resolves to whether that worked. */
  readonly copyLink: () => Promise<boolean>;
  /** How long the "link copied" note stays, in ms. */
  readonly noticeMs?: number;
}

/** Switches between one view and two; the second view starts with another style. */
export function toggleCompare(store: Store<AppState>): void {
  store.set((state) => {
    const [first, second] = state.panels;
    const cameras = state.view.freeCameras;
    if (second) {
      return {
        panels: [first],
        view: { ...state.view, freeCameras: cameras.slice(0, 1) },
      };
    }
    return {
      panels: [first, comparePartner(first)],
      // A free camera is shared with the new view.
      view: { ...state.view, freeCameras: cameras[0] ? [cameras[0], cameras[0]] : [] },
    };
  });
}

export function mountHeader(
  container: HTMLElement,
  { store, t }: Context,
  init: HeaderInit,
): Dispose {
  const title = h('h1', { class: 'header__title' });
  const subtitle = h('p', { class: 'header__subtitle' });
  const notice = h('p', { class: 'header__notice', role: 'status' });
  let noticeKey: 'header.linkCopied' | 'header.linkFailed' | null = null;
  let noticeTimer: ReturnType<typeof setTimeout> | null = null;

  const showNotice = (key: typeof noticeKey): void => {
    noticeKey = key;
    setText(notice, key ? t(key) : '');
    if (noticeTimer !== null) clearTimeout(noticeTimer);
    noticeTimer = key ? setTimeout(() => showNotice(null), init.noticeMs ?? 5000) : null;
  };

  const buttons = [
    buttonField({
      label: () => t('header.compare'),
      pressed: () => store.get().panels.length > 1,
      onClick: () => toggleCompare(store),
    }),
    buttonField({
      label: () => t('header.copyLink'),
      onClick: () => {
        void init.copyLink().then(
          (copied) => showNotice(copied ? 'header.linkCopied' : 'header.linkFailed'),
          () => showNotice('header.linkFailed'),
        );
      },
    }),
  ];
  const buttonSet = fieldSet(buttons);

  const languageId = uid('language');
  const languageLabel = h('label', { class: 'visually-hidden', for: languageId });
  const language = h('select', { class: 'field__select header__language', id: languageId });
  const languageOptions = LOCALES.map((locale) => {
    const option = h('option', { value: locale, lang: locale });
    language.append(option);
    return { option, locale };
  });
  const offLanguage = on(language, 'change', () => store.set({ locale: language.value as Locale }));

  const root = h(
    'header',
    { class: 'header' },
    h('div', { class: 'header__titles' }, title, subtitle),
    h(
      'div',
      { class: 'header__actions' },
      ...buttons.map((button) => button.element),
      h('div', { class: 'header__field' }, languageLabel, language),
    ),
    notice,
  );
  container.append(root);

  const render = (): void => {
    setText(title, t('app.title'));
    setText(subtitle, t('app.subtitle'));
    buttonSet.render();
    setText(languageLabel, t('header.language'));
    for (const { option, locale } of languageOptions) setText(option, t(`locale.${locale}`));
    setValue(language, store.get().locale);
    setAttr(language, 'lang', store.get().locale);
    if (noticeKey) setText(notice, t(noticeKey));
  };
  render();
  const unsubscribe = store.subscribe((state) => state, render);

  return () => {
    unsubscribe();
    buttonSet.dispose();
    offLanguage();
    if (noticeTimer !== null) clearTimeout(noticeTimer);
    root.remove();
  };
}
