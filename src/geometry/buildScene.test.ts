import { describe, expect, it } from 'vitest';

import type { KnitState } from '../core/types';
import {
  assertContinuity,
  assertLiveLoopLength,
  assertSceneInvariants,
  assertTwistVisible,
} from '../../tests/support/geometryAsserts';
import {
  garter,
  handState,
  twistedRowsStocking,
  westernStocking,
} from '../../tests/support/geometryStates';
import { buildScene } from './buildScene';
import { K_WALE, OVERLAP_TOLERANCE, ROUND_JUMP_MARGIN, TIP_GAP } from './constants';
import { measureMount, minClearance, yarnLength } from './measure';
import { DEFAULT_PARAMS, stitchMetrics } from './metrics';
import type { PhysicalParams, YarnPart, YarnScene } from './types';

const SHAPE = { stitches: 6, rows: 3, done: 3 };
const parts = (scene: YarnScene): YarnPart[] => scene.yarn.spans.map((span) => span.part);
const codes = (scene: YarnScene): string[] => scene.warnings.map((w) => w.code);

describe('buildScene: layout', () => {
  const state = westernStocking(SHAPE);
  const scene = buildScene(state, DEFAULT_PARAMS);
  const { stitchWidth, rowHeight } = stitchMetrics(DEFAULT_PARAMS);

  it('places columns along +x at stitch width and rows along +y at row height', () => {
    const at = (row: number, col: number) => scene.loops.get(row * 6 + col)!.center;
    expect(at(1, 4)[0] - at(1, 3)[0]).toBeCloseTo(stitchWidth, 9);
    expect(at(2, 4)[1] - at(1, 4)[1]).toBeCloseTo(rowHeight, 9);
    expect(at(1, 3)[2]).toBe(0);
  });

  it('says which needle each live loop is on, and none for worked loops', () => {
    for (const id of state.left) expect(scene.loops.get(id)!.onNeedle).toBe('left');
    for (const id of state.right) expect(scene.loops.get(id)!.onNeedle).toBe('right');
    expect(scene.loops.get(0)!.onNeedle).toBeNull();
    expect(scene.loops.size).toBe(state.loops.size);
  });

  it('puts the left needle on the left with its tip to the right, and the right needle opposite', () => {
    const [left, right] = scene.needles;
    expect(left).toMatchObject({ id: 'left', direction: [1, 0, 0], diameter: 4 });
    expect(right).toMatchObject({ id: 'right', direction: [-1, 0, 0], diameter: 4 });
    expect(right!.tip[0] - left!.tip[0]).toBeCloseTo(TIP_GAP * DEFAULT_PARAMS.yarnDiameter, 9);
    for (const id of state.left) expect(scene.loops.get(id)!.center[0]).toBeLessThan(left!.tip[0]);
    for (const id of state.right) {
      expect(scene.loops.get(id)!.center[0]).toBeGreaterThan(right!.tip[0]);
    }
    expect(left!.length).toBeGreaterThan(6 * stitchWidth);
    expect(right!.length).toBe(left!.length);
  });

  it('puts each live loop’s centre on the axis of its needle', () => {
    for (const needle of scene.needles) {
      for (const id of needle.id === 'left' ? state.left : state.right) {
        const center = scene.loops.get(id)!.center;
        expect(center[1]).toBeCloseTo(needle.tip[1], 9);
        expect(center[2]).toBeCloseTo(needle.tip[2], 9);
      }
    }
  });

  it('holds the right needle one row higher than the left needle', () => {
    const [left, right] = scene.needles;
    // Not exactly one row height: the loops on the two needles hang on different parents.
    expect(right!.tip[1] - left!.tip[1]).toBeGreaterThan(0.8 * rowHeight);
    expect(right!.tip[1] - left!.tip[1]).toBeLessThan(1.2 * rowHeight);
  });

  it('encloses the yarn tube and the needles in the bounds', () => {
    const { min, max } = scene.bounds;
    const r = scene.yarn.radius;
    for (const p of scene.yarn.points) {
      for (let k = 0; k < 3; k++) {
        expect(p[k]! - r).toBeGreaterThanOrEqual(min[k]! - 1e-9);
        expect(p[k]! + r).toBeLessThanOrEqual(max[k]! + 1e-9);
      }
    }
    const [left, right] = scene.needles;
    expect(min[0]).toBeLessThanOrEqual(left!.tip[0] - left!.length);
    expect(max[0]).toBeGreaterThanOrEqual(right!.tip[0] + right!.length);
    expect(max[1]).toBeGreaterThanOrEqual(right!.tip[1] + 2);
  });

  it('reports the yarn radius and no warnings for the default parameters', () => {
    expect(scene.yarn.radius).toBe(DEFAULT_PARAMS.yarnDiameter / 2);
    expect(scene.warnings).toEqual([]);
    expect(minClearance(scene)).toBeGreaterThanOrEqual(
      DEFAULT_PARAMS.yarnDiameter * (1 - OVERLAP_TOLERANCE),
    );
  });

  it('ends with the working yarn, behind the work or in front of it as the state says', () => {
    expect(parts(scene).at(-1)).toBe('working');
    expect(scene.yarn.points.at(-1)![2]).toBeLessThan(-4);
    const front = buildScene(
      handState({ mode: 'flat', ...SHAPE, workingYarn: 'front' }),
      DEFAULT_PARAMS,
    );
    expect(front.yarn.points.at(-1)![2]).toBeGreaterThan(4);
  });
});

