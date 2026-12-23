import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { createBrowserSession, type BrowserSessionDependencies } from './browser-session';
import type { SessionChannel } from './channel';
import { organizationChoice } from './organization';
import { createTokenStore, type TokenStore } from './token-store';

const ORIGIN = 'http://api.test';
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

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

/** A channel whose other tabs the test plays: `fromAnotherTab` delivers their logout. */
function testChannel() {
  let deliver: ((sessionId: string | undefined) => void) | undefined;
  const announced = vi.fn();
  const channel: SessionChannel = {
    announceLogout: announced,
    onLogout(listener) {
      deliver = listener;
      return () => undefined;
    },
  };
  return { channel, announced, fromAnotherTab: (sessionId = 'session-2') => deliver?.(sessionId) };
}

/** Records what the session scheduled, so a test can run it. */
function manualSchedule() {
  const scheduled: Array<{ callback: () => void; delayMs: number }> = [];
  return {
    scheduled,
    schedule: (callback: () => void, delayMs: number) => {
      scheduled.push({ callback, delayMs });
      return () => undefined;
    },
  };
}

const TOKENS = { accessToken: 'a1', refreshToken: 'r1', tokenType: 'Bearer', expiresIn: 900 };

function setUp(refreshToken?: string, options: Partial<BrowserSessionDependencies> = {}) {
  const store = memoryStore(refreshToken);
  const channel = testChannel();
  const timers = manualSchedule();
  const session = createBrowserSession({
    baseUrl: ORIGIN,
    store,
    channel: channel.channel,
    schedule: timers.schedule,
    ...options,
  });
  const signedOut = vi.fn();
  session.onSignedOut(signedOut);
  return { session, store, signedOut, ...channel, ...timers };
}

function refreshAnswers(response: () => Response | Promise<Response>) {
  const presented: unknown[] = [];
  server.use(
    http.post(`${ORIGIN}/api/v1/auth/refresh`, async ({ request }) => {
      presented.push(await request.json());
      return response();
    }),
  );
  return presented;
}

