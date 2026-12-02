// YarnScene → DiagramModel: the cross-section of one live loop, seen along its needle.
// Pure; no DOM. See docs/plans/05-diagram.md.
//
// Orientation of the picture. The viewer looks at the tip of the needle the loop sits on, the
// tip pointing at the viewer, and the picture is turned so that the knitter's front (+z) is at
// the bottom. Nothing is mirrored. Because the two needles point at each other, the two views
// differ in where "up" is:
//   left needle  (tip towards +x): world up is on the LEFT of the picture, the fabric hangs to the right;
//   right needle (tip towards −x): world up is on the RIGHT of the picture, the fabric hangs to the left.
// One picture unit is one millimetre; the needle axis is at the origin.
//
// Everything about the loop is measured from the projected yarn curve. `Loop.mount` is never
// read; the tests compare the measured side with it.

import type { KnitState, LoopId, Mount, Wrap } from '../core/types';
import type { Vec3, YarnScene, YarnSpan } from '../geometry';
import { cross, dot, normalize, scale, sub } from '../geometry/vec3';
import type { DiagramKey } from './i18n';

export type Side = 'front' | 'back';
export type Point2 = readonly [number, number];

export interface DiagramLeg {
  readonly part: 'leadingLeg' | 'trailingLeg';
  /** Cross-section of the leg where it leaves the needle. */
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  /** Side of the needle axis on which the leg leaves the needle; measured. */
  readonly side: Side;
  /** Centre-line of the leg from the needle down into the fabric. */
  readonly d: string;
  /** Whether this is the leg nearer the needle tip, that is, nearer the viewer. */
  readonly near: boolean;
}

export interface DiagramLabel {
  readonly key: DiagramKey;
  readonly x: number;
  readonly y: number;
  readonly anchor: 'start' | 'middle' | 'end';
}

export interface DiagramModel {
  readonly loopId: LoopId;
  /** The needle the loop sits on; decides where "up" is in the picture (see above). */
  readonly needleId: 'left' | 'right';
  /** Mount as the picture shows it: Western when the leading leg is in front. Measured. */
  readonly mount: Mount;
  readonly needle: { readonly cx: number; readonly cy: number; readonly r: number };
  /** Yarn centre-line over the needle, as an SVG path of straight segments. */
  readonly arc: { readonly d: string };
  /** Stroke width of every yarn path: the yarn diameter. */
  readonly yarnWidth: number;
  /** Line-work size for things that are not to scale (arrow, outlines); see UNIT_MIN. */
  readonly unit: number;
  /** Leading leg first. */
  readonly legs: readonly [DiagramLeg, DiagramLeg];
  /** The part of the working yarn that passes near the needle, and its measured side. */
  readonly workingYarn: { readonly d: string; readonly side: Side } | null;
  /**
   * How the loop was wrapped; only for the loop made last, and only while the yarn runs
   * through it towards the needle tip as it did when it was wrapped. `d` is the shaft
   * (walked in the direction of the wrap), `head` the closed outline of the arrowhead.
   */
  readonly wrapArrow: { readonly d: string; readonly head: string; readonly wrap: Wrap } | null;
  readonly labels: readonly DiagramLabel[];
  /** Text height in picture units, chosen relative to the size of the picture. */
  readonly fontSize: number;
  readonly viewBox: readonly [number, number, number, number];
}

export type DiagramErrorCode = 'unknownLoop' | 'notOnNeedle';

/** Thrown by `buildDiagramModel` for a loop it cannot draw. */
export class DiagramError extends Error {
  readonly code: DiagramErrorCode;
  readonly loopId: LoopId;

  constructor(code: DiagramErrorCode, loopId: LoopId) {
    super(
      code === 'unknownLoop'
        ? `Loop ${loopId} does not exist in this state and scene.`
        : `Loop ${loopId} is not on a needle; the cross-section exists for live loops only.`,
    );
    this.name = 'DiagramError';
    this.code = code;
    this.loopId = loopId;
  }
}

// ── Layout constants ────────────────────────────────────────────────────
// Lengths are in "units": the yarn diameter, but at least UNIT_MIN of the radius of the loop
// on the needle, so that arrow and spacing stay visible when the yarn is very thin.

