import { describe, expect, it, vi } from 'vitest';

import { createStore } from './store';

interface State {
  count: number;
  name: string;
  nested: { value: number };
}

const initial: State = { count: 0, name: 'a', nested: { value: 1 } };

describe('createStore', () => {
  it('returns the initial state and merges patches without mutating', () => {
    const store = createStore(initial);
    expect(store.get()).toBe(initial);
    store.set({ count: 1 });
    expect(store.get()).toEqual({ ...initial, count: 1 });
    expect(initial.count).toBe(0);
    expect(store.get().nested).toBe(initial.nested);
  });

  it('accepts a function of the current state', () => {
    const store = createStore(initial);
    store.set((state) => ({ count: state.count + 5 }));
    store.set((state) => ({ count: state.count + 5 }));
    expect(store.get().count).toBe(10);
  });

  it('keeps the same state object when a patch changes nothing', () => {
    const store = createStore(initial);
    const callback = vi.fn();
    store.subscribe((state) => state, callback);
    store.set({ count: 0, name: 'a' });
    expect(store.get()).toBe(initial);
    expect(callback).not.toHaveBeenCalled();
  });

  it('calls a subscriber only when its selection changes, with new and previous value', () => {
    const store = createStore(initial);
    const onCount = vi.fn();
    const onName = vi.fn();
    store.subscribe((state) => state.count, onCount);
    store.subscribe((state) => state.name, onName);
    expect(onCount).not.toHaveBeenCalled();
    store.set({ count: 2 });
    expect(onCount).toHaveBeenCalledExactlyOnceWith(2, 0);
    expect(onName).not.toHaveBeenCalled();
    store.set({ name: 'b' });
    expect(onName).toHaveBeenCalledExactlyOnceWith('b', 'a');
    expect(onCount).toHaveBeenCalledTimes(1);
  });

  it('uses the given equality for selections that are new objects each time', () => {
    const store = createStore(initial);
    const callback = vi.fn();
    store.subscribe(
      (state) => ({ double: state.count * 2 }),
      callback,
      (a, b) => a.double === b.double,
    );
    store.set({ name: 'other' });
    expect(callback).not.toHaveBeenCalled();
    store.set({ count: 3 });
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback.mock.calls[0]?.[0]).toEqual({ double: 6 });
  });

  it('stops calling after unsubscribing, also when that happens during a notification', () => {
    const store = createStore(initial);
    const second = vi.fn();
    let offSecond: () => void = () => {};
    store.subscribe(
      (state) => state.count,
      () => offSecond(),
    );
    offSecond = store.subscribe((state) => state.count, second);
    store.set({ count: 1 });
    expect(second).not.toHaveBeenCalled();
  });

  it('lets a subscriber set the state; every subscriber ends up with the final state', () => {
    const store = createStore(initial);
    const seen: number[] = [];
    store.subscribe(
      (state) => state.count,
      (count) => {
        if (count < 3) store.set({ count: count + 1 });
      },
    );
    store.subscribe(
      (state) => state.count,
      (count) => seen.push(count),
    );
    store.set({ count: 1 });
    expect(store.get().count).toBe(3);
    expect(seen.at(-1)).toBe(3);
  });
});
