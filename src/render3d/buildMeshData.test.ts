import { describe, expect, test } from 'vitest';

import {
  combinationStocking,
  handState,
  twistedRowsStocking,
  westernStocking,
} from '../../tests/support/geometryStates';
import type { KnitState, LoopId } from '../core/types';
import { buildScene, DEFAULT_PARAMS } from '../geometry';
import type { Vec3, YarnScene, YarnSpan } from '../geometry';
import { PALETTES } from '../palette';
import type { Palette, Theme } from '../palette';
import {
  buildMeshData,
  FOCUS_HULL_RADIUS,
  loopAtVertex,
  pointSpans,
  ROUND_JUMP_RADIUS,
  YARN_RADIAL_SEGMENTS_MAX,
  YARN_RADIAL_SEGMENTS_MIN,
  YARN_VERTEX_BUDGET,
  yarnRadialSegments,
} from './buildMeshData';
import { hexToLinear } from './color';
import { NEEDLE_TAPER } from './needle';
import type { MeshData, Rgb, TriangleMesh, ViewOptions } from './types';
import { ROUND_JUMP_FADE } from './yarnColors';

type Highlight = ViewOptions['highlight'];
const HIGHLIGHTS: readonly Highlight[] = ['none', 'leadingLeg', 'mount', 'twist', 'row'];
const THEMES: readonly Theme[] = ['light', 'dark'];
const SHAPE = { stitches: 6, rows: 3, done: 3 };

const view = (highlight: Highlight, extra: Partial<ViewOptions> = {}): ViewOptions => ({
  highlight,
  focusLoop: null,
  theme: 'light',
  ...extra,
});

interface Case {
  readonly state: KnitState;
  readonly scene: YarnScene;
}
const make = (state: KnitState): Case => ({ state, scene: buildScene(state, DEFAULT_PARAMS) });

/** Flat states with Western and Eastern live loops and with twisted worked loops, and a round. */
const CASES: Record<string, Case> = {
  western: make(westernStocking(SHAPE)),
  combination: make(combinationStocking({ stitches: 6, rows: 4, done: 2 })),
  twistedRows: make(twistedRowsStocking(SHAPE)),
  mixedMounts: make(
    handState({
      mode: 'flat',
      stitches: 4,
      rows: 1,
      done: 0,
      mount: (_row, col) => (col % 2 === 0 ? 'western' : 'eastern'),
    }),
  ),
  round: make(handState({ mode: 'round', stitches: 6, rows: 3, done: 2 })),
};

const vertex = (mesh: TriangleMesh, i: number): Vec3 => [
  mesh.positions[3 * i]!,
  mesh.positions[3 * i + 1]!,
  mesh.positions[3 * i + 2]!,
];
const colorAt = (data: MeshData, i: number): Rgb => [
  data.yarn.colors[3 * i]!,
  data.yarn.colors[3 * i + 1]!,
  data.yarn.colors[3 * i + 2]!,
];
const distance = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** What Float32Array storage makes of a colour. */
const stored = (rgb: Rgb): number[] => [...new Float32Array(rgb)];

/**
 * The colour rules of the plan, written as a table of palette keys so that they are stated
 * here independently of the implementation. `fade` is the jump between rounds.
 */
function expectedKey(
  span: YarnSpan,
  { state, scene }: Case,
  highlight: Highlight,
): keyof Palette | 'fade' {
  if (span.part === 'working') return 'workingYarn';
  if (span.part === 'roundJump') return 'fade';
  const loop = state.loops.get(span.loopId!)!;
  const body = ['leadingLeg', 'trailingLeg', 'head'].includes(span.part);
  const live = scene.loops.get(loop.id)!.onNeedle !== null;
  const rules: Record<Highlight, keyof Palette> = {
    none: 'yarn',
    leadingLeg: span.part === 'leadingLeg' ? 'leadingLeg' : 'yarn',
    mount: live && body ? loop.mount : 'yarn',
    twist: !live && loop.twist !== 'none' && body ? 'twisted' : 'yarn',
    row: loop.row % 2 === 1 ? 'yarnAlt' : 'yarn',
  };
  return rules[highlight];
}

