import { describe, expect, it } from 'vitest';

import type { Vec3 } from './types';
import { add, cross, distance, dot, length, normalize, perpendicular, scale, sub } from './vec3';

describe('vec3', () => {
  const a: Vec3 = [1, 2, 3];
  const b: Vec3 = [-4, 5, 0.5];

  it('adds, subtracts and scales component-wise', () => {
    expect(add(a, b)).toEqual([-3, 7, 3.5]);
    expect(sub(a, b)).toEqual([5, -3, 2.5]);
    expect(scale(a, -2)).toEqual([-2, -4, -6]);
  });

  it('computes dot product, length and distance', () => {
    expect(dot(a, b)).toBe(-4 + 10 + 1.5);
    expect(length([3, 4, 12])).toBe(13);
    expect(distance(a, [4, 6, 15])).toBe(13);
  });

  it('cross product is right-handed: x × y = z', () => {
    expect(cross([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1]);
    expect(dot(cross(a, b), a)).toBeCloseTo(0, 12);
    expect(dot(cross(a, b), b)).toBeCloseTo(0, 12);
  });

  it('normalizes to unit length and leaves the zero vector alone', () => {
    expect(length(normalize(a))).toBeCloseTo(1, 12);
    expect(normalize([0, 0, 0])).toEqual([0, 0, 0]);
  });

  it.each<[string, Vec3]>([
    ['x axis', [1, 0, 0]],
    ['negative x axis', [-2, 0, 0]],
    ['y axis', [0, 3, 0]],
    ['oblique', [1, 2, 3]],
  ])('perpendicular gives a unit vector at right angles to the %s', (_name, v) => {
    const p = perpendicular(v);
    expect(length(p)).toBeCloseTo(1, 12);
    expect(dot(p, v)).toBeCloseTo(0, 12);
  });
});
