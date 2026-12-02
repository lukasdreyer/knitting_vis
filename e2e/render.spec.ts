import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Component tests of the WebGL shell of src/render3d on its test page (e2e/fixtures/render.ts),
// with real WebGL through software rendering. What can be computed without a GL context is
// tested in src/render3d/*.test.ts.

const PAGE = '/e2e/fixtures/render.html';

/** Opens the test page and collects everything the browser complains about. */
async function open(page: Page, query = ''): Promise<string[]> {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') problems.push(msg.text());
  });
  page.on('pageerror', (err) => problems.push(err.message));
  await page.goto(`${PAGE}?${query}`);
  await page.waitForFunction(() => window.renderFixture !== undefined);
  await page.evaluate(() => window.renderFixture!.settled());
  return problems;
}

test('draws the scene: the canvas is not blank', async ({ page }) => {
  const problems = await open(page);
  await expect(page.locator('#view canvas')).toHaveCount(1);
  // Background, shaded yarn, needles: far more than a handful of colours.
  expect(await page.evaluate(() => window.renderFixture!.distinctColours())).toBeGreaterThan(50);
  expect(problems).toEqual([]);
});

test('highlight and theme change the picture', async ({ page }) => {
  await open(page, 'highlight=none');
  const snapshot = (): Promise<string> =>
    page.evaluate(() => document.querySelector<HTMLCanvasElement>('#view canvas')!.toDataURL());
  const plain = await snapshot();
  await page.evaluate(async () => {
    const fixture = window.renderFixture!;
    fixture.renderer.setOptions({ ...fixture.options, highlight: 'leadingLeg' });
    await fixture.settled();
  });
  const highlighted = await snapshot();
  expect(highlighted).not.toBe(plain);
  await page.evaluate(async () => {
    const fixture = window.renderFixture!;
    fixture.renderer.setOptions({ ...fixture.options, highlight: 'leadingLeg', theme: 'dark' });
    await fixture.settled();
  });
  expect(await snapshot()).not.toBe(highlighted);
});

test('pick returns the loop at the projected position of its yarn', async ({ page }) => {
  // Seen from above, the head of every live loop lies on top of its needle, unobstructed.
  await open(page, 'preset=top');
  const result = await page.evaluate(() => {
    const { renderer, scene, state } = window.renderFixture!;
    return [...state.left, ...state.right].map((id) => {
      const head = scene.yarn.spans.find((span) => span.loopId === id && span.part === 'head')!;
      const point = scene.yarn.points[Math.floor((head.start + head.end) / 2)]!;
      const at = renderer.project(point);
      return { id, visible: at.visible, picked: renderer.pick(at.clientX, at.clientY) };
    });
  });
  expect(result.length).toBeGreaterThanOrEqual(8);
  for (const loop of result) {
    expect(loop.visible).toBe(true);
    expect(loop.picked).toBe(loop.id);
  }
});

test('pick returns null beside the knitting and on a bare needle', async ({ page }) => {
  await open(page, 'preset=front');
  const result = await page.evaluate(() => {
    const { renderer, scene } = window.renderFixture!;
    const rect = document.querySelector('#view canvas')!.getBoundingClientRect();
    const left = scene.needles.find((needle) => needle.id === 'left')!;
    // On the left needle, well behind its last loop.
    const xs = scene.yarn.points.map((p) => p[0]);
    const bare = renderer.project([Math.min(...xs) - 6, left.tip[1], left.tip[2]]);
    return {
      corner: renderer.pick(rect.left + 3, rect.top + 3),
      outside: renderer.pick(rect.left - 50, rect.top - 50),
      bareVisible: bare.visible,
      bare: renderer.pick(bare.clientX, bare.clientY),
    };
  });
  expect(result).toEqual({ corner: null, outside: null, bareVisible: true, bare: null });
});