function expectedColor(key: keyof Palette | 'fade', theme: Theme): Rgb {
  const palette = PALETTES[theme];
  if (key !== 'fade') return hexToLinear(palette[key]);
  const yarn = hexToLinear(palette.yarn);
  const background = hexToLinear(palette.background);
  return [0, 1, 2].map((k) => yarn[k]! + (background[k]! - yarn[k]!) * ROUND_JUMP_FADE) as [
    number,
    number,
    number,
  ];
}

describe('yarnRadialSegments', () => {
  test('small scenes get the roundest tube, large ones the coarsest, in between the budget decides', () => {
    expect(yarnRadialSegments(0)).toBe(YARN_RADIAL_SEGMENTS_MAX);
    expect(yarnRadialSegments(2000)).toBe(YARN_RADIAL_SEGMENTS_MAX);
    expect(yarnRadialSegments(1_000_000)).toBe(YARN_RADIAL_SEGMENTS_MIN);
    const between = yarnRadialSegments(29_000);
    expect(between).toBeGreaterThan(YARN_RADIAL_SEGMENTS_MIN);
    expect(between).toBeLessThan(YARN_RADIAL_SEGMENTS_MAX);
    expect(between * 29_000).toBeLessThanOrEqual(YARN_VERTEX_BUDGET);
  });
});

describe('pointSpans', () => {
  test.each(Object.keys(CASES))('%s: every point belongs to a span that contains it', (name) => {
    const { scene } = CASES[name]!;
    const owner = pointSpans(scene);
    expect(owner).toHaveLength(scene.yarn.points.length);
    owner.forEach((k, i) => {
      const span = scene.yarn.spans[k]!;
      expect(span.start).toBeLessThanOrEqual(i);
      expect(span.end).toBeGreaterThanOrEqual(i);
    });
  });

  test('a point shared by two spans goes to the later one, the last point to the last span', () => {
    const { scene } = CASES['western']!;
    const owner = pointSpans(scene);
    const second = scene.yarn.spans[1]!;
    expect(owner[second.start]).toBe(1);
    expect(owner[second.start - 1]).toBe(0);
    expect(owner.at(-1)).toBe(scene.yarn.spans.length - 1);
  });

  test('a scene without yarn has no owners', () => {
    const { scene } = CASES['western']!;
    expect(pointSpans({ ...scene, yarn: { ...scene.yarn, points: [], spans: [] } })).toHaveLength(
      0,
    );
  });
});

