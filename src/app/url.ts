// AppState ⇄ URL hash, so that a configuration can be sent to a friend as a link.
//
// The hash has up to three parts, joined with `&`:
//
//   #v1=<tokens>                        a view, outside the lessons
//   #lesson=<id>&step=<n>               step n (counted from 1) of a lesson, as the lesson
//                                       shows it
//   #lesson=<id>&step=<n>&v1=<tokens>   that step's text with a view that the user changed
//                                       (stepped on, moved a slider, turned the camera)
//
// With a lesson and a view, the view is shown as the link says and the lesson only decides
// which text is open; tokens missing from the view come from the lesson step. The short
// lesson form is written exactly when the view is the step's own, so a copied link always
// shows what the sender saw. An unknown lesson id is ignored (the view, if any, is shown
// without a lesson); a step that is not a number gives step 1, a step beyond the lesson its
// last step.
//
// View, version 1:  v1=<token>_<token>_…   Every token is one key letter and a value, and
// only uses characters that survive being pasted into chats and mails: A–Z a–z 0–9 . , -
//
//   p<style>-<mount>  one per panel. style: w e c wx ex (built-in) or u + four letters for
//                     custom (knit entry, knit wrap, purl entry, purl wrap; entry f|b|l,
//                     wrap a = counter-clockwise | c = clockwise). mount: w | e.
//   f<st|ga|r1|r2|se> fabric (pattern)        m<f|r>  flat or round
//   n<int>            stitches                i<int>  stitches worked
//   y d t <number>    yarn diameter, needle diameter, tension
//   a<0|1>            needle follows the yarn weight
//   h<l|m|t|r|n>      highlight               e<a|l|d>  theme
//   g<0|1>            see-through needles     l<0|1>    link cameras
//   c<q|f|t|n|x>      camera preset, x = free
//   v<p|o><0|1>,<7 numbers>  free camera of one panel: projection, cut, position, target,
//                     view height. Only present with cx.
//
// Numbers are written with at most three decimals. Language, playing and speed are not part
// of a link. Decoding never throws: whatever is missing or invalid gets its default.

import type { StyleHalf } from '../core';
import type { CameraState } from '../render3d';
import { lessonState } from './lessons/position';
import { DEFAULT_STATE, normalize, styleId } from './state';
import type { AppState, CameraChoice, Highlight, PanelConfig, StyleId, ThemeChoice } from './state';

export const URL_VERSION = 'v1';

type Codes<T extends string> = Readonly<Record<T, string>>;

const STYLE: Codes<Exclude<StyleId, 'custom'>> = {
  western: 'w',
  eastern: 'e',
  combination: 'c',
  westernCrossed: 'wx',
  easternCrossed: 'ex',
};
const ENTRY: Codes<StyleHalf['entry']> = { front: 'f', back: 'b', leading: 'l' };
const WRAP: Codes<StyleHalf['wrap']> = { ccw: 'a', cw: 'c' };
const MOUNT: Codes<PanelConfig['castOnMount']> = { western: 'w', eastern: 'e' };
const PATTERN: Codes<AppState['pattern']> = {
  stockinette: 'st',
  garter: 'ga',
  rib1x1: 'r1',
  rib2x2: 'r2',
  seed: 'se',
};
const MODE: Codes<AppState['mode']> = { flat: 'f', round: 'r' };
const HIGHLIGHT: Codes<Highlight> = {
  leadingLeg: 'l',
  mount: 'm',
  twist: 't',
  row: 'r',
  none: 'n',
};
const THEME: Codes<ThemeChoice> = { auto: 'a', light: 'l', dark: 'd' };
const CAMERA: Codes<CameraChoice> = {
  threeQuarter: 'q',
  front: 'f',
  top: 't',
  needleAxis: 'n',
  free: 'x',
};
const PROJECTION: Codes<CameraState['projection']> = { perspective: 'p', orthographic: 'o' };

function lookup<T extends string>(codes: Codes<T>, code: string | undefined): T | undefined {
  return (Object.keys(codes) as T[]).find((key) => codes[key] === code);
}

const number = (value: number): string => String(Math.round(value * 1000) / 1000);
const flag = (value: boolean): string => (value ? '1' : '0');

function encodePanel(panel: PanelConfig): string {
  const id = styleId(panel.style);
  const { knit, purl } = panel.style;
  const style =
    id === 'custom'
      ? `u${ENTRY[knit.entry]}${WRAP[knit.wrap]}${ENTRY[purl.entry]}${WRAP[purl.wrap]}`
      : STYLE[id];
  return `p${style}-${MOUNT[panel.castOnMount]}`;
}

function encodeCamera(camera: CameraState): string {
  const numbers = [...camera.position, ...camera.target, camera.viewHeight].map(number);
  return `v${PROJECTION[camera.projection]}${flag(camera.cutAtLeftTip)},${numbers.join(',')}`;
}

/** The `v1=…` part of the hash: everything of a state that a link carries, but the lesson. */
export function encodeView(state: AppState): string {
  const { params, view } = state;
  const tokens = [
    ...state.panels.map(encodePanel),
    `f${PATTERN[state.pattern]}`,
    `m${MODE[state.mode]}`,
    `n${String(state.stitches)}`,
    `i${String(state.stepIndex)}`,
    `y${number(params.yarnDiameter)}`,
    `d${number(params.needleDiameter)}`,
    `t${number(params.tension)}`,
    `a${flag(state.needleAuto)}`,
    `h${HIGHLIGHT[view.highlight]}`,
    `e${THEME[view.theme]}`,
    `g${flag(view.seeThroughNeedles)}`,
    `l${flag(view.linkCameras)}`,
    `c${CAMERA[view.camera]}`,
    ...(view.camera === 'free' ? view.freeCameras.map(encodeCamera) : []),
  ];
  return `${URL_VERSION}=${tokens.join('_')}`;
}

