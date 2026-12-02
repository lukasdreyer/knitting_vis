import { describe, expect, test } from 'vitest';

import type { Vec3 } from '../geometry';
import { buildTube, concatMeshes, tubeIndices } from './tube';
import type { TriangleMesh } from './types';

const vertex = (mesh: TriangleMesh, i: number): Vec3 => [
  mesh.positions[3 * i]!,
  mesh.positions[3 * i + 1]!,
  mesh.positions[3 * i + 2]!,
];
const normal = (mesh: TriangleMesh, i: number): Vec3 => [
  mesh.normals[3 * i]!,
  mesh.normals[3 * i + 1]!,
  mesh.normals[3 * i + 2]!,
];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);

/** A helix: curved and with torsion, so the frame has to turn in every direction. */
const helix: Vec3[] = Array.from({ length: 200 }, (_, i) => {
  const t = i / 12;
  return [5 * Math.cos(t), 5 * Math.sin(t), 0.8 * t];
});
const constant = (r: number) => (): number => r;

describe('buildTube', () => {
  test('has one ring of radialSegments vertices per point', () => {
    const tube = buildTube(helix, 0, helix.length - 1, constant(1), 8);
    expect(tube.ringCount).toBe(200);
    expect(tube.radialSegments).toBe(8);
    expect(tube.positions).toHaveLength(200 * 8 * 3);
    expect(tube.normals).toHaveLength(200 * 8 * 3);
    // Two triangles per quad of the side, and R − 2 triangles for each end.
    expect(tube.indices).toHaveLength((199 * 8 * 2 + 2 * 6) * 3);
  });

  test('every vertex is one radius from its point, in the plane perpendicular to the yarn', () => {
    const R = 10;
    const tube = buildTube(helix, 0, helix.length - 1, constant(0.7), R);
    for (let i = 0; i < helix.length; i++) {
      const tangent = sub(helix[Math.min(helix.length - 1, i + 1)]!, helix[Math.max(0, i - 1)]!);
      for (let j = 0; j < R; j++) {
        const offset = sub(vertex(tube, i * R + j), helix[i]!);
        expect(length(offset)).toBeCloseTo(0.7, 5);
        expect(Math.abs(dot(offset, tangent)) / length(tangent)).toBeLessThan(1e-5);
      }
    }
  });

  test('normals are unit vectors pointing from the centre-line to the vertex', () => {
    const R = 6;
    const tube = buildTube(helix, 0, helix.length - 1, constant(2), R);
    for (let v = 0; v < helix.length * R; v++) {
      const offset = sub(vertex(tube, v), helix[Math.floor(v / R)]!);
      expect(length(normal(tube, v))).toBeCloseTo(1, 5);
      expect(dot(normal(tube, v), offset)).toBeCloseTo(2, 4);
    }
  });

  test('triangles of the side face outwards', () => {
    const R = 8;
    const tube = buildTube(helix, 0, helix.length - 1, constant(0.5), R);
    const sideTriangles = (helix.length - 1) * R * 2;
    for (let t = 0; t < sideTriangles; t++) {
      const [a, b, c] = [0, 1, 2].map((k) => tube.indices[3 * t + k]!) as [number, number, number];
      const face = cross(
        sub(vertex(tube, b), vertex(tube, a)),
        sub(vertex(tube, c), vertex(tube, a)),
      );
      expect(dot(face, normal(tube, a))).toBeGreaterThan(0);
    }
  });

  test('the end caps face away from the tube', () => {
    const line: Vec3[] = [
      [0, 0, 0],
      [1, 0, 0],
      [2, 0, 0],
    ];
    const R = 6;
    const tube = buildTube(line, 0, 2, constant(1), R);
    const caps = tube.indices.slice(2 * R * 2 * 3);
    expect(caps).toHaveLength(2 * (R - 2) * 3);
    for (let t = 0; t < caps.length / 3; t++) {
      const [a, b, c] = [0, 1, 2].map((k) => caps[3 * t + k]!) as [number, number, number];
      const face = cross(
        sub(vertex(tube, b), vertex(tube, a)),
        sub(vertex(tube, c), vertex(tube, a)),
      );
      const atStart = a < R;
      expect(Math.sign(face[0])).toBe(atStart ? -1 : 1);
      expect(Math.abs(face[1]) + Math.abs(face[2])).toBeLessThan(1e-6);
    }
  });

  test('the frame does not spin around the yarn: neighbouring rings are not twisted against each other', () => {
    const R = 8;
    const tube = buildTube(helix, 0, helix.length - 1, constant(1), R);
    for (let i = 0; i + 1 < helix.length; i++) {
      // With parallel transport, vertex j of one ring is the nearest vertex of the next ring
      // to vertex j of this one.
      const from = vertex(tube, i * R);
      const distances = Array.from({ length: R }, (_, j) =>
        length(sub(vertex(tube, (i + 1) * R + j), from)),
      );
      expect(distances.indexOf(Math.min(...distances))).toBe(0);
    }
  });

  test('follows a sharp corner without collapsing', () => {
    const corner: Vec3[] = [
      [0, 0, 0],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ];
    const tube = buildTube(corner, 0, 3, constant(0.2), 6);
    for (const value of tube.positions) expect(Number.isFinite(value)).toBe(true);
    for (let v = 0; v < 24; v++) expect(length(normal(tube, v))).toBeCloseTo(1, 5);
  });

  test('coinciding points keep the direction of the yarn before them', () => {
    const points: Vec3[] = [
      [0, 0, 0],
      [0, 0, 1],
      [0, 0, 1],
      [0, 0, 1],
      [0, 0, 2],
    ];
    const tube = buildTube(points, 0, 4, constant(1), 6);
    for (const value of tube.positions) expect(Number.isFinite(value)).toBe(true);
    // All rings are circles around the z axis.
    for (let v = 0; v < 5 * 6; v++) {
      const p = vertex(tube, v);
      expect(Math.hypot(p[0], p[1])).toBeCloseTo(1, 5);
      expect(p[2]).toBeCloseTo(points[Math.floor(v / 6)]![2], 6);
    }
  });

  test('works for a yarn along each coordinate axis', () => {
    const axes: Vec3[] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    for (const axis of axes) {
      const tube = buildTube([[0, 0, 0], axis], 0, 1, constant(1), 6);
      for (let v = 0; v < 12; v++) {
        expect(length(normal(tube, v))).toBeCloseTo(1, 6);
        expect(dot(normal(tube, v), axis)).toBeCloseTo(0, 6);
      }
    }
  });

  test('a sub-range uses only its own points, the radius function gets absolute indices', () => {
    const seen: number[] = [];
    const tube = buildTube(
      helix,
      50,
      59,
      (i) => {
        seen.push(i);
        return 1;
      },
      6,
    );
    expect(tube.ringCount).toBe(10);
    expect(seen).toEqual([50, 51, 52, 53, 54, 55, 56, 57, 58, 59]);
    expect(length(sub(vertex(tube, 0), helix[50]!))).toBeCloseTo(1, 5);
  });

  test('a single point gives one ring, an empty range gives nothing', () => {
    const single = buildTube(helix, 3, 3, constant(1), 6);
    expect(single.ringCount).toBe(1);
    for (const value of single.positions) expect(Number.isFinite(value)).toBe(true);
    const empty = buildTube([], 0, -1, constant(1), 6);
    expect(empty.ringCount).toBe(0);
    expect(empty.positions).toHaveLength(0);
    expect(empty.indices).toHaveLength(0);
  });
});