describe.each(Object.keys(CASES))('buildMeshData: yarn of %s', (name) => {
  const { scene, state } = CASES[name]!;
  const data = buildMeshData(scene, state, view('none'));
  const R = data.yarn.radialSegments;
  const { points, spans, radius } = scene.yarn;

  test('vertex count is points × radial segments', () => {
    expect(R).toBe(yarnRadialSegments(points.length));
    expect(data.yarn.ringCount).toBe(points.length);
    expect(data.yarn.positions).toHaveLength(points.length * R * 3);
    expect(data.yarn.normals).toHaveLength(points.length * R * 3);
    expect(data.yarn.colors).toHaveLength(points.length * R * 3);
    expect(data.yarn.indices.reduce((a, b) => Math.max(a, b), 0)).toBe(points.length * R - 1);
  });

  test('the tube surface is one yarn radius from the centre-line (thinner inside a round jump)', () => {
    const inJump = new Set<number>();
    for (const span of spans) {
      if (span.part !== 'roundJump') continue;
      for (let i = span.start + 1; i < span.end; i++) inJump.add(i);
    }
    if (name === 'round') expect(inJump.size).toBeGreaterThan(0);
    else expect(inJump.size).toBe(0);
    for (let v = 0; v < points.length * R; v++) {
      const i = Math.floor(v / R);
      const expected = inJump.has(i) ? ROUND_JUMP_RADIUS * radius : radius;
      expect(Math.abs(distance(vertex(data.yarn, v), points[i]!) - expected)).toBeLessThan(1e-4);
    }
  });

  describe.each(THEMES)('theme %s', (theme) => {
    test.each(HIGHLIGHTS)(
      'highlight %s: every vertex has the palette colour of its span',
      (highlight) => {
        const coloured = buildMeshData(scene, state, view(highlight, { theme }));
        const owner = pointSpans(scene);
        const used = new Set<string>();
        for (let i = 0; i < points.length; i++) {
          const key = expectedKey(spans[owner[i]!]!, CASES[name]!, highlight);
          used.add(key);
          const expected = stored(expectedColor(key, theme));
          for (let j = 0; j < R; j++) {
            expect(stored(colorAt(coloured, i * R + j))).toEqual(expected);
          }
        }
        // The scene actually exercises the rule.
        expect(used).toContain('yarn');
        if (highlight === 'leadingLeg') expect(used).toContain('leadingLeg');
        // mixedMounts has only the foundation row on the needle.
        if (highlight === 'row' && name !== 'mixedMounts') expect(used).toContain('yarnAlt');
        if (highlight === 'mount') expect(used).toContain('western');
      },
    );
  });

  test('highlight modes change colours only, never the shape', () => {
    for (const highlight of HIGHLIGHTS) {
      const other = buildMeshData(scene, state, view(highlight, { theme: 'dark' }));
      expect(other.yarn.positions).toEqual(data.yarn.positions);
      expect(other.yarn.normals).toEqual(data.yarn.normals);
      expect(other.yarn.indices).toEqual(data.yarn.indices);
    }
  });

  test('output is deterministic', () => {
    expect(buildMeshData(scene, state, view('none'))).toEqual(data);
  });

  test('loopAtVertex gives the loop of the span a vertex belongs to', () => {
    const owner = pointSpans(scene);
    for (let i = 0; i < points.length; i += 7) {
      const expected = spans[owner[i]!]!.loopId;
      expect(loopAtVertex(scene, R, i * R)).toBe(expected);
      expect(loopAtVertex(scene, R, i * R + R - 1)).toBe(expected);
    }
    expect(loopAtVertex(scene, R, points.length * R)).toBeNull();
    expect(loopAtVertex(scene, R, -1)).toBeNull();
  });
});

