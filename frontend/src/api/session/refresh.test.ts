import { describe, expect, it, vi } from 'vitest';

import { createSessionRefresher } from './refresh';
import type { TokenPair, TokenStore } from './token-store';

function memoryStore(refreshToken?: string): TokenStore {
  let access: string | undefined;
  let generation = 1;
  let sessionId: string | undefined = 'session-1';
  let refresh = refreshToken;
  return {
    getSessionId: () => sessionId,
    start(pair) {
      sessionId = `session-${++generation}`;
      access = pair.accessToken;
      refresh = pair.refreshToken;
    },
    getAccessToken: () => access,
    getRefreshToken: () => refresh,
    save(pair) {
      access = pair.accessToken;
      refresh = pair.refreshToken;
    },
    clear() {
      sessionId = undefined;
      access = undefined;
      refresh = undefined;
    },
  };
}

/** A lock manager that runs callbacks one at a time, like navigator.locks across tabs. */
function serialLocks(): Pick<LockManager, 'request'> {
  let queue: Promise<unknown> = Promise.resolve();
  const request = (_name: string, callback: () => Promise<unknown>) => {
    const run = queue.then(callback);
    queue = run.catch(() => undefined);
    return run;
  };
  return { request } as unknown as Pick<LockManager, 'request'>;
}

function rotatingServer() {
  let generation = 0;
  return vi.fn((refreshToken: string): Promise<TokenPair | undefined> => {
    if (refreshToken !== `r${generation}`) {
      return Promise.resolve(undefined);
    }
    generation += 1;
    return Promise.resolve({ accessToken: `a${generation}`, refreshToken: `r${generation}` });
  });
}

describe('createSessionRefresher', () => {
  it.each(['clear', 'replace'] as const)(
    'discards a delayed successful refresh after %s',
    async (change) => {
      let answer: (pair: TokenPair) => void = () => undefined;
      const store = memoryStore('r0');
      const refresh = createSessionRefresher({
        store,
        callRefresh: () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
      });
      const pending = refresh();
      if (change === 'clear') store.clear();
      else store.save({ accessToken: 'new-account', refreshToken: 'new-refresh' });
      answer({ accessToken: 'stale', refreshToken: 'stale-refresh' });
      expect(await pending).toBeUndefined();
      expect(store.getRefreshToken()).toBe(change === 'clear' ? undefined : 'new-refresh');
    },
  );

  it('makes one call for concurrent callers in a tab', async () => {
    const callRefresh = rotatingServer();
    const refresh = createSessionRefresher({ store: memoryStore('r0'), callRefresh });

    const results = await Promise.all([refresh(), refresh(), refresh()]);

    expect(results).toEqual([true, true, true]);
    expect(callRefresh).toHaveBeenCalledTimes(1);
  });

  it('lets a second tab use the token the first one just stored', async () => {
    const callRefresh = rotatingServer();
    const locks = serialLocks();
    // Two tabs share localStorage (the refresh token) but not memory (the access token).
    const shared = memoryStore('r0');
    const tab = (): TokenStore => {
      let access: string | undefined;
      return {
        getSessionId: () => shared.getSessionId(),
        start(pair) {
          access = pair.accessToken;
          shared.start(pair);
        },
        getAccessToken: () => access,
        getRefreshToken: () => shared.getRefreshToken(),
        save(pair) {
          access = pair.accessToken;
          shared.save(pair);
        },
        clear: () => shared.clear(),
      };
    };

    const outcomes = await Promise.all([
      createSessionRefresher({ store: tab(), callRefresh, locks })(),
      createSessionRefresher({ store: tab(), callRefresh, locks })(),
    ]);

    expect(outcomes).toEqual([true, true]);
    expect(callRefresh.mock.calls.map(([token]) => token)).toEqual(['r0', 'r1']);
  });

  it('signs neither tab out when two race without Web Locks', async () => {
    const callRefresh = rotatingServer();
    const shared = memoryStore('r0');

    const outcomes = await Promise.all([
      createSessionRefresher({ store: shared, callRefresh })(),
      createSessionRefresher({ store: shared, callRefresh })(),
    ]);

    // The second tab presented r0 after the first had replaced it, was refused, and then used
    // the token the first tab stored instead of clearing it.
    expect(outcomes).toEqual([true, true]);
    expect(callRefresh.mock.calls.map(([token]) => token)).toEqual(['r0', 'r0', 'r1']);
    expect(shared.getRefreshToken()).toBe('r2');
  });

  it('keeps the session when the server cannot be reached', async () => {
    const store = memoryStore('r0');
    const refresh = createSessionRefresher({
      store,
      callRefresh: () => Promise.reject(new TypeError('Failed to fetch')),
    });

    await expect(refresh()).rejects.toThrow('Failed to fetch');
    expect(store.getRefreshToken()).toBe('r0');
  });

  it('clears the session when the server refuses the token', async () => {
    const store = memoryStore('revoked');
    const refresh = createSessionRefresher({
      store,
      callRefresh: () => Promise.resolve(undefined),
    });

    expect(await refresh()).toBe(false);
    expect(store.getRefreshToken()).toBeUndefined();
  });

  it('does nothing without a stored refresh token', async () => {
    const callRefresh = vi.fn(() => Promise.resolve(undefined));
    expect(await createSessionRefresher({ store: memoryStore(), callRefresh })()).toBe(false);
    expect(callRefresh).not.toHaveBeenCalled();
  });
});
