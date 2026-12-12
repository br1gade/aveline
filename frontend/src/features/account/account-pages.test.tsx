import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { StrictMode, type ComponentType } from 'react';
import { I18nextProvider } from 'react-i18next';
import { createRoutesStub, useLocation } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createBrowserSession, type BrowserSession, type TokenStore } from '@/api/session';
import { createI18n } from '@/lib/i18n';
import { LeaveGuard } from '@/ui/app-form';

import { isUnloadAsked } from '../../../test/unload';

import { AcceptInvite } from './components/accept-invite';
import { CreateOrganization } from './components/create-organization';
import { Register } from './components/register';
import { ResetPassword } from './components/reset-password';
import { SignIn } from './components/sign-in';
import { VerifyEmail } from './components/verify-email';

// Each test gets its own session, against the mock server below.
const current = vi.hoisted(() => ({ session: undefined as BrowserSession | undefined }));
vi.mock('@/api/session', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  browserSession: () => {
    if (!current.session) throw new Error('No session in this test');
    return current.session;
  },
}));

const ORIGIN = 'http://api.test';
const API = `${ORIGIN}/api/v1`;
const TOKEN = 'SAMPLE-LINK-TOKEN';
const TOKENS = { accessToken: 'a1', refreshToken: 'r1', tokenType: 'Bearer', expiresIn: 900 };

const server = setupServer();
let store: TokenStore;

