/**
 * How long a call may go unanswered. A connection can hang without failing: a phone between two
 * antennas, a stalled proxy. `fetch` has no limit of its own, so the page would wait for as long as
 * the browser does, minutes, and a hung session refresh would hold every tab with it.
 */
const READ_MS = 20_000;
/** The backend itself waits up to 15 seconds for a bank. */
const WRITE_MS = 60_000;
/** A file on a slow phone, a guest list's import, an erasure. */
const LONG_MS = 300_000;
/** A page the server renders: past this the visitor is told, and their request stops waiting. */
export const SERVER_READ_MS = 10_000;

const API = '/api/v1';
/**
 * The refresh runs under the lock every tab waits for. Well under a minute, too: a replaced token
 * shown again later than that ends every session of the account (docs/ACCESS_CONTROL.md §5).
 */
const REFRESH_PATH = `${API}/auth/refresh`;
const FILE_PATH = /\/(file|download)$/;
/** One transaction, which the backend gives a minute. */
const ERASURE_PATH = new RegExp(`^${API}/privacy/requests/[^/]+/fulfil$`);

function isUpload(request: Request): boolean {
  return request.headers.get('content-type')?.startsWith('multipart/form-data') ?? false;
}

export function deadlineOf(request: Request): number {
  const { pathname } = new URL(request.url);
  if (FILE_PATH.test(pathname) || ERASURE_PATH.test(pathname) || isUpload(request)) return LONG_MS;
  return request.method === 'GET' || pathname === REFRESH_PATH ? READ_MS : WRITE_MS;
}

/** A write that ran out of time: the server may have done it. */
export class UnansweredWrite extends Error {
  constructor() {
    super('No answer came in time');
    this.name = 'UnansweredWrite';
  }
}

/**
 * The request, ended once `ms` have passed or `parent` aborts, whichever is first; its own signal
 * still ends it. The time covers the whole answer, body included. `AbortSignal.any` would say this
 * in a line, but iPhones before iOS 17.4 don't have it.
 */
export function withDeadline(request: Request, ms: number, parent?: AbortSignal): Request {
  const stop = new AbortController();
  const timer = setTimeout(() => {
    stop.abort(
      request.method === 'GET'
        ? new DOMException('No answer came in time', 'TimeoutError')
        : new UnansweredWrite(),
    );
  }, ms);
  for (const signal of [request.signal, parent]) {
    if (!signal) continue;
    const end = () => {
      clearTimeout(timer);
      stop.abort(signal.reason);
    };
    if (signal.aborted) end();
    else signal.addEventListener('abort', end, { once: true });
  }
  return new Request(request, { signal: stop.signal });
}
