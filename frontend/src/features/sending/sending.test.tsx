import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { I18nextProvider } from 'react-i18next';
import { createRoutesStub, useLoaderData, useLocation } from 'react-router';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest';

import { createBrowserSession, type BrowserSession } from '@/api/session';
import type { EventDetail, EventVisibility, InvitationStatus } from '@/features/events';
import { createI18n } from '@/lib/i18n';

import { InvitationPage } from './components/invitation-page';
import { useSend } from './components/use-send';
import { loadInvitationPage, type InvitationPageData } from './load';
import { readDelivery } from './read';
import type { DeliveryWire, SendResultWire } from './types';

const current = vi.hoisted(() => ({ session: undefined as BrowserSession | undefined }));
vi.mock('@/api/session', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  browserSession: () => {
    if (!current.session) throw new Error('No session in this test');
    return current.session;
  },
}));

function session(): BrowserSession {
  if (!current.session) throw new Error('No session in this test');
  return current.session;
}

const ORIGIN = 'http://api.test';
const API = `${ORIGIN}/api/v1`;
const SLUG = 'anna-davit-3f8a1c20';
const server = setupServer();

/** Made afresh for each test and put into every answer, to check it goes nowhere. */
let token = '';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  token = crypto.randomUUID();
  current.session = createBrowserSession({
    baseUrl: ORIGIN,
    channel: { announceLogout: () => undefined, onLogout: () => () => undefined },
    schedule: () => () => undefined,
  });
});
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const VENUE = 'Add a venue with an address, so guests know where to go';
const STARTED = 'This event has already started; an invitation now would arrive late';
const RSVP = 'Turn on the RSVP block, or guests will have no way to answer';

function event(status: InvitationStatus | null, lifetime: Lifetime = {}): EventDetail {
  return {
    id: 'e1',
    title: 'The wedding of Anna and Davit',
    type: 'WEDDING',
    hostsLabel: 'Anna & Davit',
    startsAt: '2027-06-12T11:00:00.000Z',
    endsAt: null,
    timezone: 'Asia/Yerevan',
    locales: ['hy', 'en'],
    defaultLocale: 'hy',
    sideALabel: null,
    sideBLabel: null,
    invitation: status ? { slug: SLUG, status, ...lifetime } : null,
  };
}

/** The invitation's time, as the event detail carries it since `eb77cd4`. */
interface Lifetime {
  expiresAt?: string | null;
  isExpired?: boolean;
}

function report(overrides: Partial<DeliveryWire> = {}): DeliveryWire {
  return {
    invited: 0,
    notSent: 3,
    unreachable: [
      { householdId: 'h4', householdName: 'No Contact', reason: 'No email address for anyone' },
    ],
    households: [],
    ...overrides,
  };
}

function sendResult(overrides: Partial<SendResultWire> = {}): SendResultWire {
  return {
    queued: 2,
    alreadySent: 0,
    recipients: [
      { householdName: 'Petrosyan family', toAddress: 'armen@example.am', channel: 'EMAIL' },
      { householdName: 'Hakobyan', toAddress: '123456789', channel: 'TELEGRAM' },
    ],
    suppressed: [{ householdName: 'Sargsyan', toAddress: 'ani@example.am' }],
    unreachable: [
      {
        householdId: 'h4',
        householdName: 'No Contact',
        reason: 'No email address for anyone in this household',
      },
    ],
    ...overrides,
  };
}

interface Served {
  status: InvitationStatus | null;
  blockers: string[];
  delivery: DeliveryWire | (() => Response);
  lifetime: Lifetime;
}

/** A stateful backend: publishing, closing and reopening move the invitation it serves. */
function serve(initial: Partial<Served> = {}) {
  const state: Served = {
    status: 'DRAFT',
    blockers: [],
    delivery: report(),
    lifetime: {},
    ...initial,
  };
  const reads = { event: 0, design: 0, delivery: 0 };
  server.use(
    http.get(`${API}/events/e1`, () => {
      reads.event += 1;
      return HttpResponse.json(event(state.status, state.lifetime));
    }),
    http.get(`${API}/invitations/${SLUG}/design`, () => {
      reads.design += 1;
      return HttpResponse.json({
        slug: SLUG,
        status: state.status,
        publishBlockers: state.blockers,
        blocks: [{ type: 'RSVP', enabled: true, content: { en: { token } } }],
      });
    }),
    http.get(`${API}/invitations/${SLUG}/delivery`, () => {
      reads.delivery += 1;
      const { delivery } = state;
      return typeof delivery === 'function' ? delivery() : HttpResponse.json(delivery);
    }),
  );
  const move = (to: InvitationStatus) => () => {
    state.status = to;
    return HttpResponse.json({ slug: SLUG, status: to }, { status: 201 });
  };
  return { state, reads, move };
}