describe('buildScene: working yarn', () => {
  /** Smallest distance of the working yarn's centre-line from the axis of a needle near its tip. */
  const tipDistance = (scene: YarnScene, needle: 0 | 1): number => {
    const { tip, direction, diameter } = scene.needles[needle]!;
    const working = scene.yarn.spans.at(-1)!;
    let min = Infinity;
    for (let i = working.start; i <= working.end; i++) {
      const p = scene.yarn.points[i]!;
      // Along the shaft, from the tip one needle diameter back.
      const back = Math.min(diameter, Math.max(0, (tip[0] - p[0]) * direction[0]));
      const onAxis = tip[0] - back * direction[0];
      min = Math.min(min, Math.hypot(p[0] - onAxis, p[1] - tip[1], p[2] - tip[2]));
    }
    return min;
  };
  const fabrics: [string, KnitState][] = [
    ['in the middle of a right-side row', handState({ mode: 'flat', ...SHAPE })],
    [
      'in the middle of a right-side row, yarn in front',
      handState({ mode: 'flat', ...SHAPE, workingYarn: 'front' }),
    ],
    [
      'in the middle of a wrong-side row',
      handState({ mode: 'flat', stitches: 6, rows: 4, done: 3 }),
    ],
    [
      'in the middle of a wrong-side row, yarn in front',
      handState({ mode: 'flat', stitches: 6, rows: 4, done: 3, workingYarn: 'front' }),
    ],
    ['after a turn', handState({ mode: 'flat', stitches: 6, rows: 3, done: 0 })],
    [
      'after a turn, yarn in front',
      handState({ mode: 'flat', stitches: 6, rows: 3, done: 0, workingYarn: 'front' }),
    ],
    ['at the start of a round', handState({ mode: 'round', stitches: 6, rows: 3, done: 0 })],
    [
      'at the start of a round, yarn in front',
      handState({ mode: 'round', stitches: 6, rows: 3, done: 0, workingYarn: 'front' }),
    ],
  ];

  it.each(fabrics)(
    '%s it keeps clear of both needle tips and ends away from the fabric on its side',
    (_name, state) => {
      const d = DEFAULT_PARAMS.yarnDiameter;
      const r = DEFAULT_PARAMS.needleDiameter / 2;
      for (const tension of [0, 0.5, 1]) {
        const scene = buildScene(state, { ...DEFAULT_PARAMS, tension });
        expect(codes(scene)).toEqual([]);
        // At least a quarter of a yarn diameter of air at any tension, a whole one by default.
        const air = tension === 0.5 ? 1 : 0.25;
        expect(tipDistance(scene, 0)).toBeGreaterThan(r + d / 2 + air * d);
        expect(tipDistance(scene, 1)).toBeGreaterThan(r + d / 2 + air * d);
        const end = scene.yarn.points.at(-1)!;
        expect(end[2] * (state.workingYarn === 'front' ? 1 : -1)).toBeGreaterThan(4 * d);
        // Up and to the knitter's right, where the right hand holds it.
        expect(end[0]).toBeGreaterThan(scene.needles[1]!.tip[0]);
        expect(end[1]).toBeGreaterThan(scene.needles[1]!.tip[1]);
      }
    },
  );
});

