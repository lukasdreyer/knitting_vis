// Debug dump of a YarnScene: JSON plus SVG projections (front view and needle-axis view),
// so the shapes can be inspected without the renderer.
//
//   npm run geometry:dump                 list the cases
//   npm run geometry:dump -- <case>       write test-results/geometry-dump/<case>.{json,front.svg,side.svg}
//   npm run geometry:dump -- all          write every case
//   npm run geometry:dump -- <case> --out <dir>
//
// Runs directly in Node (type stripping). The project's sources import each other without
// file extensions and import directories, which Node does not resolve by itself, hence the
// small resolve hook.

import { mkdirSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { KnitState } from '../src/core/types.ts';
import type { PhysicalParams, Vec3, YarnPart, YarnScene } from '../src/geometry/types.ts';

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier)) {
        try {
          return nextResolve(`${specifier}.ts`, context);
        } catch {
          // A directory, such as '../src/core'.
          return nextResolve(`${specifier}/index.ts`, context);
        }
      }
      throw error;
    }
  },
});

const geometry = await import('../src/geometry/index.ts');
const { closestApproach } = await import('../src/geometry/measure.ts');
const states = await import('../tests/support/geometryStates.ts');
const { GOLDEN_CASES, sceneToGoldenJson } = await import('../tests/support/geometryGolden.ts');
const { buildScene, DEFAULT_PARAMS, measureMount, minClearance, stitchMetrics, yarnLength } =
  geometry;

const SHAPE = { stitches: 6, rows: 3, done: 3 };

interface Case {
  readonly state: KnitState;
  readonly params: PhysicalParams;
}

/** The golden cases of tests/golden/geometry plus a few more for looking at. */
const CASES: Record<string, Case> = {
  ...GOLDEN_CASES,
  'single-western': { state: states.singleLoop('western'), params: DEFAULT_PARAMS },
  'single-eastern': { state: states.singleLoop('eastern'), params: DEFAULT_PARAMS },
  'mixed-mounts': {
    state: states.handState({
      mode: 'flat',
      stitches: 4,
      rows: 1,
      done: 0,
      mount: (_row, col) => (col % 2 === 0 ? 'western' : 'eastern'),
    }),
    params: DEFAULT_PARAMS,
  },
  'western-ws': {
    state: states.westernStocking({ stitches: 6, rows: 4, done: 2 }),
    params: DEFAULT_PARAMS,
  },
  garter: { state: states.garter({ stitches: 6, rows: 4, done: 3 }), params: DEFAULT_PARAMS },
  round: {
    state: states.handState({ mode: 'round', stitches: 6, rows: 3, done: 2 }),
    params: DEFAULT_PARAMS,
  },
  'round-start': {
    state: states.handState({ mode: 'round', stitches: 6, rows: 3, done: 0 }),
    params: DEFAULT_PARAMS,
  },
  tight: {
    state: states.westernStocking(SHAPE),
    params: { ...DEFAULT_PARAMS, tension: 1 },
  },
  loose: {
    state: states.westernStocking(SHAPE),
    params: { ...DEFAULT_PARAMS, tension: 0 },
  },
  'yarn-front': {
    state: states.handState({ mode: 'flat', ...SHAPE, workingYarn: 'front' }),
    params: DEFAULT_PARAMS,
  },
  large: {
    state: states.westernStocking({ stitches: 30, rows: 10, done: 15 }),
    params: DEFAULT_PARAMS,
  },
  'twisted-garter': {
    state: states.handState({
      mode: 'flat',
      stitches: 6,
      rows: 4,
      done: 3,
      twist: () => 'right',
      face: (row) => (row % 2 ? 'purl' : 'knit'),
    }),
    params: DEFAULT_PARAMS,
  },
};

const COLOURS: Record<YarnPart, string> = {
  leadingLeg: '#d1495b',
  trailingLeg: '#2e6f95',
  head: '#3a3a3a',
  sinker: '#9a9a9a',
  working: '#3c8d5a',
  roundJump: '#c9b458',
};

const round = (n: number, digits = 2) => Number(n.toFixed(digits));

/**
 * Orthographic projection drawn back to front, each piece of yarn with a pale outline so
 * that crossings read as over and under.
 * - front: the knitter's view, x to the right, y up.
 * - side: along the needles from the knitter's right, so the knitter (front, +z) is on the
 *   left and the back of the work on the right.
 */
