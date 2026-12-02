// Checks on a DiagramModel that hold for every live loop of every scene.

import { expect } from 'vitest';

import type { DiagramModel } from '../../src/diagram';
import { pathPoints, turnsOnScreen } from '../../src/diagram/model';
import type { Wrap } from '../../src/core';

type Point = readonly [number, number];

/** Sense in which the wrap arrow is drawn, as it appears on the screen. */
export function arrowSenseOnScreen(model: DiagramModel): Wrap {
  return turnsOnScreen(pathPoints(model.wrapArrow!.d)) > 0 ? 'ccw' : 'cw';
}

/**
 * Sense in which the drawn yarn goes over the needle on the screen, walked from the far leg
 * to the near leg, that is, towards the needle tip: the direction in which the yarn ran when
 * the loop was wrapped (a wrap arrow is only shown while that is still the case).
 */
export function drawnYarnSenseTowardsTip(model: DiagramModel): Wrap {
  const far = model.legs.find((leg) => !leg.near)!;
  const arc = pathPoints(model.arc.d);
  const first = arc[0]!;
  const startsAtFar = Math.hypot(first[0] - far.cx, first[1] - far.cy) < 1e-6;
  return turnsOnScreen(startsAtFar ? arc : arc.reverse()) > 0 ? 'ccw' : 'cw';
}

/** Every point the picture draws at, with the half-width of what is drawn there. */
export function shapeExtents(model: DiagramModel): { point: Point; margin: number }[] {
  const out: { point: Point; margin: number }[] = [];
  const path = (d: string, margin: number) => {
    for (const point of pathPoints(d)) out.push({ point, margin });
  };
  const half = model.yarnWidth / 2;
  out.push({ point: [model.needle.cx, model.needle.cy], margin: model.needle.r });
  path(model.arc.d, half);
  for (const leg of model.legs) {
    out.push({ point: [leg.cx, leg.cy], margin: leg.r });
    path(leg.d, half);
  }
  if (model.workingYarn) path(model.workingYarn.d, half);
  if (model.wrapArrow) {
    path(model.wrapArrow.d, 0);
    path(model.wrapArrow.head, 0);
  }
  for (const label of model.labels) out.push({ point: [label.x, label.y], margin: 0 });
  return out;
}

export function assertAllFinite(model: DiagramModel): void {
  const numbers = [
    ...model.viewBox,
    model.fontSize,
    model.yarnWidth,
    model.unit,
    ...shapeExtents(model).flatMap(({ point, margin }) => [...point, margin]),
  ];
  for (const value of numbers) expect(Number.isFinite(value), `${value} is finite`).toBe(true);
  expect(model.viewBox[2]).toBeGreaterThan(0);
  expect(model.viewBox[3]).toBeGreaterThan(0);
  expect(model.fontSize).toBeGreaterThan(0);
}

export function assertViewBoxContainsShapes(model: DiagramModel): void {
  const [x, y, width, height] = model.viewBox;
  // Coordinates are rounded to 1e-3 mm.
  const tolerance = 2e-3;
  for (const { point, margin } of shapeExtents(model)) {
    expect(point[0] - margin).toBeGreaterThanOrEqual(x - tolerance);
    expect(point[0] + margin).toBeLessThanOrEqual(x + width + tolerance);
    expect(point[1] - margin).toBeGreaterThanOrEqual(y - tolerance);
    expect(point[1] + margin).toBeLessThanOrEqual(y + height + tolerance);
  }
}

/**
 * True scale and no overlap with the needle: the leg cross-sections have the yarn's radius and
 * touch the needle from outside; the yarn over the needle stays outside it as well.
 */
export function assertClearOfNeedle(
  model: DiagramModel,
  yarnDiameter: number,
  needleDiameter: number,
): void {
  const contact = (needleDiameter + yarnDiameter) / 2;
  // The geometry's spline through the control points on the wrap circle (up to 22.5° apart)
  // cuts inside the circle by up to about 0.6 % of its radius; the rest is rounding to 1e-3 mm.
  const tolerance = 0.01 * contact + 2e-3;
  expect(model.needle.r).toBeCloseTo(needleDiameter / 2, 9);
  expect(model.yarnWidth).toBeCloseTo(yarnDiameter, 9);
  for (const leg of model.legs) {
    expect(leg.r).toBeCloseTo(yarnDiameter / 2, 9);
    const distance = Math.hypot(leg.cx - model.needle.cx, leg.cy - model.needle.cy);
    expect(distance).toBeGreaterThanOrEqual(contact - tolerance);
  }
  for (const [px, py] of pathPoints(model.arc.d)) {
    const distance = Math.hypot(px - model.needle.cx, py - model.needle.cy);
    expect(distance).toBeGreaterThanOrEqual(contact - tolerance);
  }
}
