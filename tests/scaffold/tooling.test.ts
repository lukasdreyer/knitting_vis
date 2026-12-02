import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

// Proves the unit and property test tooling works. Delete once real tests exist.
describe('tooling', () => {
  it('runs a unit test in Node without a DOM', () => {
    expect(typeof document).toBe('undefined');
  });

  it('runs a property test with the configured number of runs', () => {
    let runs = 0;
    fc.assert(
      fc.property(fc.integer(), fc.integer(), (a, b) => {
        runs += 1;
        return a + b === b + a;
      }),
    );
    expect(runs).toBe(process.env['CI'] ? 1000 : 200);
  });
});