function sceneToSvg(scene: YarnScene, view: 'front' | 'side', title: string): string {
  const project = (p: Vec3): { u: number; v: number; depth: number } =>
    view === 'front' ? { u: p[0], v: -p[1], depth: p[2] } : { u: -p[2], v: -p[1], depth: p[0] };
  const { min, max } = scene.bounds;
  const corners = [project(min), project(max)];
  const pad = 4 * scene.yarn.radius + 2;
  // Room above the drawing for the caption and the legend.
  const header = 26;
  const u0 = Math.min(corners[0]!.u, corners[1]!.u) - pad;
  const v0 = Math.min(corners[0]!.v, corners[1]!.v) - pad - header;
  const width = Math.max(100, Math.abs(corners[0]!.u - corners[1]!.u) + 2 * pad);
  const height = Math.abs(corners[0]!.v - corners[1]!.v) + 2 * pad + header;
  const d = 2 * scene.yarn.radius;

  const items: { depth: number; svg: string }[] = [];
  const { points, spans } = scene.yarn;
  const CHUNK = 3;
  for (const span of spans) {
    for (let i = span.start; i < span.end; i += CHUNK) {
      const end = Math.min(span.end, i + CHUNK);
      const piece = points.slice(i, end + 1).map(project);
      const path = piece.map((q) => `${round(q.u, 2)},${round(q.v, 2)}`).join(' ');
      const depth = piece.reduce((sum, q) => sum + q.depth, 0) / piece.length;
      const dash = span.part === 'roundJump' ? ` stroke-dasharray="${d} ${d}"` : '';
      items.push({
        depth,
        svg:
          `<polyline points="${path}" stroke="#fff" stroke-width="${round(d * 1.3, 2)}" stroke-linecap="butt"/>` +
          `<polyline points="${path}" stroke="${COLOURS[span.part]}" stroke-width="${round(d * 0.92, 2)}" stroke-linecap="round"${dash}/>`,
      });
    }
  }
  for (const needle of scene.needles) {
    const tip = project(needle.tip);
    const r = needle.diameter / 2;
    if (view === 'front') {
      const x = needle.direction[0] > 0 ? tip.u - needle.length : tip.u;
      items.push({
        depth: 0,
        svg: `<rect x="${round(x, 2)}" y="${round(tip.v - r, 2)}" width="${round(needle.length, 2)}" height="${round(2 * r, 2)}" rx="${round(r / 2, 2)}" fill="#e9dcc3" stroke="#a08c66" stroke-width="0.15"/>`,
      });
    } else {
      // In the side view the needle is drawn behind all yarn; its outline is repeated on top.
      items.push({
        depth: -Infinity,
        svg: `<circle cx="${round(tip.u, 2)}" cy="${round(tip.v, 2)}" r="${round(r, 2)}" fill="#e9dcc3"/>`,
      });
      items.push({
        depth: Infinity,
        svg: `<circle cx="${round(tip.u, 2)}" cy="${round(tip.v, 2)}" r="${round(r, 2)}" fill="none" stroke="#a08c66" stroke-width="0.2" stroke-dasharray="0.6 0.6"/>`,
      });
    }
  }
  items.sort((a, b) => a.depth - b.depth);

  const legend = (Object.keys(COLOURS) as YarnPart[])
    .map(
      (part, k) =>
        `<tspan x="${round(u0 + 2, 2)}" dy="${k === 0 ? 0 : 3.2}" fill="${COLOURS[part]}">${part}</tspan>`,
    )
    .join('');
  const caption =
    view === 'front'
      ? 'front view, as the knitter sees it'
      : 'needle-axis view from the knitter’s right; knitter (front) on the left';
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${round(u0, 2)} ${round(v0, 2)} ${round(width, 2)} ${round(height, 2)}" width="${Math.round(width * 10)}" height="${Math.round(height * 10)}" fill="none" stroke-linejoin="round">`,
    `<rect x="${round(u0, 2)}" y="${round(v0, 2)}" width="${round(width, 2)}" height="${round(height, 2)}" fill="#fff"/>`,
    ...items.map((item) => item.svg),
    `<text x="${round(u0 + 2, 2)}" y="${round(v0 + 4, 2)}" font-family="sans-serif" font-size="2.4" fill="#222">${title}: ${caption}</text>`,
    `<text y="${round(v0 + 8, 2)}" font-family="sans-serif" font-size="2.4">${legend}</text>`,
    '</svg>',
    '',
  ].join('\n');
}

function dump(name: string, outDir: string): void {
  const { state, params } = CASES[name]!;
  const scene = buildScene(state, params);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, `${name}.json`), sceneToGoldenJson(scene));
  writeFileSync(join(outDir, `${name}.front.svg`), sceneToSvg(scene, 'front', name));
  writeFileSync(join(outDir, `${name}.side.svg`), sceneToSvg(scene, 'side', name));
  const metrics = stitchMetrics(params);
  const live = [...state.left, ...state.right];
  const mounts = live.map((id) => measureMount(scene, id)[0]).join('');
  const lengths = live.map((id) => yarnLength(scene, id));
  const approach = closestApproach(scene.yarn.points, 2 * scene.yarn.radius);
  const where = (index: number) => {
    const span = scene.yarn.spans.find((s) => s.start <= index && index <= s.end);
    return `${span?.part}@${span?.loopId ?? '-'}`;
  };
  console.log(
    [
      name.padEnd(20),
      `points ${String(scene.yarn.points.length).padStart(6)}`,
      `clearance/d ${(minClearance(scene) / params.yarnDiameter).toFixed(3)}`,
      `stitch ${metrics.stitchLength.toFixed(1)} w ${metrics.stitchWidth.toFixed(1)} h ${metrics.rowHeight.toFixed(1)}`,
      `live length ${Math.min(...lengths).toFixed(1)}..${Math.max(...lengths).toFixed(1)}`,
      `mounts ${mounts}`,
      `warnings ${scene.warnings.map((w) => w.code).join(',') || '-'}`,
      `closest ${where(approach.i)} / ${where(approach.j)}`,
    ].join('  '),
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const outAt = args.indexOf('--out');
  const outDir =
    outAt >= 0 && args[outAt + 1]
      ? resolve(args[outAt + 1]!)
      : join(dirname(fileURLToPath(import.meta.url)), '..', 'test-results', 'geometry-dump');
  const names = args.filter((arg, i) => !arg.startsWith('--') && (outAt < 0 || i !== outAt + 1));
  const selected = names.includes('all') ? Object.keys(CASES) : names;
  const unknown = selected.filter((name) => !(name in CASES));
  if (selected.length === 0 || unknown.length > 0) {
    if (unknown.length > 0) console.error(`Unknown case: ${unknown.join(', ')}`);
    console.log(`Usage: npm run geometry:dump -- <case>|all [--out <dir>]`);
    console.log(`Cases: ${Object.keys(CASES).join(', ')}`);
    process.exitCode = unknown.length > 0 ? 1 : 0;
  } else {
    for (const name of selected) dump(name, outDir);
    console.log(`Written to ${outDir}`);
  }
}
