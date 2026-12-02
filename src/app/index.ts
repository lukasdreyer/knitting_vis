// Public interface of the app layer. See docs/plans/06-ui-app.md.

export { mountApp } from './app';
export type { App, AppInit } from './app';
export type { AppState, PanelConfig, ViewState } from './state';
export { DEFAULT_STATE } from './state';
export { decodeState, encodeState } from './url';
export { LESSONS } from './lessons';
export type { Lesson, LessonPosition, LessonStep } from './lessons';
