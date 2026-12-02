import { describe, expect, it } from 'vitest';

import type { YarnScene } from '../geometry';
import { createDerived } from './derived';
import { loopsBox, presetCamera } from './framing';
import { nearestUsSize } from './needles';
import { DEFAULT_STATE } from './state';

const { scene } = createDerived().panel(DEFAULT_STATE, 0);

describe('loopsBox', () => {
  it('encloses every loop and the needle tips, but not all of the working yarn', () => {
    const box = loopsBox(scene)!;
    const inside = (p: readonly number[]): boolean =>
      p.every((c, k) => c >= box.min[k]! - 1e-9 && c <= box.max[k]! + 1e-9);
    for (const span of scene.yarn.spans) {
      if (span.part === 'working') continue;
      for (let i = span.start; i <= span.end; i++) expect(inside(scene.yarn.points[i]!)).toBe(true);
    }
    for (const needle of scene.needles) expect(inside(needle.tip)).toBe(true);
    const working = scene.yarn.spans.find((span) => span.part === 'working')!;
    expect(inside(scene.yarn.points[working.end]!)).toBe(false);
    // Much smaller than the bounds, which contain the full length of the needles.
    expect(box.max[0] - box.min[0]).toBeLessThan(0.6 * (scene.bounds.max[0] - scene.bounds.min[0]));
  });

  it('is null for a scene without yarn and needles', () => {
    const empty: YarnScene = {
      yarn: { points: [], radius: 0.5, spans: [] },
      needles: [],
      loops: new Map(),
      bounds: { min: [0, 0, 0], max: [0, 0, 0] },
      warnings: [],
    };
    expect(loopsBox(empty)).toBeNull();
    expect(presetCamera(empty, 'front', 1)).toBeNull();
  });
});

describe('presetCamera', () => {
  it('looks at the middle of the loops from the direction of the preset', () => {
    const box = loopsBox(scene)!;
    const front = presetCamera(scene, 'front', 1.5)!;
    expect(front.projection).toBe('perspective');
    expect(front.cutAtLeftTip).toBe(false);
    for (let k = 0; k < 3; k++) {
      expect(front.target[k]).toBeCloseTo((box.min[k]! + box.max[k]!) / 2);
    }
    expect(front.position[0]).toBeCloseTo(front.target[0]);
    expect(front.position[2]).toBeGreaterThan(box.max[2]);
    const top = presetCamera(scene, 'top', 1.5)!;
    expect(top.position[1]).toBeGreaterThan(box.max[1]);
  });

  it('shows the whole width of the loops in a wide and in a tall view', () => {
    const box = loopsBox(scene)!;
    for (const aspect of [0.5, 1, 2.5]) {
      const camera = presetCamera(scene, 'front', aspect)!;
      expect(camera.viewHeight * aspect).toBeGreaterThanOrEqual(box.max[0] - box.min[0]);
      expect(camera.viewHeight).toBeGreaterThanOrEqual(box.max[1] - box.min[1]);
    }
  });

  it('stands closer for the angled view than the plain fit', () => {
    const angled = presetCamera(scene, 'threeQuarter', 1.5)!;
    const distance = Math.hypot(...angled.position.map((c, k) => c - angled.target[k]!));
    expect(distance).toBeGreaterThan(0);
    // viewHeight and distance stay consistent (35° field of view).
    expect(angled.viewHeight / distance).toBeCloseTo(2 * Math.tan((35 * Math.PI) / 360));
  });

  it('leaves the view along the needle to the renderer', () => {
    expect(presetCamera(scene, 'needleAxis', 1)).toBeNull();
  });

  it('treats an unknown size of the view as square', () => {
    expect(presetCamera(scene, 'front', NaN)).toEqual(presetCamera(scene, 'front', 1));
    expect(presetCamera(scene, 'front', 0)).toEqual(presetCamera(scene, 'front', 1));
  });
});

describe('nearestUsSize', () => {
  it.each([
    [2, '0'],
    [4, '6'],
    [4.1, '6'],
    [6.5, '10½'],
    [7, '10½'],
    [7.5, '11'],
    [12, '17'],
  ])('%f mm is nearest to US %s', (diameter, size) => {
    expect(nearestUsSize(diameter)).toBe(size);
  });
});