function memoryStore(): TokenStore {
  let access: string | undefined;
  let generation = 1;
  let sessionId: string | undefined = 'session-1';
  let refresh: string | undefined;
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

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  store = memoryStore();
  current.session = createBrowserSession({
    baseUrl: ORIGIN,
    store,
    channel: { announceLogout: () => undefined, onLogout: () => () => undefined },
    schedule: () => () => undefined,
  });
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** Shows where the page sent the person, and what the address bar still holds. */
function Landed({ name }: { name: string }) {
  const location = useLocation();
  return <p>{`${name} ${location.search}`}</p>;
}

function WithAddress({ Page }: { Page: ComponentType }) {
  const location = useLocation();
  return (
    <>
      <Page />
      <output data-testid="address">{location.search}</output>
    </>
  );
}

function renderAt(path: string, Page: ComponentType, { isStrict = false } = {}) {
  const pathname = path.split('?')[0] ?? path;
  const Stub = createRoutesStub([
    { path: pathname, Component: () => <WithAddress Page={Page} /> },
    { path: '/app', Component: () => <Landed name="App home" /> },
    { path: '/app/welcome', Component: () => <Landed name="Welcome page" /> },
    { path: '/sign-in', Component: () => <Landed name="Sign-in page" /> },
  ]);
  const tree = (
    <I18nextProvider i18n={createI18n('en')}>
      <Stub initialEntries={[path]} />
    </I18nextProvider>
  );
  render(isStrict ? <StrictMode>{tree}</StrictMode> : tree);
  return userEvent.setup();
}

function answer(method: 'post' | 'get', path: string, response: () => Response) {
  const received: unknown[] = [];
  server.use(
    http[method](`${API}${path}`, async ({ request }) => {
      received.push(method === 'post' ? await request.json() : null);
      return response();
    }),
  );
  return received;
}

/** A confirmed reset signs the owner in: the same pair as a sign-in (docs/API.md §2). */
const RESET_TOKENS = { accessToken: 'a2', refreshToken: 'r2', tokenType: 'Bearer', expiresIn: 900 };
const resetConfirmed = () =>
  HttpResponse.json({ ok: true, sessionsRevoked: true, ...RESET_TOKENS });

const refusal = (status: number) => () =>
  HttpResponse.json({ statusCode: status, message: 'refused' }, { status });

const addressRefused = () =>
  HttpResponse.json({ statusCode: 400, message: 'email must be an email' }, { status: 400 });

/** The backend has the last word on an address, and what it says goes on the field. */
async function expectOnTheField() {
  expect(await screen.findByText('Enter an email address, like name@example.com.')).toBeVisible();
  expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
}

describe('SignIn', () => {
  it('puts the backend’s refusal of an address on its field', async () => {
    answer('post', '/auth/login', addressRefused);
    const user = renderAt('/sign-in', SignIn);
    await user.type(screen.getByLabelText('Email'), 'a..b@example.am');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await expectOnTheField();
  });

  it('leads to asking about one’s data, for someone with no account (PD-157)', () => {
    renderAt('/sign-in', SignIn);
    expect(screen.getByRole('link', { name: 'Ask about your data' })).toHaveAttribute(
      'href',
      '/privacy-request',
    );
  });

  it('checks the fields before sending anything', async () => {
    const user = renderAt('/sign-in', SignIn);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findAllByText('Fill this in.')).toHaveLength(2);
  });

  it('says the email and password do not match, never which one', async () => {
    answer('post', '/auth/login', refusal(401));
    const user = renderAt('/sign-in', SignIn);
    await user.type(screen.getByLabelText('Email'), 'ani@example.am');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('That email and password don’t match an account.');
    expect(alert).toHaveFocus();
  });

  it('keeps the session and goes where the person was heading', async () => {
    const sent = answer('post', '/auth/login', () => HttpResponse.json(TOKENS));
    const user = renderAt('/sign-in?next=%2Fapp%2Fwelcome', SignIn);
    await user.type(screen.getByLabelText('Email'), 'ani@example.am');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/Welcome page/)).toBeInTheDocument();
    expect(sent).toEqual([{ email: 'ani@example.am', password: 'correct horse' }]);
    expect(store.getAccessToken()).toBe('a1');
  });

  it('never follows ?next= out of the app', async () => {
    answer('post', '/auth/login', () => HttpResponse.json(TOKENS));
    const user = renderAt('/sign-in?next=%2F%2Fevil.example', SignIn);
    await user.type(screen.getByLabelText('Email'), 'ani@example.am');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/App home/)).toBeInTheDocument();
  });

  it('asks the person to wait when rate-limited', async () => {
    answer('post', '/auth/login', refusal(429));
    const user = renderAt('/sign-in', SignIn);
    await user.type(screen.getByLabelText('Email'), 'ani@example.am');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Wait a minute');
  });

  it('says an account that failed too often must wait, and offers a reset beside it', async () => {
    answer('post', '/auth/login', () =>
      HttpResponse.json(
        { statusCode: 429, code: 'LOGIN_TOO_MANY_ATTEMPTS', message: 'email: too many' },
        { status: 429 },
      ),
    );
    const user = renderAt('/sign-in', SignIn);
    await user.type(screen.getByLabelText('Email'), 'ani@example.am');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Too many failed sign-ins');
    expect(alert).toHaveFocus();
    expect(within(alert).getByRole('link', { name: 'Reset your password' })).toHaveAttribute(
      'href',
      '/reset-password',
    );
  });

  it('reads the backend’s own code for the account’s wait', () => {
    const codes = readFileSync(
      join(import.meta.dirname, '../../../../backend/src/common/domain-http.exception.ts'),
      'utf8',
    );
    expect(codes).toContain('LOGIN_TOO_MANY_ATTEMPTS: {');
  });

  it('offers no French in the language menu (C-58)', () => {
    renderAt('/sign-in', SignIn);
    expect(screen.queryByRole('link', { name: 'Français', hidden: true })).toBeNull();
    expect(screen.getByRole('link', { name: 'Русский', hidden: true })).toBeInTheDocument();
  });
});

describe('Register', () => {
  async function fillIn(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('Your name'), 'Ani Grigoryan');
    await user.type(screen.getByLabelText('Email'), 'ani@example.am');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Create an account' }));
  }

  it('signs a new account in and sends it to set up its organization', async () => {
    answer('post', '/auth/register', () => HttpResponse.json({ accepted: true }, { status: 202 }));
    answer('post', '/auth/login', () => HttpResponse.json(TOKENS));
    const user = renderAt('/register', Register);
    await fillIn(user);
    expect(await screen.findByText(/Welcome page/)).toBeInTheDocument();
  });

  it('puts the backend’s refusal of an address on its field', async () => {
    answer('post', '/auth/register', addressRefused);
    const user = renderAt('/register', Register);
    await fillIn(user);
    await expectOnTheField();
  });

  it('keeps a refusal of something else off the address', async () => {
    answer('post', '/auth/register', () =>
      HttpResponse.json({ statusCode: 400, message: 'password must be longer' }, { status: 400 }),
    );
    const user = renderAt('/register', Register);
    await fillIn(user);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid');
  });

  it('says "check your email" for an address that already had an account', async () => {
    answer('post', '/auth/register', () => HttpResponse.json({ accepted: true }, { status: 202 }));
    answer('post', '/auth/login', refusal(401));
    const user = renderAt('/register', Register);
    await fillIn(user);
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
  });
});

