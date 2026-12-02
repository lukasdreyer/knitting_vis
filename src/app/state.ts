// The one serialisable state object of the app, its defaults and limits, and `normalize`,
// which turns anything of roughly the right shape into a valid state. Pure: no DOM.
// See docs/plans/06-ui-app.md.

import { PATTERNS, STYLES } from '../core';
import type { Entry, Mode, Mount, PatternName, Style, StyleHalf, StyleName, Wrap } from '../core';
import { DEFAULT_PARAMS, PARAM_RANGES, YARN_WEIGHTS } from '../geometry';
import type { PhysicalParams, Vec3, YarnWeight } from '../geometry';
import type { Theme } from '../palette';
import type { CameraPreset, CameraState, ViewOptions } from '../render3d';
// Not from './lessons' (the index): that also has the code that builds on this file.
import { LESSONS } from './lessons/lessons';
import type { LessonPosition } from './lessons/types';

export type Locale = 'de' | 'en';
export type StyleId = StyleName | 'custom';
export type ThemeChoice = 'auto' | Theme;
export type Highlight = ViewOptions['highlight'];
export type CameraChoice = CameraPreset | 'free';

export interface PanelConfig {
  /** A built-in style (its id is a `StyleName`) or one with the id `custom`. */
  readonly style: Style;
  readonly castOnMount: Mount;
}

export type Panels = readonly [PanelConfig] | readonly [PanelConfig, PanelConfig];

export interface ViewState {
  readonly highlight: Highlight;
  readonly theme: ThemeChoice;
  /** Draw the needles half transparent, so the legs behind them show. */
  readonly seeThroughNeedles: boolean;
  readonly camera: CameraChoice;
  /** Compare view: moving one camera moves the other. */
  readonly linkCameras: boolean;
  /** Camera pose per panel; only used (and only shared in a link) while `camera` is `free`. */
  readonly freeCameras: readonly CameraState[];
}

export interface AppState {
  /** One view, or two to compare. */
  readonly panels: Panels;
  readonly pattern: PatternName;
  readonly mode: Mode;
  readonly stitches: number;
  /** Number of stitches worked so far. */
  readonly stepIndex: number;
  readonly params: PhysicalParams;
  /** The needle follows the yarn weight until the user moves the needle slider. */
  readonly needleAuto: boolean;
  readonly view: ViewState;
  /** The lesson step whose text is shown; null outside the lessons. */
  readonly lesson: LessonPosition | null;
  // Not part of a shared link:
  readonly locale: Locale;
  readonly playing: boolean;
  /** Stitches per second while playing. */
  readonly speed: number;
}

export const STYLE_IDS = [...(Object.keys(STYLES) as StyleName[]), 'custom'] as const;
export const PATTERN_NAMES = Object.keys(PATTERNS) as PatternName[];
export const MODES: readonly Mode[] = ['flat', 'round'];
export const MOUNTS: readonly Mount[] = ['western', 'eastern'];
export const ENTRIES: readonly StyleHalf['entry'][] = ['front', 'back', 'leading'];
export const WRAPS: readonly Wrap[] = ['ccw', 'cw'];
export const HIGHLIGHTS: readonly Highlight[] = ['leadingLeg', 'mount', 'twist', 'row', 'none'];
export const CAMERA_PRESETS: readonly CameraPreset[] = [
  'threeQuarter',
  'front',
  'top',
  'needleAxis',
];
export const THEME_CHOICES: readonly ThemeChoice[] = ['auto', 'light', 'dark'];
export const LOCALES: readonly Locale[] = ['de', 'en'];
export const SPEEDS: readonly number[] = [0.5, 1, 2, 4];

export const STITCH_RANGE = { min: 4, max: 30 } as const;
/** Rows that can be knitted above the foundation row. */
export const MAX_ROWS = 10;
/** Opacity of the needles while `seeThroughNeedles` is on. */
export const SEE_THROUGH_OPACITY = 0.35;

/**
 * Slider ranges. The yarn slider stops at 3 mm although the geometry accepts up to 8 mm:
 * the value is the effective (compressed) diameter, and no hand-knitting yarn packs thicker.
 */