describe('buildMeshData: colour rules on purpose-built states', () => {
  const keysUsed = ({ scene, state }: Case, highlight: Highlight): Set<string> => {
    const data = buildMeshData(scene, state, view(highlight));
    const R = data.yarn.radialSegments;
    const names = new Map<string, string>();
    for (const [key, value] of Object.entries(PALETTES.light) as [string, string][]) {
      // western/eastern share their colours with the legs; keep the first name.
      const id = stored(hexToLinear(value)).join();
      if (!names.has(id)) names.set(id, key);
    }
    const used = new Set<string>();
    for (let i = 0; i < scene.yarn.points.length; i++) {
      used.add(names.get(stored(colorAt(data, i * R)).join()) ?? 'other');
    }
    return used;
  };

  test('mount: Western and Eastern live loops get different colours', () => {
    expect(keysUsed(CASES['mixedMounts']!, 'mount')).toEqual(
      new Set(['yarn', 'workingYarn', 'leadingLeg', 'trailingLeg']),
    );
  });

  test('mount: worked loops stay neutral whatever their mount', () => {
    const { scene, state } = CASES['combination']!;
    const data = buildMeshData(scene, state, view('mount'));
    const R = data.yarn.radialSegments;
    const neutral = stored(hexToLinear(PALETTES.light.yarn));
    for (const span of scene.yarn.spans) {
      if (span.loopId === null || scene.loops.get(span.loopId)!.onNeedle !== null) continue;
      expect(state.loops.get(span.loopId)!.face).not.toBeNull();
      expect(stored(colorAt(data, span.start * R))).toEqual(neutral);
    }
  });

  test('twist: only twisted worked loops are coloured, and there are some', () => {
    expect(keysUsed(CASES['twistedRows']!, 'twist')).toEqual(
      new Set(['yarn', 'workingYarn', 'twisted']),
    );
    expect(keysUsed(CASES['western']!, 'twist')).toEqual(new Set(['yarn', 'workingYarn']));
  });

  test('leadingLeg: the accent colour is on the leading legs of live and worked loops alike', () => {
    const { scene, state } = CASES['western']!;
    const data = buildMeshData(scene, state, view('leadingLeg'));
    const R = data.yarn.radialSegments;
    const accent = stored(hexToLinear(PALETTES.light.leadingLeg));
    const loopsWithAccent = new Set<LoopId>();
    scene.yarn.spans.forEach((span) => {
      const middle = Math.floor((span.start + span.end) / 2);
      const isAccent = stored(colorAt(data, middle * R)).join() === accent.join();
      expect(isAccent).toBe(span.part === 'leadingLeg');
      if (isAccent) loopsWithAccent.add(span.loopId!);
    });
    expect(loopsWithAccent.size).toBe(state.loops.size);
  });

  test('leadingLeg: the accent-coloured yarn beside the needle is in front of it exactly for Western mounts', () => {
    const { scene, state } = CASES['mixedMounts']!;
    const data = buildMeshData(scene, state, view('leadingLeg'));
    const R = data.yarn.radialSegments;
    const accent = stored(hexToLinear(PALETTES.light.leadingLeg)).join();
    const owner = pointSpans(scene);
    const needleRadius = scene.needles[0]!.diameter / 2;
    for (const id of state.left) {
      const centre = scene.loops.get(id)!.center;
      // z offsets of this loop's accent-coloured vertices at the height of the needle.
      const offsets: number[] = [];
      for (let v = 0; v < scene.yarn.points.length * R; v++) {
        if (scene.yarn.spans[owner[Math.floor(v / R)]!]!.loopId !== id) continue;
        if (stored(colorAt(data, v)).join() !== accent) continue;
        const p = vertex(data.yarn, v);
        if (Math.abs(p[1] - centre[1]) < needleRadius / 2) offsets.push(p[2] - centre[2]);
      }
      expect(offsets.length).toBeGreaterThan(0);
      const western = state.loops.get(id)!.mount === 'western';
      for (const offset of offsets) expect(offset > 0).toBe(western);
    }
  });

  test('the working yarn has its own colour in every mode', () => {
    const { scene, state } = CASES['western']!;
    const working = scene.yarn.spans.find((span) => span.part === 'working')!;
    expect(working).toBeDefined();
    for (const highlight of HIGHLIGHTS) {
      const data = buildMeshData(scene, state, view(highlight));
      const v = Math.floor((working.start + working.end) / 2) * data.yarn.radialSegments;
      expect(stored(colorAt(data, v))).toEqual(stored(hexToLinear(PALETTES.light.workingYarn)));
    }
  });

  test('yarn of a loop the state does not know is neutral', () => {
    const { scene, state } = CASES['western']!;
    const withoutLoops: KnitState = { ...state, loops: new Map() };
    for (const highlight of HIGHLIGHTS) {
      const used = keysUsed({ scene, state: withoutLoops }, highlight);
      expect(used).toEqual(new Set(['yarn', 'workingYarn']));
    }
  });
});

