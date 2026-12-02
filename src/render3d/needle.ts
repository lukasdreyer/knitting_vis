// Needle surface: a cylinder with a short rounded taper at the tip and a flat blunt end. Pure.

import type { NeedlePlacement, Vec3 } from '../geometry';
import type { NeedleMesh } from './types';

export const NEEDLE_RADIAL_SEGMENTS = 24;
/**
 * Length of the taper in needle diameters. Kept short because the geometry puts the first
 * loop only a little more than one diameter behind the tip and wraps it round the full
 * diameter; a realistic long taper would leave that loop hanging in the air.
 */
export const NEEDLE_TAPER = 0.8;
/** Relative positions along the taper at which rings are placed. */
const TAPER_STOPS = [0, 0.03, 0.08, 0.16, 0.28, 0.42, 0.58, 0.76, 1];

/** Radius of the taper as a fraction of the full radius, for `u` from 0 (tip) to 1. */
export const taperProfile = (u: number): number => Math.pow(Math.sin((Math.PI / 2) * u), 0.75);

const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export function buildNeedleMesh(needle: NeedlePlacement): NeedleMesh {
  const R = NEEDLE_RADIAL_SEGMENTS;
  const radius = needle.diameter / 2;
  const taper = Math.min(NEEDLE_TAPER * needle.diameter, needle.length / 2);
  // Axis from the tip towards the blunt end, and two unit vectors perpendicular to it.
  const a: Vec3 = [-needle.direction[0], -needle.direction[1], -needle.direction[2]];
  const e1raw = cross(a, Math.abs(a[0]) <= Math.abs(a[1]) ? [1, 0, 0] : [0, 1, 0]);
  const l = Math.hypot(e1raw[0], e1raw[1], e1raw[2]);
  const e1: Vec3 = [e1raw[0] / l, e1raw[1] / l, e1raw[2] / l];
  const e2 = cross(a, e1);

  // Rings of the side as (distance from the tip, radius, slope dr/ds for the normal).
  const h = 1e-3;
  const rings = TAPER_STOPS.map((u) => {
    const u0 = Math.max(0, u - h);
    const u1 = Math.min(1, u + h);
    const slope = ((taperProfile(u1) - taperProfile(u0)) * radius) / ((u1 - u0) * taper);
    return { s: u * taper, r: taperProfile(u) * radius, slope: u === 1 ? 0 : slope };
  });
  rings.push({ s: needle.length, r: radius, slope: 0 });
  // The blunt end: the last ring once more with the normal along the axis, and a centre.
  const sideRings = rings.length;
  const vertexCount = (sideRings + 1) * R + 1;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  let o = 0;
  const put = (s: number, r: number, slope: number | null): void => {
    for (let j = 0; j < R; j++) {
      const angle = (2 * Math.PI * j) / R;
      const c = Math.cos(angle);
      const sn = Math.sin(angle);
      for (let k = 0; k < 3; k++) {
        const radial = c * e1[k]! + sn * e2[k]!;
        positions[o + k] = needle.tip[k]! + s * a[k]! + r * radial;
        // Side: perpendicular to the profile, tilted towards the tip where the radius grows.
        normals[o + k] = slope === null ? a[k]! : (radial - slope * a[k]!) / Math.hypot(1, slope);
      }
      o += 3;
    }
  };
  for (const ring of rings) put(ring.s, ring.r, ring.slope);
  put(needle.length, radius, null);
  for (let k = 0; k < 3; k++) {
    positions[o + k] = needle.tip[k]! + needle.length * a[k]!;
    normals[o + k] = a[k]!;
  }

  const indices = new Uint32Array(((sideRings - 1) * R * 2 + R) * 3);
  let k = 0;
  for (let i = 0; i + 1 < sideRings; i++) {
    for (let j = 0; j < R; j++) {
      const j1 = (j + 1) % R;
      const p = i * R + j;
      const q = i * R + j1;
      const u = (i + 1) * R + j;
      const v = (i + 1) * R + j1;
      indices[k++] = p;
      indices[k++] = q;
      indices[k++] = u;
      indices[k++] = q;
      indices[k++] = v;
      indices[k++] = u;
    }
  }
  const cap = sideRings * R;
  const centre = vertexCount - 1;
  for (let j = 0; j < R; j++) {
    indices[k++] = centre;
    indices[k++] = cap + j;
    indices[k++] = cap + ((j + 1) % R);
  }
  return { id: needle.id, positions, normals, indices };
}