const UNIT_MIN = 0.25;
/** How far around the loop the working yarn is still drawn. */
const WORKING_REACH = 2.5;
/** Distance of the wrap arrow from the outside of the yarn on the needle. */
const ARROW_GAP = 0.9;
/** Length of the arrowhead. */
const ARROW_HEAD = 0.9;
/** Half the angle the wrap arrow spans, in radians. */
const ARROW_HALF_SPAN = (60 * Math.PI) / 180;
/** Text height as a fraction of the larger side of the drawing. */
const FONT_FRACTION = 0.052;
/** Room reserved for a label next to the thing it names, in text heights. */
const LABEL_WIDTH = 8;

const round = (value: number): number => {
  const rounded = Math.round(value * 1000) / 1000;
  return rounded === 0 ? 0 : rounded;
};

/** SVG path of straight segments through the points. */
export function polylinePath(points: readonly Point2[]): string {
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`).join(' ');
}

/** The points of a path written by `polylinePath` (also with a closing `Z`). */
export function pathPoints(d: string): Point2[] {
  const numbers = d.match(/-?\d+(\.\d+)?/g) ?? [];
  const points: Point2[] = [];
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    points.push([Number(numbers[i]), Number(numbers[i + 1])]);
  }
  return points;
}

/**
 * Turns made around the origin while walking the points, as they appear on the screen
 * (y pointing down): positive is counter-clockwise, negative clockwise.
 */
export function turnsOnScreen(points: readonly Point2[]): number {
  let angle = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!;
    const [bx, by] = points[i]!;
    // y is flipped, so the usual cross product changes sign.
    angle += Math.atan2(-(ax * by - ay * bx), ax * bx + ay * by);
  }
  return angle / (2 * Math.PI);
}

class Box {
  minX = Infinity;
  minY = Infinity;
  maxX = -Infinity;
  maxY = -Infinity;

  add(x: number, y: number, margin = 0): void {
    this.minX = Math.min(this.minX, x - margin);
    this.minY = Math.min(this.minY, y - margin);
    this.maxX = Math.max(this.maxX, x + margin);
    this.maxY = Math.max(this.maxY, y + margin);
  }

  addAll(points: readonly Point2[], margin: number): void {
    for (const [x, y] of points) this.add(x, y, margin);
  }

  contains([x, y]: Point2): boolean {
    return x >= this.minX && x <= this.maxX && y >= this.minY && y <= this.maxY;
  }
}

/**
 * Cross-section of the live loop `loopId`, looking at the tip of its needle.
 * Throws a `DiagramError` when the loop does not exist (`unknownLoop`) or is not on a needle
 * of the scene, for example because it has been worked (`notOnNeedle`).
 * `scene` must have been built from `state`.
 */
export function buildDiagramModel(
  scene: YarnScene,
  state: KnitState,
  loopId: LoopId,
): DiagramModel {
  const placement = scene.loops.get(loopId);
  const loop = state.loops.get(loopId);
  if (!placement || !loop) throw new DiagramError('unknownLoop', loopId);
  const needle = scene.needles.find((n) => n.id === placement.onNeedle);
  const spans = scene.yarn.spans.filter((span) => span.loopId === loopId);
  const head = spans.find((span) => span.part === 'head');
  if (!needle || !head) throw new DiagramError('notOnNeedle', loopId);

  // Picture axes: `down` is the knitter's front, `right` follows from looking at the tip.
  const axis = needle.direction;
  const down = normalize(sub([0, 0, 1], scale(axis, axis[2])));
  const right = cross(axis, down);
  const points = scene.yarn.points;
  const project = (p: Vec3): Point2 => {
    const rel = sub(p, placement.center);
    return [dot(rel, right), dot(rel, down)];
  };
  const projectSpan = (span: YarnSpan): Point2[] => {
    const out: Point2[] = [];
    for (let i = span.start; i <= span.end; i++) out.push(project(points[i]!));
    return out;
  };
  /** Position along the needle; larger is nearer the tip, that is, nearer the viewer. */
  const along = (index: number): number => dot(sub(points[index]!, needle.tip), axis);

  const yarnRadius = scene.yarn.radius;
  const yarnWidth = 2 * yarnRadius;
  const needleRadius = needle.diameter / 2;
  const unit = Math.max(yarnWidth, UNIT_MIN * (needleRadius + yarnWidth));

  // The legs: each shares one end with the head; that end is where it leaves the needle.
  const legAt = (part: DiagramLeg['part']) => {
    // A live loop of a scene always has both legs next to its head.
    const span = spans.find(
      (s) => s.part === part && (s.end === head.start || s.start === head.end),
    )!;
    const line = projectSpan(span);
    // Walk every leg from the needle downwards.
    const endsAtHead = span.end === head.start;
    if (endsAtHead) line.reverse();
    return { part, line, contactIndex: endsAtHead ? span.end : span.start };
  };
  const leading = legAt('leadingLeg');
  const trailing = legAt('trailingLeg');
  const leadingIsNear = along(leading.contactIndex) > along(trailing.contactIndex);
  const toLeg = (leg: ReturnType<typeof legAt>, near: boolean): DiagramLeg => {
    const [cx, cy] = leg.line[0]!;
    return {
      part: leg.part,
      cx: round(cx),
      cy: round(cy),
      r: yarnRadius,
      side: cy > 0 ? 'front' : 'back',
      d: polylinePath(leg.line),
      near,
    };
  };
  const legs = [toLeg(leading, leadingIsNear), toLeg(trailing, !leadingIsNear)] as const;
  const mount: Mount = legs[0].side === 'front' ? 'western' : 'eastern';
  const arcLine = projectSpan(head);

  // Extent of needle and loop; the working yarn and the labels are arranged around it.
  const core = new Box();
  core.add(0, 0, needleRadius);
  core.addAll(arcLine, yarnRadius);
  core.addAll(leading.line, yarnRadius);
  core.addAll(trailing.line, yarnRadius);
  const box = new Box();
  box.add(core.minX, core.minY);
  box.add(core.maxX, core.maxY);

  // World up points to one side of the picture; the fabric hangs to the other.
  const up = project([placement.center[0], placement.center[1] + 1, placement.center[2]]);
  const upSign = up[0] > 0 ? 1 : -1;

  // Working yarn: only the stretch that passes near this loop; it runs on for centimetres.
  let workingYarn: DiagramModel['workingYarn'] = null;
  const working = scene.yarn.spans.find((span) => span.part === 'working');
  if (working) {
    // Not beyond the ends of the legs: there the yarn is inside the fabric.
    const reach = WORKING_REACH * unit;
    const window = new Box();
    window.add(upSign > 0 ? core.minX : core.minX - reach, core.minY - reach);
    window.add(upSign > 0 ? core.maxX + reach : core.maxX, core.maxY + reach);
    const line = projectSpan(working);
    let best: Point2[] = [];
    let run: Point2[] = [];
    for (const p of line) {
      if (window.contains(p)) {
        run.push(p);
        if (run.length > best.length) best = run;
      } else {
        run = [];
      }
    }
    if (best.length >= 2) {
      // The far end of the working yarn is held in front of or behind the work.
      const side: Side = line[line.length - 1]![1] > 0 ? 'front' : 'back';
      workingYarn = { d: polylinePath(best), side };
      box.addAll(best, yarnRadius);
    }
  }

  // Wrap arrow. The wrap direction is defined looking at the tip of the right needle, where
  // the loop was made: the yarn came from the previous loop, further from the tip, and went
  // round towards the tip. As long as the yarn still runs through the loop towards the tip
  // (on the right needle, and on the left needle after the work was turned), this picture
  // shows the wrap the way the definition sees it, so `ccw` is drawn counter-clockwise.
  let wrapArrow: DiagramModel['wrapArrow'] = null;
  const wrap = loop.madeBy?.wrap;
  const madeLast = state.yarnOrder[state.yarnOrder.length - 1] === loopId;
  const towardsTip = along(spans[spans.length - 1]!.end) > along(spans[0]!.start);
  const arrowRadius = needleRadius + yarnWidth + ARROW_GAP * unit;
  if (wrap && madeLast && towardsTip) {
    // Angles in the mathematical sense as seen on the screen (counter-clockwise positive).
    const middle = Math.atan2(-up[1], up[0]);
    const sense = wrap === 'ccw' ? 1 : -1;
    const at = (angle: number, radius: number): Point2 => [
      radius * Math.cos(angle),
      -radius * Math.sin(angle),
    ];
    const steps = 24;
    const shaft: Point2[] = [];
    for (let k = 0; k <= steps; k++) {
      shaft.push(at(middle + sense * ARROW_HALF_SPAN * ((2 * k) / steps - 1), arrowRadius));
    }
    const end = middle + sense * ARROW_HALF_SPAN;
    const headLength = ARROW_HEAD * unit;
    const back = end - (sense * 0.5 * headLength) / arrowRadius;
    const headLine = [
      at(end + (sense * 0.6 * headLength) / arrowRadius, arrowRadius),
      at(back, arrowRadius + 0.5 * headLength),
      at(back, arrowRadius - 0.5 * headLength),
    ];
    wrapArrow = { d: polylinePath(shaft), head: `${polylinePath(headLine)} Z`, wrap };
    box.addAll(shaft, 0.1 * unit);
    box.addAll(headLine, 0);
  }

  // Labels. Sizes are relative to the drawing so that the text stays readable at any scale.
  const fontSize = round(FONT_FRACTION * Math.max(box.maxX - box.minX, box.maxY - box.minY));
  const labels: DiagramLabel[] = [];
  const label = (key: DiagramKey, x: number, y: number, anchor: DiagramLabel['anchor']) => {
    labels.push({ key, x: round(x), y: round(y), anchor });
    const width = LABEL_WIDTH * fontSize;
    const left = anchor === 'start' ? x : anchor === 'middle' ? x - width / 2 : x - width;
    box.add(left, y - fontSize);
    box.add(left + width, y + 0.4 * fontSize);
  };
  // "Up" is to one side of the picture; text about the loop goes on that side, away from the fabric.
  const outward: DiagramLabel['anchor'] = upSign > 0 ? 'start' : 'end';
  const textX = upSign * (arrowRadius + 0.8 * unit);
  for (const leg of legs) {
    const dy = leg.side === 'front' ? 1 : -1;
    label(
      leg.part === 'leadingLeg' ? 'diagram.label.leadingLeg' : 'diagram.label.trailingLeg',
      textX,
      dy * (needleRadius + yarnRadius) + 0.35 * fontSize,
      outward,
    );
  }
  if (wrapArrow) {
    label(`diagram.label.wrap.${wrapArrow.wrap}`, textX, 0.35 * fontSize, outward);
  }
  if (workingYarn) {
    const line = pathPoints(workingYarn.d);
    const [x, y] = line[line.length - 1]!;
    const dy = workingYarn.side === 'front' ? 1 : -1;
    label(
      'diagram.label.workingYarn',
      x,
      y + dy * (yarnRadius + 0.6 * fontSize) + 0.35 * fontSize,
      'middle',
    );
  }
  label(
    'diagram.label.fabric',
    upSign > 0 ? core.minX - 0.6 * fontSize : core.maxX + 0.6 * fontSize,
    0.35 * fontSize,
    upSign > 0 ? 'end' : 'start',
  );
  // Back at the top edge, the knitter at the bottom edge.
  const pad = 0.8 * fontSize;
  const middleX = (box.minX + box.maxX) / 2;
  label('diagram.label.back', middleX, box.minY - pad, 'middle');
  label('diagram.legend.you', middleX, box.maxY + pad + fontSize, 'middle');

  return {
    loopId,
    needleId: needle.id,
    mount,
    needle: { cx: 0, cy: 0, r: needleRadius },
    arc: { d: polylinePath(arcLine) },
    yarnWidth,
    unit,
    legs,
    workingYarn,
    wrapArrow,
    labels,
    fontSize,
    viewBox: [
      round(box.minX - pad),
      round(box.minY - pad),
      round(box.maxX - box.minX + 2 * pad),
      round(box.maxY - box.minY + 2 * pad),
    ],
  };
}