test('in the needle-axis view the right needle and its loops are cut away', async ({ page }) => {
  await open(page, 'preset=needleAxis');
  const result = await page.evaluate(() => {
    const { renderer, scene, state } = window.renderFixture!;
    const camera = renderer.getCameraState();
    const pickLoop = (id: number): number | null => {
      // Topmost point of the loop, on the outside of the yarn: nothing is drawn above it.
      const mine = scene.yarn.spans.filter((span) => span.loopId === id);
      let top = scene.yarn.points[mine[0]!.start]!;
      for (const span of mine) {
        for (let i = span.start; i <= span.end; i++) {
          if (scene.yarn.points[i]![1] > top[1]) top = scene.yarn.points[i]!;
        }
      }
      const at = renderer.project([top[0], top[1] + 0.5 * scene.yarn.radius, top[2]]);
      return renderer.pick(at.clientX, at.clientY);
    };
    return {
      projection: camera.projection,
      cut: camera.cutAtLeftTip,
      // The loops of the left needle are stacked behind each other; the first is in front.
      left: pickLoop(state.left[0]!),
      expectedLeft: state.left[0]!,
      right: state.right.map(pickLoop),
    };
  });
  expect(result.projection).toBe('orthographic');
  expect(result.cut).toBe(true);
  expect(result.left).toBe(result.expectedLeft);
  expect(result.right.length).toBeGreaterThan(0);
  for (const picked of result.right) expect(picked).toBeNull();
});

test('dispose and re-create leaves one canvas and no complaints, also beyond the context limit', async ({
  page,
}) => {
  const problems = await open(page);
  // Browsers allow about 16 live WebGL contexts; leaked ones would show up as a warning.
  for (let round = 0; round < 20; round++) {
    await page.evaluate(() => window.renderFixture!.recreate());
  }
  await page.evaluate(() => window.renderFixture!.settled());
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(await page.evaluate(() => window.renderFixture!.distinctColours())).toBeGreaterThan(50);
  expect(problems).toEqual([]);
});

