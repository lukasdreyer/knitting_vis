import fc from 'fast-check';

// 200 runs locally, 1000 in CI. Reproduce a failure with FC_SEED=<seed>.
const seed = process.env['FC_SEED'];

fc.configureGlobal({
  numRuns: process.env['CI'] ? 1000 : 200,
  ...(seed !== undefined ? { seed: Number(seed) } : {}),
});
