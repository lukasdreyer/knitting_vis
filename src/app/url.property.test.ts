import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { DEFAULT_STATE, normalize } from './state';
import type { AppState } from './state';
import { appState } from './testing/appArbitraries';
import { decodeState, encodeState } from './url';

/** What a link does not carry is taken from the defaults given to `decodeState`. */
const local = (state: AppState): AppState => ({
  ...DEFAULT_STATE,
  locale: state.locale,
  playing: state.playing,
  speed: state.speed,
});

describe('URL hash', () => {
  it('decoding an encoded state gives the same state back', () => {
    fc.assert(
      fc.property(appState(), (state) => {
        expect(decodeState(encodeState(state), local(state))).toEqual(state);
        expect(decodeState(`#${encodeState(state)}`, local(state))).toEqual(state);
      }),
    );
  });

  it('a link only uses characters that survive being pasted into a chat', () => {
    fc.assert(
      fc.property(appState(), (state) => {
        // A view, a lesson step, or a lesson step with a view.
        expect(encodeState(state)).toMatch(
          /^(v1=[A-Za-z0-9.,_-]+|lesson=[a-z-]+&step=\d+(&v1=[A-Za-z0-9.,_-]+)?)$/,
        );
      }),
    );
  });

  it('language, playing and speed are not in the link', () => {
    fc.assert(
      fc.property(appState(), appState(), (state, other) => {
        const sameShared: AppState = {
          ...state,
          locale: other.locale,
          playing: other.playing,
          speed: other.speed,
        };
        expect(encodeState(sameShared)).toBe(encodeState(state));
      }),
    );
  });

  it('decoding any string never throws and gives a valid state', () => {
    fc.assert(
      fc.property(fc.string(), (text) => {
        const state = decodeState(text, DEFAULT_STATE);
        expect(normalize(state)).toEqual(state);
      }),
    );
  });

  it('decoding a truncated or damaged link never throws and gives a valid state', () => {
    fc.assert(
      fc.property(
        appState(),
        fc.nat(),
        fc.nat(),
        fc.string({ maxLength: 3 }),
        (state, cut, at, junk) => {
          const hash = encodeState(state);
          const truncated = hash.slice(0, cut % (hash.length + 1));
          const position = at % (hash.length + 1);
          const damaged = hash.slice(0, position) + junk + hash.slice(position + 1);
          for (const text of [
            truncated,
            damaged,
            `v1=${junk}_${hash.slice(3)}`,
            `lesson=${junk}&step=${junk}&${hash}`,
          ]) {
            const decoded = decodeState(text, DEFAULT_STATE);
            expect(normalize(decoded)).toEqual(decoded);
          }
        },
      ),
    );
  });
});
