// The shape of a lesson: data only. See docs/plans/08-lessons.md.

import type { Entry, Kind, Mount, ScenarioName, StitchOp } from '../../core';
import type { PhysicalParams, YarnWeight } from '../../geometry';
import type { TextKey } from '../i18n';
import type { AppState, ViewState } from '../state';

/** Where the user is in the lessons. Part of the `AppState`; `step` counts from 0. */
export interface LessonPosition {
  readonly id: string;
  readonly step: number;
}

/**
 * What a lesson step sets. Everything it does not mention gets the app's default, so a step
 * shows the same picture however the user arrived at it. Language, speed and theme are the
 * user's own and stay.
 */
export type LessonPatch = Partial<
  Pick<AppState, 'panels' | 'pattern' | 'mode' | 'stitches' | 'stepIndex' | 'needleAuto'>
> & {
  readonly params?: Partial<PhysicalParams>;
  readonly view?: Partial<Pick<ViewState, 'highlight' | 'camera' | 'seeThroughNeedles'>>;
};

/** The part of the page a step is about; it is pointed out while the step is shown. */
export type LessonFocus = 'view' | 'diagram' | 'controls';

/** What a step's text says about the knitting of one view. Checked in lessons.test.ts. */
export interface PanelClaims {
  /** Every loop on the needles has this mount, or the mounts alternate from loop to loop. */
  readonly mountsOnNeedles?: Mount | 'alternating';
  /** The loop that is worked next and the stitch that will work it. */
  readonly next?: {
    readonly mount?: Mount;
    readonly kind?: Kind;
    readonly entry?: Entry;
    readonly twists?: boolean;
  };
  /** The stitch made last, the mount of its new loop, and whether it twisted the old loop. */
  readonly last?: Partial<StitchOp> & { readonly mount?: Mount; readonly twistedOld?: boolean };
  /** Number of twisted loops in the whole fabric. */
  readonly twisted?: number;
  /** Twisted loops per row (0 is the cast-on): all loops of the row, none, or a number. */
  readonly twistedInRow?: Readonly<Record<number, 'all' | 'none' | number>>;
  /** Every loop of the row has this mount. */
  readonly mountInRow?: Readonly<Record<number, Mount>>;
  /** Every stitch of the row went into this leg. */
  readonly entryInRow?: Readonly<Record<number, Entry>>;
  /** Every stitch made so far is of this kind. */
  readonly onlyKind?: Kind;
  /** Both kinds of stitch occur, and every loop has the mount given for the kind that made it. */
  readonly mountByKind?: Readonly<Record<Kind, Mount>>;
  /**
   * The view shows this teaching scenario of the domain document (same loops as the scenario
   * run for as many stitches), and its expectation holds for every worked loop.
   */
  readonly scenario?: ScenarioName;
  /** A loop is twisted exactly when it was made by a purl and worked by a purl. */
  readonly twistedIffPurlOnPurl?: true;
}

/** What a step's text says. Every statement of fact in the text needs a claim here. */
export interface StepClaims {
  /** One entry per view, in order. */
  readonly panels?: readonly PanelClaims[];
  /** Both views have the same fabric: the same faces and the same twisted loops. */
  readonly sameFabric?: true;
  /** The notes every view shows. When left out: none. */
  readonly warnings?: readonly ('clamped' | 'overlap')[];
  /** Yarn, needle and tension are exactly these. */
  readonly params?: PhysicalParams;
  /** The yarn is this yarn weight on its usual needle. */
  readonly yarnWeight?: YarnWeight['name'];
  /** Stitch width and row height, measured in the scene, against another step of the lesson. */
  readonly size?: {
    /** Index of the step to compare with. */
    readonly than: number;
    readonly width?: 'larger' | 'smaller';
    readonly height?: 'larger' | 'smaller';
    /** Stitch width of this step divided by that of the other: lowest and highest value. */
    readonly widthRatio?: readonly [number, number];
  };
  /** The stitches are as narrow as with the thinnest needle: the yarn sets the width. */
  readonly narrowestForYarn?: true;
}

export interface LessonStep {
  readonly textKey: TextKey;
  readonly state: LessonPatch;
  readonly focus?: LessonFocus;
  readonly expect?: StepClaims;
}

export interface Lesson {
  /** Used in links: lower-case letters and hyphens only. */
  readonly id: string;
  readonly titleKey: TextKey;
  readonly steps: readonly LessonStep[];
}
