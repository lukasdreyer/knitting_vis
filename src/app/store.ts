// A minimal store: one immutable object, shallow patches, subscriptions with a selector.

export type Patch<T> = Partial<T> | ((state: T) => Partial<T>);

export interface Store<T> {
  get(): T;
  /** Merges the patch (or what the function returns) into the state and notifies. */
  set(patch: Patch<T>): void;
  /**
   * Calls `callback` whenever the selected value changes (`Object.is` unless `equal` is
   * given). Not called at subscription time. Returns the unsubscriber.
   */
  subscribe<S>(
    selector: (state: T) => S,
    callback: (selected: S, previous: S) => void,
    equal?: (a: S, b: S) => boolean,
  ): () => void;
}

interface Subscription<T> {
  /** Compares the selection with the last one seen and calls back if it changed. */
  notify(state: T): void;
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial;
  const subscriptions = new Set<Subscription<T>>();

  return {
    get: () => state,

    set(patch) {
      const changes = typeof patch === 'function' ? patch(state) : patch;
      const keys = Object.keys(changes) as (keyof T)[];
      if (keys.every((key) => Object.is(state[key], changes[key]))) return;
      state = { ...state, ...changes };
      // A callback may unsubscribe others or set the state again; each subscription compares
      // against the latest state when its turn comes.
      for (const subscription of [...subscriptions]) {
        if (subscriptions.has(subscription)) subscription.notify(state);
      }
    },

    subscribe<S>(
      selector: (state: T) => S,
      callback: (selected: S, previous: S) => void,
      equal: (a: S, b: S) => boolean = Object.is,
    ) {
      let last = selector(state);
      const subscription: Subscription<T> = {
        notify(next) {
          const selected = selector(next);
          if (equal(selected, last)) return;
          const previous = last;
          last = selected;
          callback(selected, previous);
        },
      };
      subscriptions.add(subscription);
      return () => subscriptions.delete(subscription);
    },
  };
}