describe('buildScene: facing', () => {
  it('mirrors the columns when the wrong side faces the knitter', () => {
    const rs = buildScene(westernStocking({ stitches: 6, rows: 3, done: 2 }), DEFAULT_PARAMS);
    const ws = buildScene(westernStocking({ stitches: 6, rows: 4, done: 2 }), DEFAULT_PARAMS);
    // Loop 0 is column 0, loop 5 is column 5 of the foundation row.
    expect(rs.loops.get(5)!.center[0]).toBeGreaterThan(rs.loops.get(0)!.center[0]);
    expect(ws.loops.get(5)!.center[0]).toBeLessThan(ws.loops.get(0)!.center[0]);
  });

  it('shows a knit face behind the legs on the right side and in front of them on the wrong side', () => {
    const headZ = (state: KnitState) => {
      const scene = buildScene(state, DEFAULT_PARAMS);
      const head = scene.yarn.spans.find((s) => s.loopId === 2 && s.part === 'head')!;
      return scene.yarn.points[Math.round((head.start + head.end) / 2)]![2];
    };
    expect(headZ(westernStocking({ stitches: 6, rows: 3, done: 2 }))).toBeLessThan(0);
    expect(headZ(westernStocking({ stitches: 6, rows: 4, done: 2 }))).toBeGreaterThan(0);
  });

  it('keeps the measured mount of the same loops when the work is turned', () => {
    // The last stitch of a right-side row, and the same work turned for the next row.
    const mount = (row: number, col: number) => ((row + col) % 2 ? 'eastern' : 'western');
    const before = handState({ mode: 'flat', stitches: 4, rows: 1, done: 3, mount });
    const after = handState({ mode: 'flat', stitches: 4, rows: 2, done: 0, mount });
    const sceneBefore = buildScene(before, DEFAULT_PARAMS);
    const sceneAfter = buildScene(after, DEFAULT_PARAMS);
    expect(before.facing).toBe('RS');
    expect(after.facing).toBe('WS');
    for (const id of before.right) {
      expect(after.left).toContain(id);
      expect(measureMount(sceneAfter, id)).toBe(measureMount(sceneBefore, id));
      expect(measureMount(sceneAfter, id)).toBe(after.loops.get(id)!.mount);
    }
  });
});

describe('buildScene: round mode', () => {
  it('emits one round jump per finished round, not attributed to any loop', () => {
    const scene = buildScene(
      handState({ mode: 'round', stitches: 5, rows: 3, done: 2 }),
      DEFAULT_PARAMS,
    );
    const jumps = scene.yarn.spans.filter((s) => s.part === 'roundJump');
    expect(jumps).toHaveLength(3);
    for (const jump of jumps) expect(jump.loopId).toBeNull();
    expect(codes(scene)).toEqual([]);
  });

  it('runs the jump behind the fabric', () => {
    const scene = buildScene(
      handState({ mode: 'round', stitches: 5, rows: 3, done: 2 }),
      DEFAULT_PARAMS,
    );
    const jump = scene.yarn.spans.filter((s) => s.part === 'roundJump')[1]!;
    const middle = scene.yarn.points[Math.round((jump.start + jump.end) / 2)]!;
    expect(middle[2]).toBeLessThan(-2 * DEFAULT_PARAMS.yarnDiameter);
  });

  it('jumps before the working yarn when a round has just been finished', () => {
    const scene = buildScene(
      handState({ mode: 'round', stitches: 5, rows: 2, done: 0 }),
      DEFAULT_PARAMS,
    );
    expect(parts(scene).slice(-2)).toEqual(['roundJump', 'working']);
    // The working yarn then starts behind the work, just beyond the edge of the fabric at
    // the tips, where the next stitch will be made.
    const working = scene.yarn.spans.at(-1)!;
    const d = DEFAULT_PARAMS.yarnDiameter;
    const edge = scene.loops.get(4)!.center[0] + stitchMetrics(DEFAULT_PARAMS).stitchWidth / 2;
    const start = scene.yarn.points[working.start]!;
    expect(start[0]).toBeCloseTo(edge + ROUND_JUMP_MARGIN * d, 6);
    expect(start[2]).toBeLessThan(-2 * d);
    expect(start[1]).toBeLessThan(scene.needles[0]!.tip[1] - DEFAULT_PARAMS.needleDiameter / 2);
  });

  it('has no round jump in flat knitting', () => {
    expect(parts(buildScene(westernStocking(SHAPE), DEFAULT_PARAMS))).not.toContain('roundJump');
  });
});