function decodePanel(value: string): unknown {
  const [style = '', mount] = value.split('-');
  const custom = /^u([fbl])([ac])([fbl])([ac])$/.exec(style);
  return {
    style: custom
      ? {
          id: 'custom',
          knit: { entry: lookup(ENTRY, custom[1]), wrap: lookup(WRAP, custom[2]) },
          purl: { entry: lookup(ENTRY, custom[3]), wrap: lookup(WRAP, custom[4]) },
        }
      : { id: lookup(STYLE, style) },
    castOnMount: lookup(MOUNT, mount),
  };
}

function decodeCamera(value: string): unknown {
  const [head = '', ...rest] = value.split(',');
  const n = rest.map((text) => (text === '' ? NaN : Number(text)));
  return {
    projection: lookup(PROJECTION, head[0]),
    cutAtLeftTip: head[1] === '1',
    position: n.slice(0, 3),
    target: n.slice(3, 6),
    viewHeight: n[6],
  };
}

const decodeNumber = (value: string): number | undefined =>
  value === '' ? undefined : Number(value);
const decodeFlag = (value: string): boolean | undefined =>
  value === '1' ? true : value === '0' ? false : undefined;

/** The hash for a state, without the leading `#`. */
export function encodeState(state: AppState): string {
  const view = encodeView(state);
  if (!state.lesson) return view;
  const lesson = `lesson=${state.lesson.id}&step=${String(state.lesson.step + 1)}`;
  // What `decodeState` makes of the short form must be this very view.
  return encodeView(lessonState(state.lesson, DEFAULT_STATE)) === view
    ? lesson
    : `${lesson}&${view}`;
}

/**
 * Whether the view is the one the current lesson step set up, apart from what belongs to the
 * user (language, playback, speed, theme).
 */
export function atLessonStep(state: AppState): boolean {
  return (
    state.lesson !== null && encodeView(lessonState(state.lesson, state)) === encodeView(state)
  );
}

/**
 * The state a hash stands for (with or without the leading `#`). What the hash does not say,
 * including language and playback, comes from `defaults` (or, with a lesson, from the lesson
 * step); an unknown version or garbage gives `defaults` itself, normalised and without a
 * lesson: whether a lesson is open is always decided by the link.
 */
export function decodeState(hash: string, defaults: AppState): AppState {
  let text = hash.startsWith('#') ? hash.slice(1) : hash;
  try {
    // Some programs percent-encode the commas when a link is pasted.
    text = decodeURIComponent(text);
  } catch {
    // Not valid percent-encoding: read it as it is.
  }
  let lessonId: string | undefined;
  let stepText = '';
  let viewText: string | undefined;
  for (const part of text.split('&')) {
    const cut = part.indexOf('=');
    const key = part.slice(0, Math.max(0, cut));
    const value = part.slice(cut + 1);
    if (key === 'lesson') lessonId = value;
    else if (key === 'step') stepText = value;
    else if (key === URL_VERSION) viewText = value;
  }
  // A link decides whether a lesson is open; `lessonState` drops a lesson that does not exist.
  const base =
    lessonId === undefined
      ? normalize({ ...defaults, lesson: null })
      : lessonState(
          { id: lessonId, step: /^\d+$/.test(stepText) ? Number(stepText) - 1 : 0 },
          defaults,
        );
  if (viewText === undefined) return base;

  const panels: unknown[] = [];
  const freeCameras: unknown[] = [];
  const params: Record<string, unknown> = {};
  const view: Record<string, unknown> = { freeCameras };
  const state: Record<string, unknown> = { panels, params, view };
  for (const token of viewText.split('_')) {
    const value = token.slice(1);
    switch (token[0]) {
      case 'p':
        panels.push(decodePanel(value));
        break;
      case 'f':
        state['pattern'] = lookup(PATTERN, value);
        break;
      case 'm':
        state['mode'] = lookup(MODE, value);
        break;
      case 'n':
        state['stitches'] = decodeNumber(value);
        break;
      case 'i':
        state['stepIndex'] = decodeNumber(value);
        break;
      case 'y':
        params['yarnDiameter'] = decodeNumber(value);
        break;
      case 'd':
        params['needleDiameter'] = decodeNumber(value);
        break;
      case 't':
        params['tension'] = decodeNumber(value);
        break;
      case 'a':
        state['needleAuto'] = decodeFlag(value);
        break;
      case 'h':
        view['highlight'] = lookup(HIGHLIGHT, value);
        break;
      case 'e':
        view['theme'] = lookup(THEME, value);
        break;
      case 'g':
        view['seeThroughNeedles'] = decodeFlag(value);
        break;
      case 'l':
        view['linkCameras'] = decodeFlag(value);
        break;
      case 'c':
        view['camera'] = lookup(CAMERA, value);
        break;
      case 'v':
        freeCameras.push(decodeCamera(value));
        break;
      default:
      // Unknown token (a later version may add some): ignore.
    }
  }
  if (panels.length === 0) delete state['panels'];
  return normalize(
    {
      ...state,
      lesson: base.lesson,
      locale: base.locale,
      playing: base.playing,
      speed: base.speed,
    },
    base,
  );
}
