// A tube built directly along a polyline with parallel-transport frames, so that the surface
// is exactly one radius away from the centre-line the geometry produced. Pure.

import type { Vec3 } from '../geometry';
import type { TriangleMesh, TubeMesh } from './types';

/**
 * Triangle indices of a tube with closed ends. They depend only on the two counts, so they
 * stay valid while the point count is unchanged. Recent results are kept and returned again
 * for the same counts; treat them as read-only.
 */
export function tubeIndices(ringCount: number, radialSegments: number): Uint32Array {
  const hit = recentIndices.find(
    (entry) => entry.ringCount === ringCount && entry.radialSegments === radialSegments,
  );
  if (hit) return hit.indices;
  const indices = computeTubeIndices(ringCount, radialSegments);
  recentIndices.unshift({ ringCount, radialSegments, indices });
  recentIndices.length = Math.min(recentIndices.length, RECENT_INDICES);
  return indices;
}

// While a slider is dragged the counts stay the same; do not fill a million indices per
// frame. A few entries, because the yarn and the focus hull are built alternately.
const RECENT_INDICES = 4;
const recentIndices: { ringCount: number; radialSegments: number; indices: Uint32Array }[] = [];

function computeTubeIndices(ringCount: number, radialSegments: number): Uint32Array {
  const R = radialSegments;
  const capTriangles = ringCount > 0 ? 2 * (R - 2) : 0;
  const indices = new Uint32Array((Math.max(0, ringCount - 1) * R * 2 + capTriangles) * 3);
  let k = 0;
  for (let i = 0; i + 1 < ringCount; i++) {
    const ring = i * R;
    for (let j = 0; j < R; j++) {
      const j1 = (j + 1) % R;
      const a = ring + j;
      const b = ring + j1;
      const c = ring + R + j;
      const d = ring + R + j1;
      indices[k++] = a;
      indices[k++] = b;
      indices[k++] = c;
      indices[k++] = b;
      indices[k++] = d;
      indices[k++] = c;
    }
  }
  if (ringCount > 0) {
    const last = (ringCount - 1) * R;
    for (let j = 1; j + 1 < R; j++) {
      // The start cap faces against the direction of the yarn, the end cap along it.
      indices[k++] = 0;
      indices[k++] = j + 1;
      indices[k++] = j;
      indices[k++] = last;
      indices[k++] = last + j;
      indices[k++] = last + j + 1;
    }
  }
  return indices;
}

/**
 * Tube around `points[start] … points[end]` (inclusive). `radiusAt(i)` is the radius of the
 * ring at point `i`. Ring `i - start` has its vertices at `ring * radialSegments + j`.
 */
export function buildTube(
  points: readonly Vec3[],
  start: number,
  end: number,
  radiusAt: (index: number) => number,
  radialSegments: number,
): TubeMesh {
  const R = radialSegments;
  const ringCount = Math.max(0, end - start + 1);
  const positions = new Float32Array(ringCount * R * 3);
  const normals = new Float32Array(ringCount * R * 3);
  const cos = new Float64Array(R);
  const sin = new Float64Array(R);
  for (let j = 0; j < R; j++) {
    cos[j] = Math.cos((2 * Math.PI * j) / R);
    sin[j] = Math.sin((2 * Math.PI * j) / R);
  }

  // Tangent (tx, ty, tz) and normal (nx, ny, nz); the binormal is their cross product.
  let tx = 0;
  let ty = 0;
  let tz = 1;
  let nx = 1;
  let ny = 0;
  let nz = 0;
  let o = 0;
  for (let i = 0; i < ringCount; i++) {
    const p = points[start + i]!;
    const before = points[start + Math.max(0, i - 1)]!;
    const after = points[start + Math.min(ringCount - 1, i + 1)]!;
    let ux = after[0] - before[0];
    let uy = after[1] - before[1];
    let uz = after[2] - before[2];
    const ul = Math.hypot(ux, uy, uz);
    if (ul > 1e-12) {
      ux /= ul;
      uy /= ul;
      uz /= ul;
    } else {
      // Coinciding points: keep the previous direction.
      ux = tx;
      uy = ty;
      uz = tz;
    }
    if (i === 0) {
      // Any normal perpendicular to the first tangent: cross with the axis it is least along.
      const ax = Math.abs(ux) <= Math.abs(uy) && Math.abs(ux) <= Math.abs(uz) ? 1 : 0;
      const ay = ax === 0 && Math.abs(uy) <= Math.abs(uz) ? 1 : 0;
      const az = ax === 0 && ay === 0 ? 1 : 0;
      nx = uy * az - uz * ay;
      ny = uz * ax - ux * az;
      nz = ux * ay - uy * ax;
    } else {
      // Parallel transport: rotate the normal by the rotation that takes the old tangent to
      // the new one (Rodrigues), which adds no twist around the tangent.
      const kx = ty * uz - tz * uy;
      const ky = tz * ux - tx * uz;
      const kz = tx * uy - ty * ux;
      const s = Math.hypot(kx, ky, kz);
      if (s > 1e-12) {
        const c = tx * ux + ty * uy + tz * uz;
        const ex = kx / s;
        const ey = ky / s;
        const ez = kz / s;
        const d = (ex * nx + ey * ny + ez * nz) * (1 - c);
        const rx = nx * c + (ey * nz - ez * ny) * s + ex * d;
        const ry = ny * c + (ez * nx - ex * nz) * s + ey * d;
        const rz = nz * c + (ex * ny - ey * nx) * s + ez * d;
        nx = rx;
        ny = ry;
        nz = rz;
      }
    }
    tx = ux;
    ty = uy;
    tz = uz;
    // Remove drift: make the normal exactly perpendicular and of unit length again.
    const along = nx * tx + ny * ty + nz * tz;
    nx -= along * tx;
    ny -= along * ty;
    nz -= along * tz;
    const nl = Math.hypot(nx, ny, nz);
    nx /= nl;
    ny /= nl;
    nz /= nl;
    const bx = ty * nz - tz * ny;
    const by = tz * nx - tx * nz;
    const bz = tx * ny - ty * nx;

    const radius = radiusAt(start + i);
    for (let j = 0; j < R; j++) {
      const c = cos[j]!;
      const s = sin[j]!;
      const dx = c * nx + s * bx;
      const dy = c * ny + s * by;
      const dz = c * nz + s * bz;
      normals[o] = dx;
      normals[o + 1] = dy;
      normals[o + 2] = dz;
      positions[o] = p[0] + radius * dx;
      positions[o + 1] = p[1] + radius * dy;
      positions[o + 2] = p[2] + radius * dz;
      o += 3;
    }
  }
  return { positions, normals, indices: tubeIndices(ringCount, R), ringCount, radialSegments: R };
}

/** Several meshes as one. */
export function concatMeshes(meshes: readonly TriangleMesh[]): TriangleMesh {
  const vertexCount = meshes.reduce((sum, m) => sum + m.positions.length / 3, 0);
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const indices = new Uint32Array(meshes.reduce((sum, m) => sum + m.indices.length, 0));
  let vertex = 0;
  let k = 0;
  for (const mesh of meshes) {
    positions.set(mesh.positions, vertex * 3);
    normals.set(mesh.normals, vertex * 3);
    for (const index of mesh.indices) indices[k++] = index + vertex;
    vertex += mesh.positions.length / 3;
  }
  return { positions, normals, indices };
}