describe('buildScene: tension', () => {
  const state = westernStocking(SHAPE);
  const needleAbove = (tension: number) => {
    const scene = buildScene(state, { ...DEFAULT_PARAMS, tension });
    const parent = scene.loops.get(state.loops.get(state.left[0]!)!.parent!)!;
    return scene.needles[0]!.tip[1] - parent.center[1];
  };

  it('loose loops hang further below the needle than tight ones, by more than a yarn diameter per half of the tension range', () => {
    const d = DEFAULT_PARAMS.yarnDiameter;
    expect(needleAbove(0)).toBeGreaterThan(needleAbove(0.5) + d);
    expect(needleAbove(0.5)).toBeGreaterThan(needleAbove(1) + d);
  });

  it('at full tension the needle rests on the row below: less than two yarn diameters of free leg', () => {
    const params = { ...DEFAULT_PARAMS, tension: 1 };
    const scene = buildScene(state, params);
    const d = params.yarnDiameter;
    // From the top of the head of the parent loop to the underside of the yarn on the needle.
    const parentHead = scene.yarn.spans.find(
      (s) => s.loopId === state.loops.get(state.left[0]!)!.parent && s.part === 'head',
    )!;
    let top = -Infinity;
    for (let i = parentHead.start; i <= parentHead.end; i++) {
      top = Math.max(top, scene.yarn.points[i]![1]);
    }
    const wrapBottom = scene.needles[0]!.tip[1] - (params.needleDiameter + d) / 2;
    expect(wrapBottom - top).toBeGreaterThan(0.9 * d);
    expect(wrapBottom - top).toBeLessThan(2 * d);
  });

  it('a live loop in the middle of a row is as long as the stitch length to within 1 %', () => {
    for (const tension of [0, 0.5, 1]) {
      const params = { ...DEFAULT_PARAMS, tension };
      const scene = buildScene(state, params);
      expect(codes(scene)).toEqual([]);
      const { stitchLength } = stitchMetrics(params);
      // Loop 13 is on the left needle, loop 22 on the right needle, both away from the edges.
      for (const id of [13, 22]) {
        expect(Math.abs(yarnLength(scene, id) / stitchLength - 1)).toBeLessThan(0.01);
      }
    }
  });
});

