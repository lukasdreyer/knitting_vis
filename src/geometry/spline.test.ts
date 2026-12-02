import { describe, expect, it } from 'vitest';

import { polylineLength, sampleCatmullRom } from './spline';
import type { Vec3 } from './types';
import { distance } from './vec3';

const CONTROL: Vec3[] = [
  [0, 0, 0],
  [1, 0.2, 0],
  [1.5, 1.5, 0.5],
  [0.2, 2, 1],
  [-1, 1, 0],
  [-1.2, -3, -2],
  [4, -3, 0],
];
const OPTIONS = { chordTolerance: 0.005, maxStep: 0.35 };

/** Distance from a point to the nearest segment of a polyline. */
function distanceToPolyline(p: Vec3, line: readonly Vec3[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]] as const;
    const t = Math.min(
      1,
      Math.max(
        0,
        (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2),
      ),
    );
    best = Math.min(best, Math.hypot(ap[0] - t * ab[0], ap[1] - t * ab[1], ap[2] - t * ab[2]));
  }
  return best;
}

describe('sampleCatmullRom', () => {
  const curve = sampleCatmullRom(CONTROL, OPTIONS);

  it('passes exactly through every control point, in order', () => {
    expect(curve.controlIndex).toHaveLength(CONTROL.length);
    CONTROL.forEach((p, i) => expect(curve.points[curve.controlIndex[i]!]).toEqual(p));
    expect(curve.controlIndex[0]).toBe(0);
    expect(curve.controlIndex.at(-1)).toBe(curve.points.length - 1);
    expect([...curve.controlIndex].sort((a, b) => a - b)).toEqual(curve.controlIndex);
  });

  it('keeps consecutive points within the maximum step', () => {
    for (let i = 1; i < curve.points.length; i++) {
      expect(distance(curve.points[i - 1]!, curve.points[i]!)).toBeLessThanOrEqual(OPTIONS.maxStep);
    }
  });

  it('keeps the polyline within the chord tolerance of the spline', () => {
    // A much finer sampling stands in for the spline itself.
    const fine = sampleCatmullRom(CONTROL, { chordTolerance: 1e-6, maxStep: 0.01 });
    expect(fine.points.length).toBeGreaterThan(10 * curve.points.length);
    let worst = 0;
    for (const p of fine.points) worst = Math.max(worst, distanceToPolyline(p, curve.points));
    expect(worst).toBeLessThanOrEqual(OPTIONS.chordTolerance);
    // The bound is not hopelessly loose either: a third of the points is no longer enough.
    const coarse = sampleCatmullRom(CONTROL, { chordTolerance: 0.05, maxStep: 10 });
    let coarseWorst = 0;
    for (const p of fine.points) {
      coarseWorst = Math.max(coarseWorst, distanceToPolyline(p, coarse.points));
    }
    expect(coarseWorst).toBeGreaterThan(OPTIONS.chordTolerance);
  });

  it('adds no points to a straight, evenly spaced line', () => {
    const straight = sampleCatmullRom(
      [
        [0, 0, 0],
        [1, 0, 0],
        [2, 0, 0],
        [3, 0, 0],
      ],
      { chordTolerance: 0.001, maxStep: 10 },
    );
    expect(straight.points).toHaveLength(4);
  });

  it('gives the same points for a sub-range as for that stretch of the whole curve', () => {
    const part = sampleCatmullRom(CONTROL, OPTIONS, 2, 5);
    expect(part.points).toEqual(
      curve.points.slice(curve.controlIndex[2], curve.controlIndex[5]! + 1),
    );
    expect(part.controlIndex[0]).toBe(0);
    expect(part.controlIndex).toHaveLength(4);
  });

  it('handles no control points, one and two', () => {
    expect(sampleCatmullRom([], OPTIONS)).toEqual({ points: [], controlIndex: [] });
    expect(sampleCatmullRom([[1, 2, 3]], OPTIONS)).toEqual({
      points: [[1, 2, 3]],
      controlIndex: [0],
    });
    const two = sampleCatmullRom(
      [
        [0, 0, 0],
        [1, 0, 0],
      ],
      OPTIONS,
    );
    expect(two.points[0]).toEqual([0, 0, 0]);
    expect(two.points.at(-1)).toEqual([1, 0, 0]);
    expect(polylineLength(two.points)).toBeCloseTo(1, 12);
  });
});

describe('polylineLength', () => {
  const line: Vec3[] = [
    [0, 0, 0],
    [3, 4, 0],
    [3, 4, 12],
  ];

  it('sums the segment lengths, of the whole line or of a stretch', () => {
    expect(polylineLength(line)).toBe(17);
    expect(polylineLength(line, 1, 2)).toBe(12);
    expect(polylineLength(line, 1, 1)).toBe(0);
    expect(polylineLength([])).toBe(0);
  });
});
