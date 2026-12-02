// The lessons in the page: the list that starts one (the first thing in the settings, see
// controls.ts), and the card above the views with the text of the current step and the
// buttons to move through the lesson.
// Where the user is (`AppState.lesson`) and what a step shows is in ../lessons.

import { h, on, setAttr, setText, setValue } from '../dom';
import {
  LESSONS,
  currentStep,
  leaveLesson,
  positionAfter,
  positionBefore,
  showStep,
} from '../lessons';
import type { LessonPosition } from '../lessons';
import { atLessonStep } from '../url';
import type { Context, Dispose } from './context';
import { buttonField, fieldSet } from './fields';
import type { Field } from './fields';

/** The list of lessons has this id, so that the card can hand the focus back to it. */
export const LESSON_SELECT_ID = 'lesson-select';

/** The list that starts a lesson; its first entry stands for "no lesson". */
export function lessonSelectField({ store, t }: Context): Field {
  const label = h('label', { class: 'field__label', for: LESSON_SELECT_ID });
  const select = h('select', { class: 'field__select', id: LESSON_SELECT_ID });
  const none = h('option', { value: '' });
  select.append(none);
  const options = LESSONS.map((lesson, index) => {
    const option = h('option', { value: lesson.id });
    select.append(option);
    return { option, lesson, n: index + 1 };
  });
  const off = on(select, 'change', () => {
    if (select.value === '') leaveLesson(store);
    else showStep(store, { id: select.value, step: 0 });
  });
  return {
    element: h('div', { class: 'field' }, label, select),
    render() {
      setText(label, t('lessons.label'));
      setText(none, t('lessons.none'));
      for (const { option, lesson, n } of options) {
        setText(option, t('lessons.option', { n, title: t(lesson.titleKey) }));
      }
      setValue(select, store.get().lesson?.id ?? '');
    },
    dispose: off,
  };
}

/**
 * The card of the current lesson step. It is in the page only while a lesson is open. Its
 * text is a live region, so a screen reader reads each step as it appears.
 */
export function mountLessonCard(container: HTMLElement, { store, t }: Context): Dispose {
  const titleId = 'lesson-title';
  const title = h('h2', { class: 'lesson__title', id: titleId });
  const count = h('p', { class: 'lesson__count' });
  const text = h('p', { class: 'lesson__text' });
  const hint = h('p', { class: 'lesson__hint' });

  const position = (): LessonPosition | null => store.get().lesson;
  const go = (to: LessonPosition | null): void => {
    if (to) showStep(store, to);
  };
  const neighbour = (find: typeof positionAfter): LessonPosition | null => {
    const from = position();
    return from ? find(from) : null;
  };
  const next = buttonField({
    label: () => {
      const to = neighbour(positionAfter);
      return to && to.id !== position()?.id ? t('lessons.nextLesson') : t('lessons.next');
    },
    class: 'button button--primary',
    disabled: () => neighbour(positionAfter) === null,
    onClick: () => go(neighbour(positionAfter)),
  });
  const buttons = [
    buttonField({
      label: () => t('lessons.back'),
      disabled: () => neighbour(positionBefore) === null,
      onClick: () => go(neighbour(positionBefore)),
    }),
    next,
    buttonField({
      label: () => t('lessons.reset'),
      disabled: () => atLessonStep(store.get()),
      onClick: () => go(position()),
    }),
    buttonField({
      label: () => t('lessons.leave'),
      onClick: () => {
        leaveLesson(store);
        // The card is gone; the list of lessons is where one would start again. On a phone
        // the list is in the closed settings sheet, so the button that opens it gets the focus.
        const list = document.getElementById(LESSON_SELECT_ID);
        list?.focus();
        if (document.activeElement !== list) {
          document.querySelector<HTMLElement>('.controls__toggle')?.focus();
        }
      },
    }),
  ];
  const buttonSet = fieldSet(buttons);

  const root = h(
    'section',
    { class: 'lesson', 'aria-labelledby': titleId },
    h('div', { class: 'lesson__head' }, title, count),
    h('div', { class: 'lesson__body', 'aria-live': 'polite' }, text, hint),
    h('div', { class: 'lesson__buttons' }, ...buttons.map((button) => button.element)),
  );
  root.hidden = true;
  container.append(root);
  /** The part of the page the step is about is marked on the app's root (see app.css). */
  const page = container.closest('.app');

  const render = (): void => {
    const current = currentStep(store.get());
    root.hidden = current === null;
    if (page) setAttr(page, 'data-lesson-focus', current?.step.focus ?? null);
    if (!current) return;
    const { lesson, number, index, step } = current;
    setText(
      title,
      t('lessons.heading', { n: number, count: LESSONS.length, title: t(lesson.titleKey) }),
    );
    setText(count, t('lessons.step', { n: index + 1, count: lesson.steps.length }));
    setText(text, t(step.textKey));
    setText(hint, step.focus ? t(`lessons.focus.${step.focus}`) : '');
    hint.hidden = !step.focus;
    buttonSet.render();
  };
  render();
  const unsubscribe = store.subscribe((state) => state, render);

  return () => {
    unsubscribe();
    buttonSet.dispose();
    if (page) setAttr(page, 'data-lesson-focus', null);
    root.remove();
  };
}