describe('tubeIndices', () => {
  test('refer only to existing vertices and use every vertex', () => {
    const indices = tubeIndices(5, 7);
    expect(Math.max(...indices)).toBe(5 * 7 - 1);
    expect(new Set(indices).size).toBe(5 * 7);
  });

  test('the same counts give the same array again, also after a few other calls', () => {
    const first = tubeIndices(11, 5);
    tubeIndices(3, 5);
    tubeIndices(11, 6);
    expect(tubeIndices(11, 5)).toBe(first);
    // Only a few results are kept; an evicted one is computed again with equal content.
    for (let rings = 20; rings < 30; rings++) tubeIndices(rings, 5);
    const again = tubeIndices(11, 5);
    expect(again).not.toBe(first);
    expect(again).toEqual(first);
  });
});

describe('concatMeshes', () => {
  test('appends vertices and shifts the indices of later meshes', () => {
    const a = buildTube(helix, 0, 4, constant(1), 6);
    const b = buildTube(helix, 10, 12, constant(1), 6);
    const both = concatMeshes([a, b]);
    expect(both.positions).toHaveLength(a.positions.length + b.positions.length);
    expect([...both.positions.slice(a.positions.length)]).toEqual([...b.positions]);
    expect([...both.normals.slice(0, a.normals.length)]).toEqual([...a.normals]);
    expect([...both.indices.slice(0, a.indices.length)]).toEqual([...a.indices]);
    expect([...both.indices.slice(a.indices.length)]).toEqual([...b.indices].map((i) => i + 30));
  });

  test('of nothing is an empty mesh', () => {
    const none = concatMeshes([]);
    expect(none.positions).toHaveLength(0);
    expect(none.indices).toHaveLength(0);
  });
});
