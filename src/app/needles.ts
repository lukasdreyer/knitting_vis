// US needle sizes, for the secondary read-out of the needle slider. Metric is primary.

/** Metric diameter in mm → US size, for the sizes in common use. */
export const US_NEEDLE_SIZES: readonly (readonly [number, string])[] = [
  [2, '0'],
  [2.25, '1'],
  [2.75, '2'],
  [3.25, '3'],
  [3.5, '4'],
  [3.75, '5'],
  [4, '6'],
  [4.5, '7'],
  [5, '8'],
  [5.5, '9'],
  [6, '10'],
  [6.5, '10½'],
  [8, '11'],
  [9, '13'],
  [10, '15'],
  [12, '17'],
];

/** The US size whose diameter is nearest to `diameter` mm. */
export function nearestUsSize(diameter: number): string {
  let best = US_NEEDLE_SIZES[0]!;
  for (const entry of US_NEEDLE_SIZES) {
    if (Math.abs(entry[0] - diameter) < Math.abs(best[0] - diameter)) best = entry;
  }
  return best[1];
}