describe('buildMeshData: focus loop', () => {
  const { scene, state } = CASES['western']!;
  const focusLoop = state.left[0]!;
  const plain = buildMeshData(scene, state, view('leadingLeg'));
  const focused = buildMeshData(scene, state, view('leadingLeg', { focusLoop }));
  const R = plain.yarn.radialSegments;

  test('no focus loop, no hull', () => {
    expect(plain.focus).toBeNull();
  });

  test('the yarn itself is unchanged; the focus is an extra hull', () => {
    expect(focused.yarn).toEqual(plain.yarn);
    expect(focused.focus).not.toBeNull();
  });

  test('the hull encloses exactly the points of that loop', () => {
    const hull = focused.focus!;
    const mine = scene.yarn.spans.filter((span) => span.loopId === focusLoop);
    const start = Math.min(...mine.map((span) => span.start));
    const end = Math.max(...mine.map((span) => span.end));
    // The spans of a loop follow each other, so the hull is one tube from start to end.
    expect(hull.positions).toHaveLength((end - start + 1) * R * 3);
    const hullRadius = FOCUS_HULL_RADIUS * scene.yarn.radius;
    expect(hullRadius).toBeGreaterThan(scene.yarn.radius);
    for (let v = 0; v < hull.positions.length / 3; v++) {
      const p = scene.yarn.points[start + Math.floor(v / R)]!;
      expect(Math.abs(distance(vertex(hull, v), p) - hullRadius)).toBeLessThan(1e-4);
    }
  });

  test('a different focus loop moves the hull and nothing else', () => {
    const other = buildMeshData(scene, state, view('leadingLeg', { focusLoop: state.left[1]! }));
    expect(other.yarn).toEqual(plain.yarn);
    expect(other.needles).toEqual(plain.needles);
    expect(other.focus!.positions).not.toEqual(focused.focus!.positions);
  });

  test('the hull has the focus colour of the theme', () => {
    for (const theme of THEMES) {
      const data = buildMeshData(scene, state, view('none', { focusLoop, theme }));
      expect(data.focusColor).toEqual(hexToLinear(PALETTES[theme].focus));
    }
  });

  test('a loop that is not in the scene gives an empty hull', () => {
    const data = buildMeshData(scene, state, view('none', { focusLoop: 9999 }));
    expect(data.focus!.positions).toHaveLength(0);
    expect(data.focus!.indices).toHaveLength(0);
  });

  test('spans of the loop that do not follow each other each get their own tube', () => {
    // Give two spans far apart to one loop id.
    const spans = scene.yarn.spans.map((span, k) =>
      k === 1 || k === 30 ? { ...span, loopId: 4242 } : span,
    );
    const patched: YarnScene = { ...scene, yarn: { ...scene.yarn, spans } };
    const data = buildMeshData(patched, state, view('none', { focusLoop: 4242 }));
    const rings = spans[1]!.end - spans[1]!.start + 1 + (spans[30]!.end - spans[30]!.start + 1);
    expect(data.focus!.positions).toHaveLength(rings * R * 3);
  });
});

