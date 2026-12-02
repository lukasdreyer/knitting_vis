export type KnitErrorCode =
  /** `createState` was asked for a stitch count that is not a positive integer. */
  | 'invalid-stitch-count'
  /** `run` was asked for a step count that is not a non-negative integer. */
  | 'invalid-step-count'
  /** An operation needs a loop on the left needle and there is none. */
  | 'no-loop-to-work'
  /** A needle refers to a loop id that is not in `loops` (a hand-built, inconsistent state). */
  | 'unknown-loop';

/** The only error type thrown by `src/core`. */
export class KnitError extends Error {
  readonly code: KnitErrorCode;

  constructor(code: KnitErrorCode, message: string) {
    super(message);
    this.name = 'KnitError';
    this.code = code;
  }
}