test('dispose removes the canvas and may be called twice', async ({ page }) => {
  const problems = await open(page);
  await page.evaluate(() => {
    window.renderFixture!.renderer.dispose();
    window.renderFixture!.renderer.dispose();
  });
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('two renderers coexist and keep their own cameras', async ({ page }) => {
  const problems = await open(page, 'preset=front');
  const result = await page.evaluate(async () => {
    const fixture = window.renderFixture!;
    const second = fixture.mountSecond('top');
    await fixture.settled();
    return {
      first: fixture.renderer.getCameraState(),
      second: second.getCameraState(),
      firstColours: fixture.distinctColours('#view canvas'),
      secondColours: fixture.distinctColours('#second canvas'),
    };
  });
  await expect(page.locator('canvas')).toHaveCount(2);
  expect(result.firstColours).toBeGreaterThan(50);
  expect(result.secondColours).toBeGreaterThan(50);
  // Front: camera in front of the target. Top: camera above it.
  expect(result.first.position[2]).toBeGreaterThan(result.first.target[2] + 10);
  expect(result.second.position[1]).toBeGreaterThan(result.second.target[1] + 10);
  expect(problems).toEqual([]);
});

test('resize follows the container and keeps the aspect ratio of the picture', async ({ page }) => {
  await open(page, 'preset=needleAxis');
  // Lengths on screen of 10 mm upwards and 10 mm towards the knitter, seen along the needle.
  const measure = (): Promise<{
    vertical: number;
    horizontal: number;
    width: number;
    height: number;
  }> =>
    page.evaluate(() => {
      const { renderer } = window.renderFixture!;
      const { target } = renderer.getCameraState();
      const o = renderer.project(target);
      const up = renderer.project([target[0], target[1] + 10, target[2]]);
      const front = renderer.project([target[0], target[1], target[2] + 10]);
      const canvas = document.querySelector<HTMLCanvasElement>('#view canvas')!;
      return {
        vertical: Math.hypot(up.clientX - o.clientX, up.clientY - o.clientY),
        horizontal: Math.hypot(front.clientX - o.clientX, front.clientY - o.clientY),
        width: canvas.width,
        height: canvas.height,
      };
    });
  const before = await measure();
  expect(before).toMatchObject({ width: 800, height: 600 });
  expect(before.vertical).toBeCloseTo(before.horizontal, 3);

  await page.evaluate(async () => {
    const view = document.querySelector<HTMLElement>('#view')!;
    view.style.width = '500px';
    view.style.height = '700px';
    window.renderFixture!.renderer.resize();
    await window.renderFixture!.settled();
  });
  const after = await measure();
  expect(after).toMatchObject({ width: 500, height: 700 });
  // A circle is still a circle …
  expect(after.vertical).toBeCloseTo(after.horizontal, 3);
  // … and the picture is scaled with the height of the view, not stretched.
  expect(after.vertical / before.vertical).toBeCloseTo(700 / 600, 3);
  const box = await page.locator('#view canvas').boundingBox();
  expect(box).toMatchObject({ width: 500, height: 700 });
});

test('a new scene does not move the camera; a preset fits it again', async ({ page }) => {
  await open(page, 'preset=threeQuarter');
  const result = await page.evaluate(async () => {
    const fixture = window.renderFixture!;
    const before = fixture.renderer.getCameraState();
    fixture.setParams({ yarnDiameter: 4, needleDiameter: 8, tension: 0.1 });
    await fixture.settled();
    const afterScene = fixture.renderer.getCameraState();
    fixture.renderer.setCamera('threeQuarter');
    const afterPreset = fixture.renderer.getCameraState();
    return { before, afterScene, afterPreset };
  });
  expect(result.afterScene).toEqual(result.before);
  // Thicker yarn on thicker needles is a larger piece of knitting.
  expect(result.afterPreset.viewHeight).toBeGreaterThan(result.before.viewHeight * 1.2);
});

test('camera state round-trips and setCameraState does not notify', async ({ page }) => {
  await open(page, 'preset=front');
  const result = await page.evaluate(() => {
    const { renderer } = window.renderFixture!;
    const calls: string[] = [];
    const unsubscribe = renderer.onCameraChange((state) => calls.push(state.projection));
    const front = renderer.getCameraState();

    renderer.setCamera('needleAxis');
    const axis = renderer.getCameraState();
    const afterPreset = calls.length;

    renderer.setCameraState(front);
    const restored = renderer.getCameraState();
    renderer.setCameraState(axis);
    const axisAgain = renderer.getCameraState();
    const afterSet = calls.length;

    unsubscribe();
    renderer.setCamera('top');
    return { front, restored, axis, axisAgain, afterPreset, afterSet, calls };
  });
  expect(result.afterPreset).toBe(1);
  expect(result.afterSet).toBe(1);
  expect(result.calls).toEqual(['orthographic']);
  for (const [a, b] of [
    [result.restored, result.front],
    [result.axisAgain, result.axis],
  ] as const) {
    expect(a.projection).toBe(b.projection);
    expect(a.cutAtLeftTip).toBe(b.cutAtLeftTip);
    expect(a.viewHeight).toBeCloseTo(b.viewHeight, 6);
    for (let k = 0; k < 3; k++) {
      expect(a.position[k]).toBeCloseTo(b.position[k]!, 6);
      expect(a.target[k]).toBeCloseTo(b.target[k]!, 6);
    }
  }
});

test('dragging orbits the camera around its target and notifies listeners', async ({ page }) => {
  await open(page, 'preset=front');
  await page.evaluate(() => {
    const calls: unknown[] = [];
    window.renderFixture!.renderer.onCameraChange((state) => calls.push(state));
    (window as unknown as { cameraCalls: unknown[] }).cameraCalls = calls;
  });
  const before = await page.evaluate(() => window.renderFixture!.renderer.getCameraState());
  const box = (await page.locator('#view canvas').boundingBox())!;
  await page.mouse.move(box.x + 400, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(box.x + 520, box.y + 330, { steps: 5 });
  await page.mouse.up();
  const after = await page.evaluate(() => window.renderFixture!.renderer.getCameraState());
  const calls = await page.evaluate(
    () => (window as unknown as { cameraCalls: unknown[] }).cameraCalls.length,
  );
  expect(calls).toBeGreaterThan(0);
  expect(after.target).toEqual(before.target);
  // Dragging to the right turns the scene to the right: the camera moves to the left.
  expect(after.position[0]).toBeLessThan(before.position[0] - 5);
  expect(after.viewHeight).toBeCloseTo(before.viewHeight, 6);

  // The wheel zooms.
  await page.mouse.wheel(0, -300);
  const zoomed = await page.evaluate(() => window.renderFixture!.renderer.getCameraState());
  expect(zoomed.viewHeight).toBeLessThan(after.viewHeight);
});

test('rebuilding a 6-row × 20-stitch scene on every frame: CPU time per frame', async ({
  page,
}, testInfo) => {
  await open(page);
  const result = await page.evaluate(() => window.renderFixture!.bench(60));
  testInfo.annotations.push({ type: 'bench', description: JSON.stringify(result) });
  console.log('slider benchmark:', JSON.stringify(result));
  expect(result.points).toBeGreaterThan(10_000);
  // The frame rate itself depends on the rasteriser, which is software here. What the code
  // controls is the time it needs to produce a frame's data: about 20 ms on the development
  // machine while the other tests run, within the 33 ms of 30 frames per second. The limit
  // asserted is twice that budget, so that a loaded CI machine does not fail the test while
  // a real regression still does.
  expect(result.buildSceneMs + result.setSceneMs).toBeLessThan(2 * (1000 / 30));
});