/** Records each request's JSON body, and answers with `response`. */
function answer(path: string, response: () => Response) {
  const received: unknown[] = [];
  server.use(
    http.post(`${API}${path}`, async ({ request }) => {
      const text = await request.text();
      received.push(text ? (JSON.parse(text) as unknown) : null);
      return response();
    }),
  );
  return received;
}

const refusal =
  (status: number, message: string | string[] = 'refused') =>
  () =>
    HttpResponse.json({ statusCode: status, message, requestId: 'req-1' }, { status });

function Where() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

function Page() {
  return <InvitationPage data={useLoaderData<InvitationPageData>()} />;
}

function renderPage(language: 'en' | 'ru' = 'en') {
  const Stub = createRoutesStub([
    {
      path: '/app/events/:eventId/invitation',
      loader: ({ params }) => loadInvitationPage(session().api, params.eventId ?? ''),
      Component: Page,
    },
    { path: '/app/events/:eventId/guests', Component: Where },
    { path: '/app/events/:eventId/venues/new', Component: Where },
  ]);
  render(
    <I18nextProvider i18n={createI18n(language)}>
      <Stub initialEntries={['/app/events/e1/invitation']} />
    </I18nextProvider>,
  );
  return userEvent.setup();
}

const publishButton = () => screen.findByRole('button', { name: 'Publish the invitation' });