export const SLIDER_RANGES: Readonly<
  Record<
    keyof PhysicalParams,
    { readonly min: number; readonly max: number; readonly step: number }
  >
> = {
  yarnDiameter: { min: PARAM_RANGES.yarnDiameter.min, max: 3, step: 0.05 },
  needleDiameter: { ...PARAM_RANGES.needleDiameter, step: 0.25 },
  tension: { ...PARAM_RANGES.tension, step: 0.05 },
};

export const maxSteps = (stitches: number): number => stitches * MAX_ROWS;

export const DEFAULT_STATE: AppState = {
  panels: [{ style: STYLES.western, castOnMount: 'western' }],
  pattern: 'stockinette',
  mode: 'flat',
  stitches: 8,
  // Two rows done and three stitches into the third: fabric, both needles in use.
  stepIndex: 19,
  params: DEFAULT_PARAMS,
  needleAuto: true,
  view: {
    highlight: 'leadingLeg',
    theme: 'auto',
    seeThroughNeedles: false,
    camera: 'threeQuarter',
    linkCameras: true,
    freeCameras: [],
  },
  lesson: null,
  locale: 'en',
  playing: false,
  speed: 1,
};

export const styleId = (style: Style): StyleId =>
  (STYLE_IDS as readonly string[]).includes(style.id) ? (style.id as StyleId) : 'custom';

/** The style for a choice in the style list; `custom` starts from the halves of `from`. */
export function styleFor(id: StyleId, from: Style): Style {
  return id === 'custom' ? { id: 'custom', knit: from.knit, purl: from.purl } : STYLES[id];
}

/** The yarn-weight preset with this yarn diameter, if any. */
export function yarnWeightOf(yarnDiameter: number): YarnWeight | undefined {
  return YARN_WEIGHTS.find((weight) => Math.abs(weight.yarnDiameter - yarnDiameter) < 1e-9);
}

/** The second panel a fresh compare view starts with: another style than the first panel's. */
export function comparePartner(first: PanelConfig): PanelConfig {
  const style = first.style.id === 'western' ? STYLES.combination : STYLES.western;
  return { style, castOnMount: first.castOnMount };
}

/** Keeps the position within the row when the number of stitches changes. */
export function stepIndexForStitches(stepIndex: number, from: number, to: number): number {
  const rows = Math.floor(stepIndex / from);
  const inRow = Math.min(stepIndex % from, to - 1);
  return Math.min(rows * to + inRow, maxSteps(to));
}

// ── normalisation ───────────────────────────────────────────────────────────────────────

type Loose = Readonly<Record<string, unknown>>;

const isRecord = (value: unknown): value is Loose => typeof value === 'object' && value !== null;

const oneOf = <T>(values: readonly T[], value: unknown, fallback: T): T =>
  values.includes(value as T) ? (value as T) : fallback;

const finite = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const bool = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;

function half(value: unknown, fallback: StyleHalf): StyleHalf {
  if (!isRecord(value)) return fallback;
  return {
    entry: oneOf<Entry | 'leading'>(ENTRIES, value['entry'], fallback.entry),
    wrap: oneOf(WRAPS, value['wrap'], fallback.wrap),
  };
}

function panel(value: unknown, fallback: PanelConfig): PanelConfig {
  if (!isRecord(value)) return fallback;
  const style = isRecord(value['style']) ? value['style'] : {};
  const id = oneOf<StyleId>(STYLE_IDS, style['id'], styleId(fallback.style));
  return {
    // A built-in id always means the built-in halves.
    style:
      id === 'custom'
        ? {
            id,
            knit: half(style['knit'], fallback.style.knit),
            purl: half(style['purl'], fallback.style.purl),
          }
        : STYLES[id],
    castOnMount: oneOf(MOUNTS, value['castOnMount'], fallback.castOnMount),
  };
}

function vec3(value: unknown): Vec3 | null {
  if (!Array.isArray(value) || value.length !== 3) return null;
  const [x, y, z] = value as unknown[];
  if (![x, y, z].every((c) => typeof c === 'number' && Number.isFinite(c))) return null;
  return [x as number, y as number, z as number];
}

