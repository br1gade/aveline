import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createPublicApi, expectData } from './client';
import { deadlineOf } from './deadline';
import { createApiFetch } from './fetch';
import { problemFrom } from './problems';
import { refreshTokens } from './session/auth-calls';
import { createSessionRefresher } from './session/refresh';

const ORIGIN = 'http://api.test';

/** Rejects as `fetch` does once the request's signal aborts, whatever was awaited. */
function untilAborted(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    const fail = () => reject(signal.reason as Error);
    if (signal.aborted) fail();
    signal.addEventListener('abort', fail);
  });
}

/** What a page would say of a call: still waiting, answered, or the problem it was given. */
function watch(call: Promise<unknown>) {
  const seen = { outcome: 'waiting' };
  call.then(
    () => (seen.outcome = 'answered'),
    (error: unknown) => (seen.outcome = problemFrom(error).code),
  );
  return seen;
}

const request = (method: string, path: string, init: RequestInit = {}) =>
  new Request(`${ORIGIN}/api/v1${path}`, { method, ...init });

describe('how long a call may go unanswered', () => {
  it.each([
    ['a read', 'GET', '/events', 20_000],
    ['a write', 'POST', '/events', 60_000],
    ['a removal', 'DELETE', '/events/e1', 60_000],
    // It holds the lock every tab waits for, and a replaced token shown again after a minute ends
    // every session of the account (docs/ACCESS_CONTROL.md §5).
    ['the session’s refresh', 'POST', '/auth/refresh', 20_000],
    ['an erasure, which may take a minute', 'POST', '/privacy/requests/r1/fulfil', 300_000],
  ])('%s', (_what, method, path, expected) => {
    expect(deadlineOf(request(method, path))).toBe(expected);
  });

  interface Operation {
    requestBody?: { content?: Record<string, unknown> };
    responses?: Record<string, { content?: Record<string, unknown> }>;
  }
  const spec = JSON.parse(readFileSync(join(process.cwd(), '../backend/openapi.json'), 'utf8')) as {
    paths: Record<string, Record<string, Operation>>;
  };
  const operations = Object.entries(spec.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, operation]) => ({ path, method, operation })),
  );
  const files = operations.filter(({ path, operation }) => {
    const types = Object.keys(operation.responses?.['200']?.content ?? {});
    return types.some((type) => !type.includes('json')) && !path.endsWith('-webhook');
  });
  const uploads = operations.filter(
    ({ operation }) => operation.requestBody?.content?.['multipart/form-data'],
  );

  it('gives every file the spec serves five minutes, as a slow phone may need them', () => {
    expect(files.length).toBeGreaterThan(10);
    const short = files.filter(
      ({ path, method }) => deadlineOf(new Request(`${ORIGIN}${path}`, { method })) !== 300_000,
    );
    expect(short.map(({ path }) => path)).toEqual([]);
  });

  it('gives an upload five minutes, by its body', () => {
    expect(uploads.length).toBeGreaterThan(4);
    const body = new FormData();
    body.append('file', 'x');
    expect(deadlineOf(request('POST', '/events/e1/media', { body }))).toBe(300_000);
  });
});

describe('a call nobody answers', () => {
  const hung = vi.fn((sent: Request) => untilAborted(sent.signal));

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', hung);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    hung.mockClear();
  });

  const api = createPublicApi(ORIGIN);
  const read = (signal?: AbortSignal) =>
    expectData(api.GET('/api/v1/plans', signal ? { signal } : {}));
  const write = () =>
    expectData(api.POST('/api/v1/auth/login', { body: { email: 'a@b.am', password: 'secret' } }));

  it.each([
    ['a read, as not reached', () => read(), 20_000, 'unreachable'],
    ['a write, as one that may have worked', write, 60_000, 'unanswered'],
  ])('ends %s, and not before its time', async (_what, call, ms, problem) => {
    const seen = watch(call());
    await vi.advanceTimersByTimeAsync(ms - 1);
    expect(seen.outcome).toBe('waiting');
    await vi.advanceTimersByTimeAsync(1);
    expect(seen.outcome).toBe(problem);
  });

  it('ends an answer that stops halfway too', async () => {
    vi.stubGlobal('fetch', (sent: Request) => {
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('[{"key":'));
          sent.signal.addEventListener('abort', () => controller.error(sent.signal.reason));
        },
      });
      return Promise.resolve(new Response(body));
    });
    const seen = watch(read());
    await vi.advanceTimersByTimeAsync(20_000);
    expect(seen.outcome).toBe('unreachable');
  });

  it('still ends when its caller says so', async () => {
    const stop = new AbortController();
    const seen = watch(read(stop.signal));
    await vi.advanceTimersByTimeAsync(5);
    stop.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(seen.outcome).toBe('unreachable');
  });

  it('never starts once its caller has stopped', async () => {
    const seen = watch(read(AbortSignal.abort()));
    await vi.advanceTimersByTimeAsync(0);
    expect(seen.outcome).toBe('unreachable');
  });

  it('works where AbortSignal.any is missing, as on iPhones before iOS 17.4', async () => {
    const any = vi.spyOn(AbortSignal, 'any').mockImplementation(() => {
      throw new TypeError('AbortSignal.any is not a function');
    });
    const seen = watch(read());
    await vi.advanceTimersByTimeAsync(20_000);
    expect(seen.outcome).toBe('unreachable');
    expect(any).not.toHaveBeenCalled();
  });

  it('gives the retry after a refresh its own time', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', (sent: Request) => {
      calls += 1;
      return calls === 1
        ? new Promise((resolve) =>
            setTimeout(() => resolve(new Response(null, { status: 401 })), 15_000),
          )
        : untilAborted(sent.signal);
    });
    const send = createApiFetch({ refreshSession: () => Promise.resolve(true) });
    const seen = watch(send(request('GET', '/me')));
    await vi.advanceTimersByTimeAsync(34_999);
    expect(seen.outcome).toBe('waiting');
    await vi.advanceTimersByTimeAsync(1);
    expect(seen.outcome).not.toBe('waiting');
  });

  it('frees the other tabs from a refresh that hangs, and keeps the session', async () => {
    let queue: Promise<unknown> = Promise.resolve();
    const locks = {
      request: (_name: string, run: () => Promise<unknown>) => {
        const turn = queue.then(run);
        queue = turn.catch(() => undefined);
        return turn;
      },
    } as unknown as Pick<LockManager, 'request'>;
    const store = {
      getSessionId: () => 's1',
      getAccessToken: () => undefined,
      getRefreshToken: () => 'r0',
      start: vi.fn(),
      save: vi.fn(),
      clear: vi.fn(),
    };
    const tab = (callRefresh: () => ReturnType<typeof refreshTokens>) =>
      createSessionRefresher({ store, callRefresh, locks })();
    const first = watch(tab(() => refreshTokens(api, 'r0')));
    const second = watch(
      tab(() => Promise.resolve({ accessToken: 'a1', refreshToken: 'r1' } as never)),
    );
    await vi.advanceTimersByTimeAsync(19_999);
    expect(second.outcome).toBe('waiting');
    await vi.advanceTimersByTimeAsync(1);
    expect(first.outcome).toBe('unanswered');
    expect(second.outcome).toBe('answered');
    expect(store.clear).not.toHaveBeenCalled();
  });
});
