// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import { h } from '../dom';
import { DICTIONARIES } from '../i18n';
import { LESSONS, lessonState } from '../lessons';
import { DEFAULT_STATE } from '../state';
import type { AppState } from '../state';
import { button, choose, control, setup, texts } from '../testing/dom';
import { LESSON_SELECT_ID, lessonSelectField, mountLessonCard } from './lessons';

const { en } = DICTIONARIES;

/** The card and the list of lessons inside an element that stands for the app's root. */
function mount(state: Partial<AppState> = {}) {
  const context = setup(state);
  const page = h('div', { class: 'app' });
  context.container.append(page);
  const select = lessonSelectField(context);
  page.append(select.element);
  select.render();
  const offSelect = context.store.subscribe(
    (s) => s,
    () => select.render(),
  );
  const disposeCard = mountLessonCard(page, context);
  const card = page.querySelector<HTMLElement>('section.lesson')!;
  return {
    ...context,
    page,
    card,
    dispose: (): void => {
      offSelect();
      select.dispose();
      disposeCard();
    },
  };
}

const inLesson = (id: string, step: number): AppState => lessonState({ id, step }, DEFAULT_STATE);

describe('list of lessons', () => {
  it('offers every lesson by number and title, and "no lesson" first', () => {
    const { page } = mount();
    const select = control<HTMLSelectElement>(page, 'Lesson');
    expect(select.id).toBe(LESSON_SELECT_ID);
    expect(select.value).toBe('');
    expect([...select.options].map((option) => option.textContent)).toEqual([
      'Choose a lesson…',
      '1. What is a mount?',
      '2. The wrap decides the next row',
      '3. Why did my stitches twist?',
      '4. Three ways to the same fabric',
      '5. In the round',
      '6. Yarn, needle, tension',
    ]);
  });

  it('choosing a lesson shows its first step', () => {
    const { page, store } = mount({ stepIndex: 3, speed: 2, playing: true });
    choose(control(page, 'Lesson'), 'twist');
    expect(store.get()).toEqual({
      ...lessonState({ id: 'twist', step: 0 }, { ...DEFAULT_STATE, speed: 2 }),
      playing: false,
    });
    expect(control<HTMLSelectElement>(page, 'Lesson').value).toBe('twist');
  });

  it('choosing "no lesson" leaves the lesson and keeps the view', () => {
    const { page, store } = mount(inLesson('twist', 2));
    choose(control(page, 'Lesson'), '');
    expect(store.get()).toEqual({ ...inLesson('twist', 2), lesson: null });
  });

  it('follows the language', () => {
    const { page, store } = mount();
    store.set({ locale: 'de' });
    const select = control<HTMLSelectElement>(page, 'Lektion');
    expect(select.options[0]!.textContent).toBe('Lektion wählen …');
    expect(select.options[5]!.textContent).toBe('5. In Runden');
  });
});