function cameraState(value: unknown): CameraState | null {
  if (!isRecord(value)) return null;
  const position = vec3(value['position']);
  const target = vec3(value['target']);
  const viewHeight = finite(value['viewHeight'], 0);
  if (!position || !target || viewHeight <= 0) return null;
  return {
    projection: oneOf(['perspective', 'orthographic'] as const, value['projection'], 'perspective'),
    position,
    target,
    viewHeight,
    cutAtLeftTip: bool(value['cutAtLeftTip'], false),
  };
}

/** A known lesson and one of its steps; `null` stays, anything else invalid gives `fallback`. */
function lessonPosition(value: unknown, fallback: LessonPosition | null): LessonPosition | null {
  if (value === null) return null;
  if (!isRecord(value)) return fallback;
  const lesson = LESSONS.find((candidate) => candidate.id === value['id']);
  if (!lesson) return fallback;
  return {
    id: lesson.id,
    step: clamp(Math.round(finite(value['step'], 0)), 0, lesson.steps.length - 1),
  };
}

/**
 * A valid `AppState` from any value: every field that is missing or invalid gets its default,
 * numbers are brought into range. Never throws.
 */
export function normalize(input: unknown, defaults: AppState = DEFAULT_STATE): AppState {
  const raw = isRecord(input) ? input : {};
  const rawPanels = Array.isArray(raw['panels']) ? (raw['panels'] as unknown[]) : [];
  const first = panel(rawPanels[0], defaults.panels[0]);
  const panels: Panels =
    rawPanels.length >= 2
      ? [first, panel(rawPanels[1], defaults.panels[1] ?? comparePartner(first))]
      : [first];

  const stitches = clamp(
    Math.round(finite(raw['stitches'], defaults.stitches)),
    STITCH_RANGE.min,
    STITCH_RANGE.max,
  );
  const rawParams = isRecord(raw['params']) ? raw['params'] : {};
  const param = (key: keyof PhysicalParams): number =>
    clamp(
      finite(rawParams[key], defaults.params[key]),
      SLIDER_RANGES[key].min,
      SLIDER_RANGES[key].max,
    );

  const rawView = isRecord(raw['view']) ? raw['view'] : {};
  const cameras = (
    Array.isArray(rawView['freeCameras']) ? (rawView['freeCameras'] as unknown[]) : []
  )
    .slice(0, panels.length)
    .map(cameraState);
  const freeCameras = cameras.filter((camera) => camera !== null);
  // A free camera needs a pose for every panel; otherwise fall back to the default preset.
  const hasPoses = freeCameras.length === panels.length;
  const camera = oneOf<CameraChoice>(
    [...CAMERA_PRESETS, 'free'],
    rawView['camera'],
    defaults.view.camera,
  );

  return {
    panels,
    pattern: oneOf(PATTERN_NAMES, raw['pattern'], defaults.pattern),
    mode: oneOf(MODES, raw['mode'], defaults.mode),
    stitches,
    stepIndex: clamp(
      Math.round(finite(raw['stepIndex'], defaults.stepIndex)),
      0,
      maxSteps(stitches),
    ),
    params: {
      yarnDiameter: param('yarnDiameter'),
      needleDiameter: param('needleDiameter'),
      tension: param('tension'),
    },
    needleAuto: bool(raw['needleAuto'], defaults.needleAuto),
    view: {
      highlight: oneOf(HIGHLIGHTS, rawView['highlight'], defaults.view.highlight),
      theme: oneOf(THEME_CHOICES, rawView['theme'], defaults.view.theme),
      seeThroughNeedles: bool(rawView['seeThroughNeedles'], defaults.view.seeThroughNeedles),
      camera: camera === 'free' && !hasPoses ? DEFAULT_STATE.view.camera : camera,
      linkCameras: bool(rawView['linkCameras'], defaults.view.linkCameras),
      freeCameras: camera === 'free' && hasPoses ? freeCameras : [],
    },
    lesson: lessonPosition(raw['lesson'], defaults.lesson),
    locale: oneOf(LOCALES, raw['locale'], defaults.locale),
    playing: bool(raw['playing'], defaults.playing),
    speed: oneOf(SPEEDS, raw['speed'], defaults.speed),
  };
}