describe('createBrowserSession', () => {
  it.each([200, 401])(
    'preserves a replacement login after a delayed refresh returns %s',
    async (status) => {
      let answer: (response: Response) => void = () => undefined;
      let entered: () => void = () => undefined;
      const started = new Promise<void>((resolve) => {
        entered = resolve;
      });
      refreshAnswers(() => {
        entered();
        return new Promise((resolve) => {
          answer = resolve;
        });
      });
      const { session, store, signedOut, announced } = setUp('r1');
      const pending = session.ensureSignedIn();
      await started;
      session.start({ ...TOKENS, accessToken: 'new-account', refreshToken: 'new-refresh' });
      answer(
        HttpResponse.json(
          status === 200
            ? { ...TOKENS, accessToken: 'stale', refreshToken: 'stale-refresh' }
            : { message: 'revoked' },
          { status },
        ),
      );
      await pending;
      expect(store.getAccessToken()).toBe('new-account');
      expect(store.getRefreshToken()).toBe('new-refresh');
      expect(signedOut).not.toHaveBeenCalled();
      expect(announced).not.toHaveBeenCalled();
    },
  );

  it('keeps a login and refreshes a minute before the access token expires', () => {
    const { session, store, scheduled } = setUp();

    session.start(TOKENS);

    expect(store.getAccessToken()).toBe('a1');
    expect(scheduled.map((entry) => entry.delayMs)).toEqual([840_000]);
  });

  it('refreshes on a reload, when only the refresh token survived', async () => {
    const presented = refreshAnswers(() =>
      HttpResponse.json({ ...TOKENS, accessToken: 'a2', refreshToken: 'r2' }),
    );
    const { session, store } = setUp('r1');

    expect(await session.ensureSignedIn()).toBe(true);
    expect(presented).toEqual([{ refreshToken: 'r1' }]);
    expect(store.getAccessToken()).toBe('a2');
  });

  it('is not signed in with nothing stored, and asks nobody', async () => {
    const { session } = setUp();
    expect(await session.ensureSignedIn()).toBe(false);
  });

  it('ends the session in every tab when the server refuses the token', async () => {
    refreshAnswers(() => HttpResponse.json({ statusCode: 401, message: 'no' }, { status: 401 }));
    const { session, store, signedOut, announced } = setUp('revoked');

    expect(await session.ensureSignedIn()).toBe(false);
    expect(store.getRefreshToken()).toBeUndefined();
    expect(signedOut).toHaveBeenCalledOnce();
    expect(announced).toHaveBeenCalledOnce();
  });

  it('keeps the session when the server cannot answer', async () => {
    refreshAnswers(() => HttpResponse.json({ statusCode: 503, message: 'down' }, { status: 503 }));
    const { session, store, signedOut } = setUp('r1');

    await expect(session.ensureSignedIn()).rejects.toMatchObject({ status: 503 });
    expect(store.getRefreshToken()).toBe('r1');
    expect(signedOut).not.toHaveBeenCalled();
  });

  it('signs out here and tells the other tabs, even if the server did not hear', async () => {
    server.use(http.post(`${ORIGIN}/api/v1/auth/logout`, () => HttpResponse.error()));
    const { session, store, signedOut, announced } = setUp();
    session.start(TOKENS);

    await session.signOut();

    expect(store.getRefreshToken()).toBeUndefined();
    expect(announced).toHaveBeenCalledOnce();
    expect(signedOut).toHaveBeenCalledOnce();
  });

  it('follows a sign-out in another tab', () => {
    const { session, store, signedOut, fromAnotherTab } = setUp();
    session.start(TOKENS);

    fromAnotherTab();

    expect(store.getAccessToken()).toBeUndefined();
    expect(signedOut).toHaveBeenCalledOnce();
  });

  it('keeps the session when signing out everywhere fails', async () => {
    server.use(
      http.post(`${ORIGIN}/api/v1/auth/logout-everywhere`, () =>
        HttpResponse.json({ statusCode: 500, message: 'no' }, { status: 500 }),
      ),
    );
    const { session, store, signedOut } = setUp();
    session.start(TOKENS);

    await expect(session.signOutEverywhere()).rejects.toMatchObject({ status: 500 });
    expect(store.getAccessToken()).toBe('a1');
    expect(signedOut).not.toHaveBeenCalled();
  });

  it('signs out everywhere with the bearer token', async () => {
    let authorization: string | null = null;
    server.use(
      http.post(`${ORIGIN}/api/v1/auth/logout-everywhere`, ({ request }) => {
        authorization = request.headers.get('authorization');
        return HttpResponse.json({ revoked: 2 });
      }),
    );
    const { session, signedOut } = setUp();
    session.start(TOKENS);

    await session.signOutEverywhere();

    expect(authorization).toBe('Bearer a1');
    expect(signedOut).toHaveBeenCalledOnce();
  });

  describe('the organization this tab chose', () => {
    afterEach(() => organizationChoice.clear());

    function chosen() {
      const { channel, fromAnotherTab } = testChannel();
      const session = createBrowserSession({
        baseUrl: ORIGIN,
        store: memoryStore(),
        channel,
        schedule: () => () => undefined,
      });
      organizationChoice.choose('o2');
      return { session, fromAnotherTab };
    }

    it('is forgotten on signing out, so the next account in this tab starts clear', async () => {
      const { session } = chosen();
      await session.signOut();
      expect(organizationChoice.read()).toBeUndefined();
    });

    it('is forgotten when another tab signs out', () => {
      const { fromAnotherTab } = chosen();
      fromAnotherTab('session-1');
      expect(organizationChoice.read()).toBeUndefined();
    });

    it('goes with a call that takes one, and not with one that doesn’t', async () => {
      const { session } = chosen();
      const seen: Record<string, string | null> = {};
      server.use(
        http.get(`${ORIGIN}/api/v1/promo-codes`, ({ request }) => {
          seen.scoped = request.headers.get('x-aveline-organization-id');
          return HttpResponse.json([]);
        }),
        http.get(`${ORIGIN}/api/v1/events/e1`, ({ request }) => {
          seen.event = request.headers.get('x-aveline-organization-id');
          return HttpResponse.json({});
        }),
      );
      await session.api.GET('/api/v1/promo-codes');
      await session.api.GET('/api/v1/events/{id}', { params: { path: { id: 'e1' } } });
      expect(seen).toEqual({ scoped: 'o2', event: null });
    });
  });
});

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function serialLocks(): Pick<LockManager, 'request'> {
  let queue: Promise<unknown> = Promise.resolve();
  return {
    request: (_name: string, callback: () => Promise<unknown>) => {
      const pending = queue.then(callback);
      queue = pending.catch(() => undefined);
      return pending;
    },
  } as unknown as Pick<LockManager, 'request'>;
}
describe('session changes while requests are pending', () => {
  it('waits for a rotating refresh and revokes its successor under the shared lock', async () => {
    const entered = deferred<void>();
    const answer = deferred<Response>();
    refreshAnswers(() => {
      entered.resolve();
      return answer.promise;
    });
    const revoked: unknown[] = [];
    server.use(
      http.post(`${ORIGIN}/api/v1/auth/logout`, async ({ request }) => {
        revoked.push(await request.json());
        return HttpResponse.json({});
      }),
    );
    const { session, store } = setUp('r1', { locks: serialLocks() });
    const refresh = session.ensureSignedIn();
    await entered.promise;
    const logout = session.signOut();
    answer.resolve(HttpResponse.json({ ...TOKENS, refreshToken: 'r2' }));
    await Promise.all([refresh, logout]);
    expect(revoked).toEqual([{ refreshToken: 'r2' }]);
    expect(store.getRefreshToken()).toBeUndefined();
  });
  it('preserves a replacement login while the old logout waits for its response', async () => {
    const entered = deferred<void>();
    const answer = deferred<Response>();
    server.use(
      http.post(`${ORIGIN}/api/v1/auth/logout`, () => {
        entered.resolve();
        return answer.promise;
      }),
    );
    const { session, store } = setUp('r1');
    const logout = session.signOut();
    await entered.promise;
    session.start({ ...TOKENS, accessToken: 'new-account', refreshToken: 'new-refresh' });
    answer.resolve(HttpResponse.json({}));
    await logout;
    expect(store.getAccessToken()).toBe('new-account');
  });
  it('ignores a delayed sign-out announcement for an older login', () => {
    const { session, store, fromAnotherTab } = setUp('r1');
    session.start(TOKENS);
    fromAnotherTab('session-1');
    expect(store.getRefreshToken()).toBe('r1');
    expect(store.getAccessToken()).toBe('a1');
  });
  it.each(['local', 'remote'] as const)(
    'discards and revokes a late successor after %s logout without locks',
    async (source) => {
      const entered = deferred<void>();
      const answer = deferred<Response>();
      refreshAnswers(() => {
        entered.resolve();
        return answer.promise;
      });
      const revoked: unknown[] = [];
      server.use(
        http.post(`${ORIGIN}/api/v1/auth/logout`, async ({ request }) => {
          revoked.push(await request.json());
          return HttpResponse.json({});
        }),
      );
      const { session, store, fromAnotherTab } = setUp('r1');
      const refresh = session.ensureSignedIn();
      await entered.promise;
      if (source === 'local') await session.signOut();
      else fromAnotherTab('session-1');
      answer.resolve(HttpResponse.json({ ...TOKENS, refreshToken: 'r2' }));
      expect(await refresh).toBe(false);
      expect(store.getRefreshToken()).toBeUndefined();
      expect(revoked).toContainEqual({ refreshToken: 'r2' });
    },
  );
});

