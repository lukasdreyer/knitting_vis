import type { KnitState } from './types';

export interface RowSummary {
  /** `Loop.row` of the loops counted here; 0 is the foundation row. */
  readonly row: number;
  /** Loops of this row with a Western mount. */
  readonly western: number;
  /** Loops of this row with an Eastern mount. */
  readonly eastern: number;
  /** Worked loops of this row that are twisted. */
  readonly twisted: number;
  /** Worked loops of this row that are not twisted. */
  readonly open: number;
  /** Loops of this row that are still on a needle. */
  readonly live: number;
}

export interface Summary {
  readonly twisted: number;
  readonly open: number;
  readonly live: number;
  /** One entry per row; the index is the row number. */
  readonly byRow: readonly RowSummary[];
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/**
 * Counts twisted, open and live loops, in total and per row (the row a loop was made in).
 * A loop counts as worked once it has a face.
 */
export function summarize(state: KnitState): Summary {
  const byRow: Mutable<RowSummary>[] = [];
  const total = { twisted: 0, open: 0, live: 0 };
  // Loops are stored in the order they were made, so rows appear in ascending order.
  for (const loop of state.loops.values()) {
    const row = (byRow[loop.row] ??= {
      row: loop.row,
      western: 0,
      eastern: 0,
      twisted: 0,
      open: 0,
      live: 0,
    });
    const status = loop.face === null ? 'live' : loop.twist === 'none' ? 'open' : 'twisted';
    row[loop.mount] += 1;
    row[status] += 1;
    total[status] += 1;
  }
  return { ...total, byRow };
}