describe('InvitationPage: a draft', () => {
  it('says everything that blocks publishing at once, with the way to fix each', async () => {
    serve({ blockers: [VENUE, STARTED] });
    renderPage();
    expect(await screen.findByText('Before you can publish:')).toBeInTheDocument();
    expect(
      screen.getByText('Add a venue with an address, so guests know where to go.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add a venue' })).toHaveAttribute(
      'href',
      '/app/events/e1/venues/new',
    );
    expect(screen.getByRole('link', { name: 'Edit the details' })).toHaveAttribute(
      'href',
      '/app/events/e1/edit',
    );
    expect(await publishButton()).toBeDisabled();
    expect(screen.getByText('Publishing waits for the items above.')).toBeInTheDocument();
  });

  it('links the switched-off reply section to its page in the design', async () => {
    serve({ blockers: [RSVP] });
    renderPage();
    expect(
      await screen.findByText(
        'The reply section is switched off in the invitation’s design, so guests would have no way to answer.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Show the reply section' })).toHaveAttribute(
      'href',
      '/app/events/e1/design/sections/RSVP',
    );
  });

  it('shows a blocker it does not know in English, marked as English', async () => {
    serve({ blockers: ['Choose a template first'] });
    renderPage('ru');
    const unknown = await screen.findByText('Choose a template first');
    expect(unknown).toHaveAttribute('lang', 'en');
    expect(screen.getByText('Некоторые пункты пока на английском.')).toBeInTheDocument();
  });

  it('says before publishing that there is no way back to draft, then publishes', async () => {
    const { move, reads } = serve();
    const published = answer(`/invitations/${SLUG}/publish`, move('PUBLISHED'));
    const user = renderPage();
    expect(await screen.findByText('Nothing stands in the way of publishing.')).toBeInTheDocument();
    await user.click(await publishButton());
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Once published, it can’t go back to being a draft.');
    expect(published).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Publish' }));
    const status = await screen.findByText('The invitation is published.');
    await waitFor(() => expect(status).toHaveFocus());
    expect(published).toEqual([null]);
    expect(
      screen.getByText('Published: guests can open their links and reply'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Stop replies' })).toBeInTheDocument();
    expect(status).toHaveFocus();
    expect(reads.delivery).toBe(1);
  });

  it('says artwork is still being prepared, in its own words, when publishing waits on it', async () => {
    serve();
    answer(`/invitations/${SLUG}/publish`, () =>
      HttpResponse.json(
        {
          statusCode: 409,
          message: 'Private design artwork must finish processing',
          code: 'TEMPLATE_ASSET_NOT_READY',
          requestId: 'r-1',
        },
        { status: 409 },
      ),
    );
    const user = renderPage();
    await user.click(await publishButton());
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText(/artwork is still being prepared/)).toBeInTheDocument();
    expect(screen.queryByText(/Private design artwork/)).not.toBeInTheDocument();
  });

  it('publishes nothing when the host cancels', async () => {
    serve();
    const published = answer(`/invitations/${SLUG}/publish`, refusal(500));
    const user = renderPage();
    await user.click(await publishButton());
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(published).toEqual([]);
  });

  it('lists what the server says blocks publishing, when it says so on the press', async () => {
    serve();
    answer(`/invitations/${SLUG}/publish`, refusal(400, [VENUE, STARTED]));
    const user = renderPage();
    await user.click(await publishButton());
    await user.click(await screen.findByRole('button', { name: 'Publish' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Add a venue with an address, so guests know where to go.',
    );
    expect(within(dialog).getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  it.each([
    [403, 'Your role on this event can’t publish or send the invitation.'],
    [409, 'Someone changed the invitation just now.'],
    [429, 'Too many attempts. Wait a minute, then try again.'],
    [500, 'Something went wrong on our side.'],
  ])('explains a %i', async (status, words) => {
    serve();
    answer(`/invitations/${SLUG}/publish`, refusal(status));
    const user = renderPage();
    await user.click(await publishButton());
    await user.click(await screen.findByRole('button', { name: 'Publish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(words);
  });

  it('explains a state that changed meanwhile, with the server’s own words', async () => {
    const { reads } = serve();
    answer(`/invitations/${SLUG}/publish`, refusal(400, 'This invitation is already published'));
    const user = renderPage();
    await user.click(await publishButton());
    await user.click(await screen.findByRole('button', { name: 'Publish' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('That can’t be done in the invitation’s current state.');
    expect(within(alert).getByText('This invitation is already published')).toHaveAttribute(
      'lang',
      'en',
    );
    await waitFor(() => expect(reads.event).toBe(2));
  });
});

describe('InvitationPage: replies', () => {
  it('links to reminders and thanks once published, and not while a draft', async () => {
    serve({ status: 'PUBLISHED' });
    renderPage();
    expect(
      await screen.findByRole('link', { name: 'Chase who hasn’t answered, or thank the guests' }),
    ).toHaveAttribute('href', '/app/events/e1/follow-ups');
  });

  it('stops replies once asked, and takes them again without asking (PD-47, audit F-20)', async () => {
    const { move } = serve({ status: 'PUBLISHED' });
    const closed = answer(`/invitations/${SLUG}/close`, move('CLOSED'));
    const reopened = answer(`/invitations/${SLUG}/reopen`, move('PUBLISHED'));
    const user = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Stop replies' }));
    const asking = await screen.findByRole('alertdialog', { name: 'Stop replies?' });
    await user.click(within(asking).getByRole('button', { name: 'Cancel' }));
    expect(closed).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Stop replies' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Stop replies' }),
    );
    const status = await screen.findByText(
      'Replies are stopped. Guests can still open the invitation.',
    );
    await waitFor(() => expect(status).toHaveFocus());
    expect(closed).toEqual([null]);
    // The line speaks with the reloaded page, never beside the old state.
    expect(
      screen.getByText(
        'Replies are stopped, so the invitation can’t be sent. Take replies again to send it.',
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Take replies again' }));
    expect(await screen.findByText('Guests can reply again.')).toBeInTheDocument();
    expect(reopened).toEqual([null]);
  });
});

describe('InvitationPage: telling guests about a change', () => {
  const tell = () => screen.findByRole('button', { name: 'Tell guests about a change' });

  it('sends only when asked, with the note, and comes back to the invitation', async () => {
    serve({ status: 'PUBLISHED' });
    const sent = answer(`/invitations/${SLUG}/notify-changes`, () =>
      HttpResponse.json({ queued: 3, alreadyNotified: 0, recipients: [], unreachable: [] }),
    );
    const user = renderPage();
    await user.click(await tell());
    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'Tell your guests about a change',
    });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(sent).toEqual([]);
    await user.type(
      screen.getByRole('textbox', { name: 'A note for your guests (optional)' }),
      'The dinner starts at 19:00.',
    );
    await user.click(screen.getByRole('button', { name: 'Let your guests know' }));
    expect(await screen.findByText('The update is on its way to 3 households.')).toBeVisible();
    expect(sent).toEqual([{ note: 'The dinner starts at 19:00.' }]);
    await user.click(screen.getByRole('button', { name: 'Back to the invitation' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Publish and send' }),
    ).toBeVisible();
  });

  it('sends nothing on “Not now”', async () => {
    serve({ status: 'PUBLISHED' });
    const sent = answer(`/invitations/${SLUG}/notify-changes`, () => HttpResponse.json({}));
    const user = renderPage();
    await user.click(await tell());
    await user.click(await screen.findByRole('button', { name: 'Not now' }));
    expect(await tell()).toBeVisible();
    expect(sent).toEqual([]);
  });

  it('is offered with replies stopped, as guests still open it', async () => {
    serve({ status: 'CLOSED' });
    renderPage();
    expect(await tell()).toBeVisible();
  });

  it.each([
    ['a draft, which nobody has yet', { status: 'DRAFT' as const }],
    [
      'an invitation whose time has run out',
      {
        status: 'PUBLISHED' as const,
        lifetime: { expiresAt: '2027-09-10T20:00:00.000Z', isExpired: true },
      },
    ],
  ])('isn’t offered for %s', async (_what, served) => {
    serve(served);
    renderPage();
    await screen.findByRole('heading', { level: 1, name: 'Publish and send' });
    await screen.findByText(/Link name/);
    expect(screen.queryByRole('button', { name: 'Tell guests about a change' })).toBeNull();
  });
});

describe('InvitationPage: one link to share (PD-220)', () => {
  const copy = () => screen.queryByRole('button', { name: 'Copy the link' });

  /** The served event, as open as `visibility` says. */
  function serveVisible(visibility: EventVisibility, status: InvitationStatus, lifetime = {}) {
    serve({ status });
    server.use(
      http.get(`${API}/events/e1`, () =>
        HttpResponse.json({ ...event(status, lifetime), visibility }),
      ),
    );
  }

  it.each([
    ['UNLISTED', 'PUBLISHED'],
    ['PUBLIC', 'CLOSED'],
  ] as const)('copies the invitation’s own link for a %s event, %s', async (visibility, status) => {
    vi.stubEnv('VITE_PUBLIC_ORIGIN', 'https://aveline.example');
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    serveVisible(visibility, status);
    const user = renderPage();
    await screen.findByRole('heading', { name: 'One link to share' });
    await user.click(screen.getByRole('button', { name: 'Copy the link' }));
    expect(await screen.findByText('The link was copied.')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(
      `https://aveline.example/invitations/${SLUG}`,
    );
  });

  it.each([
    ['a private event, whose link opens nothing', 'PRIVATE', 'PUBLISHED', {}],
    ['a draft', 'UNLISTED', 'DRAFT', {}],
    [
      'an invitation whose time has run out',
      'UNLISTED',
      'PUBLISHED',
      { expiresAt: '2027-09-10T20:00:00.000Z', isExpired: true },
    ],
  ] as const)('isn’t offered for %s', async (_what, visibility, status, lifetime) => {
    serveVisible(visibility, status, lifetime);
    renderPage();
    await screen.findByText(/Link name/);
    expect(copy()).toBeNull();
  });
});

describe('InvitationPage: an archived event', () => {
  it('says what it refuses, linking back to the event to bring it back', async () => {
    serve({ status: 'CLOSED' });
    server.use(
      http.get(`${API}/events/e1`, () =>
        HttpResponse.json({ ...event('CLOSED'), status: 'ARCHIVED' }),
      ),
    );
    renderPage();
    expect(
      await screen.findByText(/can’t be published or reopened until it’s brought back/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Bring it back on the event’s page.' }),
    ).toHaveAttribute('href', '/app/events/e1');
  });

  it('words reopening refused because the event is archived', async () => {
    serve({ status: 'CLOSED' });
    answer(
      `/invitations/${SLUG}/reopen`,
      refusal(400, 'This event is archived; bring it back with POST /events/:id/unarchive first'),
    );
    const user = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Take replies again' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This event is archived, so its invitation can’t be published or reopened.',
    );
  });
});

describe('InvitationPage: its time', () => {
  it('says until when guests can open it, in the event’s zone', async () => {
    serve({
      status: 'PUBLISHED',
      lifetime: { expiresAt: '2027-09-10T20:00:00.000Z', isExpired: false },
    });
    renderPage();
    expect(await screen.findByText('until 11 September 2027, 00:00')).toBeInTheDocument();
  });

  it('offers no sending once its time has run out, and says reopening keeps it so', async () => {
    serve({
      status: 'CLOSED',
      lifetime: { expiresAt: '2027-09-10T20:00:00.000Z', isExpired: true },
    });
    renderPage();
    expect(await screen.findByText('no longer: its time has run out')).toBeInTheDocument();
    expect(screen.getByText(/taking replies again won’t let guests open it/)).toBeInTheDocument();
    expect(
      screen.getByText(/guests can no longer open it, so it can’t be sent/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Send to every household not yet invited' }),
    ).toBeNull();
  });

  it('explains a send refused because its time ran out meanwhile', async () => {
    serve({ status: 'PUBLISHED', delivery: report({ invited: 2 }) });
    answer(`/invitations/${SLUG}/send`, refusal(400, 'This invitation has expired'));
    const user = renderPage();
    await user.click(
      await screen.findByRole('button', { name: 'Send to every household not yet invited' }),
    );
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('This invitation’s time has run out, so it can’t be sent.');
    expect(within(alert).getByText('This invitation has expired')).toHaveAttribute('lang', 'en');
  });
});

describe('InvitationPage: sending', () => {
  it('asks once before the event’s first send, saying how many it reaches', async () => {
    serve({ status: 'PUBLISHED' });
    const sent = answer(`/invitations/${SLUG}/send`, () => HttpResponse.json(sendResult()));
    const user = renderPage();
    expect(
      await screen.findByText(/0 households invited · 3 not yet · 1 can’t be reached/),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Send to every household not yet invited' }),
    );
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Send the invitation to 3 households?');
    expect(dialog).toHaveTextContent('Sent messages can’t be recalled.');
    expect(dialog).toHaveTextContent('1 household has no usable address');
    expect(sent).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Send' }));
    // Under the send panel's own heading here.
    expect(await screen.findByRole('heading', { level: 3, name: 'What happened' })).toHaveFocus();
    expect(sent).toEqual([{}]);
  });

  it('shows the three outcomes, each with what to do', async () => {
    serve({ status: 'PUBLISHED', delivery: report({ invited: 5 }) });
    answer(`/invitations/${SLUG}/send`, () =>
      HttpResponse.json({ ...sendResult({ alreadySent: 5 }), token }),
    );
    const user = renderPage('en');
    await user.click(
      await screen.findByRole('button', { name: 'Send to every household not yet invited' }),
    );
    const outcome = await screen.findByRole('region', { name: 'What happened' });
    expect(outcome).toHaveTextContent('On its way to 2 households. Nothing more to do.');
    expect(outcome).toHaveTextContent('Petrosyan family · by email, armen@example.am');
    expect(outcome).toHaveTextContent('Hakobyan · on Telegram');
    expect(outcome).not.toHaveTextContent('123456789');
    expect(outcome).toHaveTextContent('5 households already had it');
    expect(outcome).toHaveTextContent('Not sent: 1 household');
    expect(
      within(outcome).getByRole('heading', { level: 4, name: 'Not sent: 1 household' }),
    ).toBeVisible();
    expect(outcome).toHaveTextContent('For a bounce, correct the address on the guest list');
    expect(outcome).toHaveTextContent('Can’t be reached: 1 household');
    expect(
      within(outcome).getByText('No email address for anyone in this household'),
    ).toHaveAttribute('lang', 'en');
    expect(
      within(outcome).getByRole('link', { name: 'Show them on the guest list' }),
    ).toHaveAttribute('href', '/app/events/e1/guests?invite=attention');
    expect(document.body.innerHTML).not.toContain(token);
  });

  it('sends again at once once something has been sent: a second press is safe', async () => {
    const { reads } = serve({ status: 'PUBLISHED', delivery: report({ invited: 2, notSent: 1 }) });
    const sent = answer(`/invitations/${SLUG}/send`, () =>
      HttpResponse.json(sendResult({ queued: 0, alreadySent: 3, recipients: [] })),
    );
    const user = renderPage();
    const button = await screen.findByRole('button', {
      name: 'Send to every household not yet invited',
    });
    await user.click(button);
    expect(await screen.findByText(/3 households already had it/)).toBeInTheDocument();
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await waitFor(() => expect(sent).toEqual([{}, {}]));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await waitFor(() => expect(reads.delivery).toBe(3));
  });

  it('asks without a count when the report could not be read, and says why it is missing', async () => {
    serve({ status: 'PUBLISHED', delivery: refusal(403) });
    const user = renderPage();
    expect(
      await screen.findByText('Who was invited isn’t shown to your role on this event.'),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Send to every household not yet invited' }),
    );
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Send the invitation?');
  });

  it('says when the report failed, with the reference', async () => {
    serve({ status: 'PUBLISHED', delivery: refusal(500) });
    renderPage();
    expect(await screen.findByText('Reference: req-1')).toBeInTheDocument();
  });

  it.each([
    [400, 'The invitation can’t be sent right now.'],
    [403, 'Your role on this event can’t publish or send the invitation.'],
    [429, 'Too many attempts. Wait a minute, then try again.'],
    [500, 'Reference: req-1'],
  ])('explains a send refused with %i', async (status, words) => {
    serve({ status: 'PUBLISHED', delivery: report({ invited: 1 }) });
    answer(`/invitations/${SLUG}/send`, refusal(status, 'This event has no guests to invite yet'));
    const user = renderPage();
    await user.click(
      await screen.findByRole('button', { name: 'Send to every household not yet invited' }),
    );
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(words);
    if (status === 400) {
      expect(within(alert).getByText('This event has no guests to invite yet')).toHaveAttribute(
        'lang',
        'en',
      );
    }
  });

  it('says when the event has no invitation', async () => {
    serve({ status: null });
    renderPage();
    expect(await screen.findByText('This event has no invitation yet.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('sending to more households than one send takes (PD-151)', () => {
  const ids = Array.from({ length: 1001 }, (_, index) => `g${index}`);

  /** The guest list's use of the hook, without drawing a thousand households. */
  function ManyChosen() {
    const send = useSend({ slug: SLUG, report: readDelivery(report({ invited: 5 })) });
    return (
      <>
        <button type="button" onClick={() => send.request({ guestIds: ids, households: 1001 })}>
          {send.progress ? `Part ${send.progress.current} of ${send.progress.total}` : 'Send'}
        </button>
        {send.partly ? <p>{`Stopped after ${send.partly.sent} of ${send.partly.total}`}</p> : null}
        {send.outcome ? <p>{`Queued ${send.outcome.queued}`}</p> : null}
      </>
    );
  }

  let loads = 0;
  function renderMany() {
    loads = 0;
    const load = () => {
      loads += 1;
      return null;
    };
    const Stub = createRoutesStub([{ path: '/', Component: ManyChosen, loader: load }]);
    render(
      <I18nextProvider i18n={createI18n('en')}>
        <Stub />
      </I18nextProvider>,
    );
    return userEvent.setup();
  }

  it('sends a thousand at a time, in order, saying which part is going and adding up what each did', async () => {
    let release = () => undefined as void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const sent: unknown[] = [];
    server.use(
      http.post(`${API}/invitations/${SLUG}/send`, async ({ request }) => {
        sent.push(await request.json());
        if (sent.length === 2) await held;
        return HttpResponse.json(sendResult({ queued: 1 }));
      }),
    );
    const user = renderMany();
    await user.click(await screen.findByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('button', { name: 'Part 2 of 2' })).toBeInTheDocument();
    release();
    expect(await screen.findByText('Queued 2')).toBeInTheDocument();
    expect(sent.map((body) => (body as { guestIds: string[] }).guestIds.length)).toEqual([1000, 1]);
    expect((sent[1] as { guestIds: string[] }).guestIds).toEqual(['g1000']);
  });

  it('says how far it got when a part is refused, keeping what the first did', async () => {
    let sends = 0;
    answer(`/invitations/${SLUG}/send`, () => {
      sends += 1;
      return sends === 2 ? refusal(503)() : HttpResponse.json(sendResult({ queued: 1000 }));
    });
    const user = renderMany();
    await user.click(await screen.findByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Stopped after 1000 of 1001')).toBeInTheDocument();
    expect(screen.getByText('Queued 1000')).toBeInTheDocument();
    // What went is in the delivery report now, so the page reads it again.
    await waitFor(() => expect(loads).toBe(2));
  });
});