it('notifies a real second tab after logout has removed the shared storage identity', async () => {
  localStorage.clear();
  server.use(http.post(`${ORIGIN}/api/v1/auth/logout`, () => HttpResponse.json({})));
  const first = createTokenStore();
  first.start(TOKENS);
  const oldSessionId = first.getSessionId();
  const second = createTokenStore();
  second.save(TOKENS);
  const { session: source } = setUp(undefined, { store: first });
  const remote = setUp(undefined, { store: second });
  await source.signOut();
  remote.fromAnotherTab(oldSessionId);
  expect(remote.signedOut).toHaveBeenCalledOnce();
  expect(second.getAccessToken()).toBeUndefined();
  localStorage.clear();
});

it('never replays an old account mutation using a replacement login', async () => {
  const entered = deferred<void>();
  const answer = deferred<Response>();
  refreshAnswers(() => {
    entered.resolve();
    return answer.promise;
  });
  const attempts: (string | null)[] = [];
  server.use(
    http.delete(`${ORIGIN}/api/v1/events/old-event`, ({ request }) => {
      attempts.push(request.headers.get('authorization'));
      return attempts.length === 1
        ? HttpResponse.json({ message: 'expired' }, { status: 401 })
        : new HttpResponse(null, { status: 204 });
    }),
    http.post(`${ORIGIN}/api/v1/auth/logout`, () => HttpResponse.json({})),
  );
  const { session } = setUp();
  session.start(TOKENS);
  const pending = session.api.DELETE('/api/v1/events/{id}', {
    params: { path: { id: 'old-event' } },
  });
  await entered.promise;
  session.start({ ...TOKENS, accessToken: 'other-account', refreshToken: 'other-refresh' });
  answer.resolve(
    HttpResponse.json({
      ...TOKENS,
      accessToken: 'old-successor',
      refreshToken: 'old-successor-refresh',
    }),
  );
  const result = await pending;
  expect(attempts).toEqual(['Bearer a1']);
  expect(result.response.status).toBe(401);
});