describe('lesson card', () => {
  it('is not shown outside the lessons', () => {
    const { card, page } = mount();
    expect(card.hidden).toBe(true);
    expect(page.hasAttribute('data-lesson-focus')).toBe(false);
  });

  it('shows the lesson, the step, its text and what to look at', () => {
    const { card, page } = mount(inLesson('mount', 1));
    expect(card.hidden).toBe(false);
    expect(texts(card, 'h2')).toEqual(['Lesson 1 of 6: What is a mount?']);
    expect(card.getAttribute('aria-labelledby')).toBe(card.querySelector('h2')!.id);
    expect(texts(card, '.lesson__count')).toEqual(['Step 2 of 3']);
    expect(texts(card, '.lesson__text')).toEqual([en['lesson.mount.s2']]);
    expect(texts(card, '.lesson__hint')).toEqual(['Look at the cross-section.']);
    expect(page.getAttribute('data-lesson-focus')).toBe('diagram');
  });

  it('the text is a polite live region', () => {
    const { card } = mount(inLesson('mount', 0));
    const live = card.querySelector('[aria-live]')!;
    expect(live.getAttribute('aria-live')).toBe('polite');
    expect(live.contains(card.querySelector('.lesson__text'))).toBe(true);
  });

  it('a step without something to look at has no hint', () => {
    const { card, page } = mount(inLesson('wrap', 0));
    expect(texts(card, '.lesson__hint')).toEqual([]);
    expect(page.hasAttribute('data-lesson-focus')).toBe(false);
  });

  it('next and previous step move through the lesson', () => {
    const { card, store } = mount(inLesson('wrap', 0));
    expect(button(card, 'Previous step').disabled).toBe(false);
    button(card, 'Next step').click();
    expect(store.get()).toEqual(inLesson('wrap', 1));
    expect(texts(card, '.lesson__text')).toEqual([en['lesson.wrap.s2']]);
    button(card, 'Previous step').click();
    button(card, 'Previous step').click();
    expect(store.get().lesson).toEqual({ id: 'mount', step: 2 });
  });

  it('after the last step comes the next lesson', () => {
    const { card, store } = mount(inLesson('wrap', 2));
    button(card, 'Next lesson').click();
    expect(store.get()).toEqual(inLesson('twist', 0));
    expect(texts(card, 'h2')).toEqual(['Lesson 3 of 6: Why did my stitches twist?']);
    expect(button(card, 'Next step')).toBeTruthy();
  });

  it('there is no step before the first and none after the last', () => {
    const { card, store } = mount(inLesson('mount', 0));
    expect(button(card, 'Previous step').disabled).toBe(true);
    const last = LESSONS.at(-1)!;
    store.set(inLesson(last.id, last.steps.length - 1));
    expect(button(card, 'Next step').disabled).toBe(true);
    expect(button(card, 'Previous step').disabled).toBe(false);
  });

  it('"show this step again" undoes what the user changed', () => {
    const { card, store } = mount(inLesson('twist', 1));
    const reset = button(card, 'Show this step again');
    expect(reset.disabled).toBe(true);
    store.set({ stepIndex: 20, mode: 'round', playing: true });
    expect(reset.disabled).toBe(false);
    reset.click();
    expect(store.get()).toEqual(inLesson('twist', 1));
    expect(reset.disabled).toBe(true);
  });

  it('leaving keeps the view as a sandbox and moves the focus to the list of lessons', () => {
    const { card, page, store } = mount(inLesson('twist', 3));
    store.set({ stepIndex: 44 });
    button(card, 'Leave lesson').click();
    expect(store.get()).toEqual({ ...inLesson('twist', 3), stepIndex: 44, lesson: null });
    expect(card.hidden).toBe(true);
    expect(page.hasAttribute('data-lesson-focus')).toBe(false);
    expect(document.activeElement?.id).toBe(LESSON_SELECT_ID);
  });

  it('follows the language', () => {
    const { card, store } = mount(inLesson('round', 3));
    store.set({ locale: 'de' });
    expect(texts(card, 'h2')).toEqual(['Lektion 5 von 6: In Runden']);
    expect(texts(card, '.lesson__count')).toEqual(['Schritt 4 von 4']);
    expect(texts(card, 'button')).toEqual([
      'Schritt zurück',
      'Nächste Lektion',
      'Diesen Schritt wieder zeigen',
      'Lektion verlassen',
    ]);
  });

  it('removes itself and stops listening when disposed', () => {
    const { card, page, store, dispose } = mount(inLesson('mount', 1));
    const next = button(card, 'Next step');
    dispose();
    expect(page.querySelector('section.lesson')).toBeNull();
    expect(page.hasAttribute('data-lesson-focus')).toBe(false);
    next.click();
    expect(store.get().lesson).toEqual({ id: 'mount', step: 1 });
  });

  it('works without the app around it', () => {
    const context = setup(inLesson('mount', 1));
    const dispose = mountLessonCard(context.container, context);
    expect(texts(context.container, '.lesson__hint')).toEqual(['Look at the cross-section.']);
    dispose();
    expect(context.container.children).toHaveLength(0);
  });

  it('where the list of lessons cannot take the focus, the settings button gets it', () => {
    const context = setup(inLesson('mount', 1));
    const toggle = h('button', { class: 'controls__toggle' });
    context.container.append(toggle);
    mountLessonCard(context.container, context);
    button(context.container, 'Leave lesson').click();
    expect(context.store.get().lesson).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });
});