describe('buildScene: warnings', () => {
  const state = westernStocking(SHAPE);

  it.each<[string, PhysicalParams]>([
    ['yarn too thick', { ...DEFAULT_PARAMS, yarnDiameter: 20 }],
    ['needle too thin', { ...DEFAULT_PARAMS, needleDiameter: 0.1 }],
    ['tension above 1', { ...DEFAULT_PARAMS, tension: 3 }],
    ['a parameter that is not a number', { ...DEFAULT_PARAMS, tension: NaN }],
  ])('clamps %s and says so', (_name, params) => {
    const scene = buildScene(state, params);
    expect(codes(scene)).toContain('clamped');
    assertContinuity(state, params, scene);
  });

  it('builds the scene for the clamped parameters', () => {
    const scene = buildScene(state, { yarnDiameter: 20, needleDiameter: 0, tension: -1 });
    const clamped = buildScene(state, { yarnDiameter: 8, needleDiameter: 2, tension: 0 });
    expect(scene.yarn.points).toEqual(clamped.yarn.points);
    expect(scene.yarn.radius).toBe(4);
    expect(scene.needles[0]!.diameter).toBe(2);
  });

  it('warns "clamped" when the yarn is too thick for the stitch length and the fabric is jammed', () => {
    const params = { yarnDiameter: 4, needleDiameter: 3, tension: 1 };
    const { stitchWidth, stitchLength } = stitchMetrics(params);
    expect(stitchWidth).toBeGreaterThan(stitchLength / K_WALE);
    expect(codes(buildScene(state, params))).toContain('clamped');
  });

  it('warns "clamped" when the stitch is too short to reach round the needle, and keeps the needle at its lowest', () => {
    const params = { yarnDiameter: 8, needleDiameter: 2, tension: 1 };
    const scene = buildScene(state, params);
    expect(codes(scene)).toContain('clamped');
    const { stitchLength } = stitchMetrics(params);
    expect(yarnLength(scene, 13)).toBeGreaterThan(stitchLength * 1.01);
    // The same height as with any other tension that is also too tight.
    const looser = buildScene(state, { ...params, tension: 0.9 });
    expect(codes(looser)).toContain('clamped');
    expect(looser.needles[0]!.tip[1]).toBeCloseTo(scene.needles[0]!.tip[1], 9);
  });

  it('warns "overlap", naming a loop, when yarn passes through yarn', () => {
    // Every loop twisted while the face changes every row: the legs have to change sides of
    // the fabric where they cross, and the model does not find room for that.
    const crowded = handState({
      mode: 'flat',
      ...SHAPE,
      twist: () => 'right',
      face: (row) => (row % 2 ? 'purl' : 'knit'),
    });
    const params = { yarnDiameter: 4, needleDiameter: 3, tension: 1 };
    const scene = buildScene(crowded, params);
    const overlap = scene.warnings.find((w) => w.code === 'overlap');
    expect(overlap).toBeDefined();
    expect(crowded.loops.has(overlap!.loopId!)).toBe(true);
    expect(minClearance(scene)).toBeLessThan(4 * (1 - OVERLAP_TOLERANCE));
    // The crossings themselves are still drawn the right way round.
    assertTwistVisible(crowded, params, scene);
  });

  it.each([
    ['Western stocking stitch', westernStocking(SHAPE)],
    ['stocking stitch with twisted rows', twistedRowsStocking(SHAPE)],
    ['garter stitch', garter({ stitches: 6, rows: 4, done: 3 })],
    ['a round', handState({ mode: 'round', ...SHAPE })],
  ])('%s has no overlap for the default parameters at any tension', (_name, fabric) => {
    for (const tension of [0, 0.25, 0.5, 0.75, 1]) {
      expect(codes(buildScene(fabric, { ...DEFAULT_PARAMS, tension }))).toEqual([]);
    }
  });
});

describe('buildScene: unusual states never throw', () => {
  const empty: KnitState = {
    mode: 'flat',
    loops: new Map(),
    left: [],
    right: [],
    yarnOrder: [],
    facing: 'RS',
    row: 1,
    workingYarn: 'back',
  };

  it('a state without loops gives two needles and no yarn', () => {
    const scene = buildScene(empty, DEFAULT_PARAMS);
    expect(scene.yarn.points).toEqual([]);
    expect(scene.yarn.spans).toEqual([]);
    expect(scene.needles).toHaveLength(2);
    expect(scene.warnings).toEqual([]);
    expect(minClearance(scene)).toBe(Infinity);
    for (const v of [...scene.bounds.min, ...scene.bounds.max])
      expect(Number.isFinite(v)).toBe(true);
  });

  it('a single stitch per row works in flat and in round mode', () => {
    for (const mode of ['flat', 'round'] as const) {
      const state = handState({ mode, stitches: 1, rows: 3, done: 0 });
      assertSceneInvariants(state, DEFAULT_PARAMS);
    }
  });

  it('an id in yarnOrder without a loop is skipped', () => {
    const state = westernStocking(SHAPE);
    const stray = {
      ...state,
      yarnOrder: [...state.yarnOrder.slice(0, 4), 999, ...state.yarnOrder.slice(4)],
    };
    expect(buildScene(stray, DEFAULT_PARAMS)).toEqual(buildScene(state, DEFAULT_PARAMS));
  });

  it('a state with loops on the right needle only', () => {
    const state = westernStocking(SHAPE);
    const scene = buildScene({ ...state, left: [] }, DEFAULT_PARAMS);
    const [left, right] = scene.needles;
    expect(left!.tip[0]).toBeLessThan(right!.tip[0]);
    expect(left!.tip[1]).toBeLessThan(right!.tip[1]);
    expect(Number.isFinite(yarnLength(scene))).toBe(true);
  });

  it('a state with no loop on any needle', () => {
    const state = westernStocking(SHAPE);
    const scene = buildScene({ ...state, left: [], right: [] }, DEFAULT_PARAMS);
    expect(parts(scene).at(-1)).toBe('working');
    expect([...scene.loops.values()].every((l) => l.onNeedle === null)).toBe(true);
    for (const p of scene.yarn.points) expect(p.every(Number.isFinite)).toBe(true);
  });

  it('loops that are not neighbours are joined all the same', () => {
    const state = westernStocking({ stitches: 4, rows: 1, done: 0 });
    const shuffled = { ...state, yarnOrder: [0, 2, 1, 3] };
    const scene = buildScene(shuffled, DEFAULT_PARAMS);
    for (const p of scene.yarn.points) expect(p.every(Number.isFinite)).toBe(true);
    expect(scene.loops.size).toBe(4);
  });

  it('a worked loop without a face, and a twisted loop in the foundation row', () => {
    const state = handState({ mode: 'flat', stitches: 3, rows: 2, done: 1, twist: () => 'left' });
    const faceless: KnitState = {
      ...state,
      loops: new Map([...state.loops].map(([id, loop]) => [id, { ...loop, face: null }])),
    };
    const scene = buildScene(faceless, DEFAULT_PARAMS);
    for (const p of scene.yarn.points) expect(p.every(Number.isFinite)).toBe(true);
    assertTwistVisible(state, DEFAULT_PARAMS);
  });
});