describe('a tab whose login is no longer the stored one', () => {
  afterEach(() => localStorage.clear());

  /** Two tabs of one browser, the first signed in; every call without a token is a 401. */
  function twoTabs() {
    localStorage.clear();
    const store = createTokenStore();
    const first = { ...setUp(undefined, { store }), store };
    first.session.start(TOKENS);
    const calls: (string | null)[] = [];
    server.use(
      http.delete(`${ORIGIN}/api/v1/events/e1`, ({ request }) => {
        const authorization = request.headers.get('authorization');
        calls.push(authorization);
        return authorization
          ? new HttpResponse(null, { status: 204 })
          : HttpResponse.json({ statusCode: 401, message: 'no' }, { status: 401 });
      }),
    );
    const change = () =>
      first.session.api.DELETE('/api/v1/events/{id}', { params: { path: { id: 'e1' } } });
    return { first, calls, change };
  }

  // A password-reset link signs its account in without signing the last one out (FR-160).
  it('never changes anything as another account signed in from another tab', async () => {
    const { first, calls, change } = twoTabs();
    const presented = refreshAnswers(() => HttpResponse.json({ ...TOKENS, accessToken: 'other' }));
    const second = createTokenStore();
    second.start({ accessToken: 'other', refreshToken: 'other-refresh' });
    organizationChoice.choose('o1');

    expect((await change()).response.status).toBe(401);

    expect(calls).toEqual([null]);
    expect(presented).toEqual([]);
    expect(first.signedOut).toHaveBeenCalledOnce();
    expect(organizationChoice.read()).toBeUndefined();
    // The other account stays signed in, in its own tab and for a page opened afresh.
    expect(second.getAccessToken()).toBe('other');
    expect(second.getRefreshToken()).toBe('other-refresh');
  });

  it('is sent to sign in on its next page, and only then works as the other account', async () => {
    const { first } = twoTabs();
    refreshAnswers(() => HttpResponse.json({ ...TOKENS, accessToken: 'other' }));
    createTokenStore().start({ accessToken: 'other', refreshToken: 'other-refresh' });

    expect(await first.session.ensureSignedIn()).toBe(false);
    expect(first.signedOut).toHaveBeenCalledOnce();
    expect(await first.session.ensureSignedIn()).toBe(true);
    expect(first.store.getAccessToken()).toBe('other');
  });

  it('learns of a sign-out it never heard about at its next call', async () => {
    const { first, change } = twoTabs();
    createTokenStore().clear();

    expect((await change()).response.status).toBe(401);
    expect(first.signedOut).toHaveBeenCalledOnce();
  });
});
