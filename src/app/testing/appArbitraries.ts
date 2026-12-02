// Test support: fast-check generators for valid AppStates.

import fc from 'fast-check';

import { STYLES } from '../../core';
import type { Style, StyleHalf } from '../../core';
import type { CameraState } from '../../render3d';
import { LESSONS } from '../lessons';
import type { LessonPosition } from '../lessons';
import {
  CAMERA_PRESETS,
  ENTRIES,
  HIGHLIGHTS,
  LOCALES,
  MAX_ROWS,
  MODES,
  MOUNTS,
  PATTERN_NAMES,
  SLIDER_RANGES,
  SPEEDS,
  STITCH_RANGE,
  THEME_CHOICES,
  WRAPS,
} from '../state';
import type { AppState, PanelConfig } from '../state';

/** A number with at most three decimals, which is what a link keeps. */
const decimal = (min: number, max: number): fc.Arbitrary<number> =>
  fc
    .integer({ min: Math.ceil(min * 1000), max: Math.floor(max * 1000) })
    .map((thousandths) => thousandths / 1000);

const half = (): fc.Arbitrary<StyleHalf> =>
  fc.record({ entry: fc.constantFrom(...ENTRIES), wrap: fc.constantFrom(...WRAPS) });

const style = (): fc.Arbitrary<Style> =>
  fc.oneof(
    fc.constantFrom(...Object.values(STYLES)),
    fc.record({ id: fc.constant('custom'), knit: half(), purl: half() }),
  );

const panel = (): fc.Arbitrary<PanelConfig> =>
  fc.record({ style: style(), castOnMount: fc.constantFrom(...MOUNTS) });

const vec3 = (): fc.Arbitrary<readonly [number, number, number]> =>
  fc.tuple(decimal(-500, 500), decimal(-500, 500), decimal(-500, 500));

const cameraState = (): fc.Arbitrary<CameraState> =>
  fc.record({
    projection: fc.constantFrom('perspective' as const, 'orthographic' as const),
    position: vec3(),
    target: vec3(),
    viewHeight: decimal(0.001, 2000),
    cutAtLeftTip: fc.boolean(),
  });

/** No lesson, or any step of any lesson. */
const lessonPosition = (): fc.Arbitrary<LessonPosition | null> =>
  fc.option(
    fc
      .constantFrom(...LESSONS)
      .chain((lesson) =>
        fc.record({ id: fc.constant(lesson.id), step: fc.nat(lesson.steps.length - 1) }),
      ),
  );

/** Any state the app can be in. */
export const appState = (): fc.Arbitrary<AppState> =>
  fc
    .record({
      panels: fc.oneof(fc.tuple(panel()), fc.tuple(panel(), panel())),
      pattern: fc.constantFrom(...PATTERN_NAMES),
      mode: fc.constantFrom(...MODES),
      stitches: fc.integer(STITCH_RANGE),
      progress: fc.double({ min: 0, max: 1, noNaN: true }),
      params: fc.record({
        yarnDiameter: decimal(SLIDER_RANGES.yarnDiameter.min, SLIDER_RANGES.yarnDiameter.max),
        needleDiameter: decimal(SLIDER_RANGES.needleDiameter.min, SLIDER_RANGES.needleDiameter.max),
        tension: decimal(SLIDER_RANGES.tension.min, SLIDER_RANGES.tension.max),
      }),
      needleAuto: fc.boolean(),
      highlight: fc.constantFrom(...HIGHLIGHTS),
      theme: fc.constantFrom(...THEME_CHOICES),
      seeThroughNeedles: fc.boolean(),
      camera: fc.constantFrom(...CAMERA_PRESETS, 'free' as const),
      linkCameras: fc.boolean(),
      poses: fc.tuple(cameraState(), cameraState()),
      lesson: lessonPosition(),
      locale: fc.constantFrom(...LOCALES),
      playing: fc.boolean(),
      speed: fc.constantFrom(...SPEEDS),
    })
    .map(
      ({ progress, highlight, theme, seeThroughNeedles, camera, linkCameras, poses, ...rest }) => ({
        ...rest,
        stepIndex: Math.round(progress * rest.stitches * MAX_ROWS),
        view: {
          highlight,
          theme,
          seeThroughNeedles,
          camera,
          linkCameras,
          freeCameras: camera === 'free' ? poses.slice(0, rest.panels.length) : [],
        },
      }),
    );