describe('ResetPassword', () => {
  it('puts the backend’s refusal of an address on its field', async () => {
    answer('post', '/auth/password-reset', addressRefused);
    const user = renderAt('/reset-password', ResetPassword);
    await user.type(screen.getByLabelText('Email'), 'a..b@example.am');
    await user.click(screen.getByRole('button', { name: 'Send the link' }));
    await expectOnTheField();
  });

  it('answers the same for any address', async () => {
    const sent = answer('post', '/auth/password-reset', () => HttpResponse.json({ sent: true }));
    const user = renderAt('/reset-password', ResetPassword);
    await user.type(screen.getByLabelText('Email'), 'nobody@example.am');
    await user.click(screen.getByRole('button', { name: 'Send the link' }));
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(sent).toEqual([{ email: 'nobody@example.am' }]);
  });

  it('takes the token out of the address bar, and keeps it for the request', async () => {
    const sent = answer('post', '/auth/password-reset/confirm', resetConfirmed);
    const user = renderAt(`/reset-password?lang=hy&token=${TOKEN}`, ResetPassword);
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('?lang=hy'));
    expect(screen.getByTestId('address')).not.toHaveTextContent(TOKEN);

    await user.type(screen.getByLabelText('New password'), 'a new long password');
    await user.click(screen.getByRole('button', { name: 'Save the new password' }));
    expect(await screen.findByText('App home')).toBeInTheDocument();
    expect(sent).toEqual([{ token: TOKEN, password: 'a new long password' }]);
  });

  it('never puts the token in a link, and keeps it across a language switch', async () => {
    const sent = answer('post', '/auth/password-reset/confirm', resetConfirmed);
    const user = renderAt(`/reset-password?token=${TOKEN}`, ResetPassword);
    for (const link of document.querySelectorAll('a')) {
      expect(link.getAttribute('href')).not.toContain(TOKEN);
    }

    await user.click(screen.getByText('Русский'));
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('?lang=ru'));
    await user.type(screen.getByLabelText('New password'), 'a new long password');
    await user.click(screen.getByRole('button', { name: 'Save the new password' }));
    await screen.findByText('App home');
    expect(sent).toEqual([{ token: TOKEN, password: 'a new long password' }]);
  });

  it('signs the owner in with the pair the reset answers, in place of the session it ended', async () => {
    answer('post', '/auth/password-reset/confirm', resetConfirmed);
    const loggedOut = answer('post', '/auth/logout', () => HttpResponse.json({ ok: true }));
    current.session?.start(TOKENS);
    const user = renderAt(`/reset-password?token=${TOKEN}`, ResetPassword);
    await user.type(screen.getByLabelText('New password'), 'a new long password');
    await user.click(screen.getByRole('button', { name: 'Save the new password' }));
    await screen.findByText('App home');
    expect(store.getRefreshToken()).toBe(RESET_TOKENS.refreshToken);
    expect(store.getAccessToken()).toBe(RESET_TOKENS.accessToken);
    // Signing out would tell the other tabs to drop the stored token, the new one included.
    expect(loggedOut).toEqual([]);
  });

  it('says plainly when the link is old', async () => {
    answer('post', '/auth/password-reset/confirm', refusal(400));
    const user = renderAt(`/reset-password?token=${TOKEN}`, ResetPassword);
    await user.type(screen.getByLabelText('New password'), 'a new long password');
    await user.click(screen.getByRole('button', { name: 'Save the new password' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('a newer one was sent');
    expect(screen.getByRole('link', { name: 'Ask for a new link' })).toHaveAttribute(
      'href',
      '/reset-password',
    );
  });
});

describe('VerifyEmail', () => {
  it('confirms once, even when React runs effects twice', async () => {
    const sent = answer('post', '/auth/verify-email/confirm', () =>
      HttpResponse.json({ ok: true }),
    );
    renderAt(`/verify-email?token=${TOKEN}`, VerifyEmail, { isStrict: true });
    expect(await screen.findByText('Your email address is confirmed.')).toBeInTheDocument();
    expect(sent).toEqual([{ token: TOKEN }]);
  });

  it('says when the link was used or expired', async () => {
    answer('post', '/auth/verify-email/confirm', refusal(400));
    renderAt(`/verify-email?token=${TOKEN}`, VerifyEmail);
    expect(await screen.findByRole('alert')).toHaveTextContent('expired or was already used');
  });

  it('says when the link has no token', () => {
    renderAt('/verify-email', VerifyEmail);
    expect(screen.getByText(/This link is incomplete/)).toBeInTheDocument();
  });
});

describe('AcceptInvite', () => {
  async function accept(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('Your name'), 'Narek Hakobyan');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Accept the invitation' }));
  }

  it('accepts a team invitation for one event, and sends the person to sign in', async () => {
    const sent = answer('post', '/event-invites/accept', () =>
      HttpResponse.json({ ok: true, eventId: 'e1', role: 'COORDINATOR', accountCreated: true }),
    );
    const user = renderAt(`/accept-event-invite?token=${TOKEN}`, () => (
      <AcceptInvite kind="event" />
    ));
    await accept(user);
    expect(await screen.findByText(/Your account is ready/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in');
    expect(sent).toEqual([{ token: TOKEN, name: 'Narek Hakobyan', password: 'correct horse' }]);
  });

  it('explains a 409: the address has an account with another password', async () => {
    answer('post', '/invites/accept', refusal(409));
    const user = renderAt(`/accept-invite?token=${TOKEN}`, () => (
      <AcceptInvite kind="organization" />
    ));
    await accept(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('already has an account');
  });

  it('says when the invitation is no longer valid', async () => {
    answer('post', '/invites/accept', refusal(400));
    const user = renderAt(`/accept-invite?token=${TOKEN}`, () => (
      <AcceptInvite kind="organization" />
    ));
    await accept(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer valid');
  });
});

describe('CreateOrganization', () => {
  it('asks before a name typed is lost (PD-146)', async () => {
    const Stub = createRoutesStub([
      {
        path: '/app/welcome-form',
        Component: () => (
          <LeaveGuard>
            <CreateOrganization />
          </LeaveGuard>
        ),
      },
    ]);
    render(
      <I18nextProvider i18n={createI18n('en')}>
        <Stub initialEntries={['/app/welcome-form']} />
      </I18nextProvider>,
    );
    const user = userEvent.setup();
    expect(isUnloadAsked()).toBe(false);
    await user.type(await screen.findByLabelText('Name'), 'Petrosyan');
    expect(isUnloadAsked()).toBe(true);
  });

  async function create(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('Name'), 'Petrosyan Wedding');
    await user.click(screen.getByLabelText('A planner or an agency'));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
  }

  it('creates the organization, then opens the app', async () => {
    current.session?.start(TOKENS);
    const sent = answer('post', '/organizations', () =>
      HttpResponse.json({
        id: 'o1',
        name: 'Petrosyan Wedding',
        kind: 'PLANNER',
        events: 0,
        members: 1,
      }),
    );
    const user = renderAt('/app/welcome-form', CreateOrganization);
    await create(user);
    expect(await screen.findByText(/App home/)).toBeInTheDocument();
    expect(sent).toEqual([{ name: 'Petrosyan Wedding', kind: 'PLANNER' }]);
  });

  it('sends one key per attempt: the same after a server failure, a new one once the form changes', async () => {
    current.session?.start(TOKENS);
    const keys: Array<string | undefined> = [];
    server.use(
      http.post(`${API}/organizations`, ({ request }) => {
        // The mock repeats a header each time the client's fetch rebuilds its Request; a socket does not.
        keys.push(request.headers.get('idempotency-key')?.split(', ')[0]);
        return keys.length < 3
          ? HttpResponse.json({ statusCode: 500, message: 'failed' }, { status: 500 })
          : HttpResponse.json({ id: 'o1', name: 'Petrosyan Wedding', kind: 'PLANNER' });
      }),
    );
    const user = renderAt('/app/welcome-form', CreateOrganization);
    await create(user);
    await waitFor(() => expect(keys).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(keys).toHaveLength(2));
    await user.click(screen.getByLabelText('A couple or a family'));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/App home/)).toBeInTheDocument();
    expect(keys[0]).toMatch(/^[A-Za-z0-9_-]{1,120}$/);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it('opens the app when the account already has one', async () => {
    current.session?.start(TOKENS);
    answer('post', '/organizations', refusal(409));
    const user = renderAt('/app/welcome-form', CreateOrganization);
    await create(user);
    expect(await screen.findByText(/App home/)).toBeInTheDocument();
  });
});
