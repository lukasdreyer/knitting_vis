// Moving through the lessons: the state a step shows, and the actions of the lesson card.

import { DEFAULT_STATE, normalize } from '../state';
import type { AppState } from '../state';
import type { Store } from '../store';
import { LESSONS } from './lessons';
import type { Lesson, LessonPosition, LessonStep } from './types';

export function lessonById(id: string): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.id === id);
}

/** The lesson and step the state is at, if any. */
export function currentStep(
  state: Pick<AppState, 'lesson'>,
): { lesson: Lesson; number: number; index: number; step: LessonStep } | null {
  const lesson = state.lesson ? lessonById(state.lesson.id) : undefined;
  const step = lesson?.steps[state.lesson?.step ?? 0];
  if (!lesson || !step || !state.lesson) return null;
  return { lesson, number: LESSONS.indexOf(lesson) + 1, index: state.lesson.step, step };
}

/**
 * The state step `index` of `lesson` shows: the app's defaults with the step's patch. What
 * belongs to the user and not to the lesson (language, playback, speed, theme) is taken from
 * `local`. A step outside the lesson gives the nearest one.
 */
export function stepState(lesson: Lesson, index: number, local: AppState): AppState {
  const step = Math.min(lesson.steps.length - 1, Math.max(0, index));
  const { params, view, ...rest } = lesson.steps[step]!.state;
  return normalize({
    ...DEFAULT_STATE,
    ...rest,
    params: { ...DEFAULT_STATE.params, ...params },
    view: { ...DEFAULT_STATE.view, ...view, theme: local.view.theme },
    lesson: { id: lesson.id, step },
    locale: local.locale,
    playing: local.playing,
    speed: local.speed,
  });
}

/** `stepState` for a position; an unknown lesson gives `local` without a lesson. */
export function lessonState(position: LessonPosition, local: AppState): AppState {
  const lesson = lessonById(position.id);
  return lesson ? stepState(lesson, position.step, local) : normalize({ ...local, lesson: null });
}

/** Shows a step of a lesson; playback stops. */
export function showStep(store: Store<AppState>, position: LessonPosition): void {
  store.set((state) => ({ ...lessonState(position, state), playing: false }));
}

/** The step after the current one, or the first step of the next lesson; null at the very end. */
export function positionAfter(position: LessonPosition): LessonPosition | null {
  const index = LESSONS.findIndex((lesson) => lesson.id === position.id);
  const lesson = LESSONS[index];
  if (!lesson) return null;
  if (position.step + 1 < lesson.steps.length) return { id: lesson.id, step: position.step + 1 };
  const next = LESSONS[index + 1];
  return next ? { id: next.id, step: 0 } : null;
}

/** The step before the current one, or the last step of the lesson before; null at the start. */
export function positionBefore(position: LessonPosition): LessonPosition | null {
  const index = LESSONS.findIndex((lesson) => lesson.id === position.id);
  const lesson = LESSONS[index];
  if (!lesson) return null;
  if (position.step > 0) return { id: lesson.id, step: position.step - 1 };
  const previous = LESSONS[index - 1];
  return previous ? { id: previous.id, step: previous.steps.length - 1 } : null;
}

/** Ends the lesson. Everything else stays as it is: the view becomes a sandbox. */
export function leaveLesson(store: Store<AppState>): void {
  store.set({ lesson: null });
}
