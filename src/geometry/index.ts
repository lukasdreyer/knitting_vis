// Public interface of the yarn geometry. See docs/plans/03-geometry.md.

export type * from './types';
export { buildScene } from './buildScene';
export type { YarnWeight } from './metrics';
export { DEFAULT_PARAMS, PARAM_RANGES, stitchMetrics, YARN_WEIGHTS } from './metrics';
export { measureMount, minClearance, windingAroundNeedle, yarnLength } from './measure';