describe('buildMeshData: needles', () => {
  const { scene, state } = CASES['western']!;
  const data = buildMeshData(scene, state, view('none'));

  test('one mesh per needle of the scene, with its id', () => {
    expect(data.needles.map((needle) => needle.id)).toEqual(scene.needles.map((n) => n.id));
  });

  test.each([0, 1])('needle %i has the diameter, length and placement from the scene', (k) => {
    const placement = scene.needles[k]!;
    const mesh = data.needles[k]!;
    const radius = placement.diameter / 2;
    let maxRadius = 0;
    let minAlong = Infinity;
    let maxAlong = -Infinity;
    for (let v = 0; v < mesh.positions.length / 3; v++) {
      const rel = vertex(mesh, v).map((c, i) => c - placement.tip[i]!);
      // Distance behind the tip along the axis, and distance from the axis.
      const along = -(
        rel[0]! * placement.direction[0] +
        rel[1]! * placement.direction[1] +
        rel[2]! * placement.direction[2]
      );
      const off = Math.sqrt(Math.max(0, rel[0]! ** 2 + rel[1]! ** 2 + rel[2]! ** 2 - along ** 2));
      maxRadius = Math.max(maxRadius, off);
      minAlong = Math.min(minAlong, along);
      maxAlong = Math.max(maxAlong, along);
      // Full diameter everywhere behind the short taper, never thicker.
      expect(off).toBeLessThanOrEqual(radius + 1e-4);
      // Float32 storage: about 1e-5 mm at these coordinates.
      if (along >= NEEDLE_TAPER * placement.diameter - 1e-4 && along < placement.length - 1e-4) {
        expect(off).toBeCloseTo(radius, 3);
      }
    }
    expect(maxRadius).toBeCloseTo(radius, 3);
    expect(minAlong).toBeCloseTo(0, 3);
    expect(maxAlong).toBeCloseTo(placement.length, 3);
  });

  test('needle normals are unit vectors and triangles face outwards', () => {
    for (const mesh of data.needles) {
      for (let v = 0; v < mesh.normals.length / 3; v++) {
        expect(
          Math.hypot(mesh.normals[3 * v]!, mesh.normals[3 * v + 1]!, mesh.normals[3 * v + 2]!),
        ).toBeCloseTo(1, 5);
      }
      for (let t = 0; t < mesh.indices.length / 3; t++) {
        const [a, b, c] = [0, 1, 2].map((k) => vertex(mesh, mesh.indices[3 * t + k]!)) as [
          Vec3,
          Vec3,
          Vec3,
        ];
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
        const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
        const face: Vec3 = [
          u[1] * w[2] - u[2] * w[1],
          u[2] * w[0] - u[0] * w[2],
          u[0] * w[1] - u[1] * w[0],
        ];
        const area = Math.hypot(...face);
        // Triangles at the very tip are degenerate (the first ring is a point).
        if (area < 1e-9) continue;
        const n = mesh.indices[3 * t + 2]!;
        const dotNormal =
          face[0] * mesh.normals[3 * n]! +
          face[1] * mesh.normals[3 * n + 1]! +
          face[2] * mesh.normals[3 * n + 2]!;
        expect(dotNormal).toBeGreaterThan(0);
      }
    }
  });

  test('a needle along another axis is built around that axis', () => {
    const tilted: YarnScene = {
      ...scene,
      needles: [{ id: 'left', tip: [1, 2, 3], direction: [0, 0, 1], diameter: 3, length: 40 }],
    };
    const mesh = buildMeshData(tilted, state, view('none')).needles[0]!;
    for (let v = 0; v < mesh.positions.length / 3; v++) {
      const p = vertex(mesh, v);
      expect(Math.hypot(p[0] - 1, p[1] - 2)).toBeLessThanOrEqual(1.5 + 1e-5);
      expect(p[2]).toBeLessThanOrEqual(3 + 1e-5);
      expect(p[2]).toBeGreaterThanOrEqual(3 - 40 - 1e-5);
    }
  });

  test('a needle shorter than its taper still has its length', () => {
    const stub: YarnScene = {
      ...scene,
      needles: [{ id: 'right', tip: [0, 0, 0], direction: [0, 1, 0], diameter: 4, length: 2 }],
    };
    const mesh = buildMeshData(stub, state, view('none')).needles[0]!;
    const ys = Array.from({ length: mesh.positions.length / 3 }, (_, v) => vertex(mesh, v)[1]);
    expect(Math.min(...ys)).toBeCloseTo(-2, 5);
    expect(Math.max(...ys)).toBeCloseTo(0, 5);
  });

  test('needle colour and background follow the theme', () => {
    for (const theme of THEMES) {
      const themed = buildMeshData(scene, state, view('none', { theme }));
      expect(themed.needleColor).toEqual(hexToLinear(PALETTES[theme].needle));
      expect(themed.background).toEqual(hexToLinear(PALETTES[theme].background));
    }
  });

  test('needle opacity defaults to opaque and is kept within 0 … 1', () => {
    const opacity = (needleOpacity?: number): number =>
      buildMeshData(
        scene,
        state,
        needleOpacity === undefined ? view('none') : view('none', { needleOpacity }),
      ).needleOpacity;
    expect(opacity()).toBe(1);
    expect(opacity(0.4)).toBe(0.4);
    expect(opacity(7)).toBe(1);
    expect(opacity(-1)).toBe(0);
  });
});

describe('buildMeshData: larger scenes', () => {
  test('10 rows × 30 stitches stay within the vertex budget', () => {
    const state = westernStocking({ stitches: 30, rows: 10, done: 15 });
    const scene = buildScene(state, DEFAULT_PARAMS);
    const data = buildMeshData(scene, state, view('row'));
    const vertices = data.yarn.positions.length / 3;
    expect(vertices).toBe(scene.yarn.points.length * data.yarn.radialSegments);
    expect(vertices).toBeLessThanOrEqual(YARN_VERTEX_BUDGET);
    expect(data.yarn.radialSegments).toBeGreaterThanOrEqual(YARN_RADIAL_SEGMENTS_MIN);
  });

  test('hexToLinear rejects what is not a #rrggbb colour', () => {
    expect(() => hexToLinear('blue')).toThrow();
  });
});