// Shrunk counter-examples of the property tests, kept as named cases (see docs/plans/07-testing.md).
describe('buildScene: former counter-examples', () => {
  it('a single loop of thick yarn on the thinnest needle has no kink where the working yarn leaves', () => {
    const state = handState({ mode: 'flat', stitches: 1, rows: 1, done: 0, workingYarn: 'front' });
    assertContinuity(state, { yarnDiameter: 4.033886605615316, needleDiameter: 2, tension: 0 });
  });

  it('a single loop at full tension has no kink where the legs meet the needle', () => {
    const state = handState({ mode: 'flat', stitches: 1, rows: 1, done: 0, workingYarn: 'front' });
    assertContinuity(state, {
      yarnDiameter: 2.003207216737913,
      needleDiameter: 2,
      tension: 0.9999999999999976,
    });
  });

  it('a foundation loop on the left needle is as long as the loops with parents on the right needle', () => {
    const state = handState({ mode: 'flat', stitches: 3, rows: 1, done: 2, workingYarn: 'front' });
    assertLiveLoopLength(state, {
      yarnDiameter: 3.4718157460444363,
      needleDiameter: 2,
      tension: 0,
    });
  });

  it('two foundation loops of thin yarn: the loop the working yarn leaves does not set the needle height for the other', () => {
    const state = handState({ mode: 'flat', stitches: 2, rows: 1, done: 0, workingYarn: 'front' });
    assertLiveLoopLength(state, { yarnDiameter: 0.5, needleDiameter: 2, tension: 0 });
  });

  it('after a turn the loop made last, which lacks half a sinker, is not too short', () => {
    const state = handState({ mode: 'flat', stitches: 2, rows: 2, done: 0, workingYarn: 'front' });
    expect(state.yarnOrder).toEqual([0, 1, 3, 2]);
    assertLiveLoopLength(state, { yarnDiameter: 0.5, needleDiameter: 2, tension: 0 });
  });

  it.each(['front', 'back'] as const)(
    'a column of thick yarn on the thinnest needle has no kink where the legs meet the needle (yarn in %s)',
    (workingYarn) => {
      const state = handState({ mode: 'flat', stitches: 1, rows: 2, done: 0, workingYarn });
      assertContinuity(state, { yarnDiameter: 6.366957732455661, needleDiameter: 2, tension: 0 });
    },
  );

  it('the legs of a twisted foundation loop cross once, also when both pass through the same point', () => {
    const state = handState({
      mode: 'flat',
      stitches: 3,
      rows: 2,
      done: 0,
      workingYarn: 'front',
      twist: (row, col) => (row === 0 && col === 1 ? 'right' : 'none'),
    });
    assertTwistVisible(state, {
      yarnDiameter: 0.5000000000000003,
      needleDiameter: 2,
      tension: 0.9917054192628627,
    });
  });
});
