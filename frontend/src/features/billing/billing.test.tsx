import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { I18nextProvider } from 'react-i18next';
import { createRoutesStub, useLoaderData } from 'react-router';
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

import { createBrowserSession, organizationChoice, type BrowserSession } from '@/api/session';
import { createI18n, type Language } from '@/lib/i18n';
import { leaveForBank } from '@/lib/links/bank';
import { GrantedPermissions, type Granted } from '@/features/permissions';

import { plantedToken } from '../../../test/tokens';
import { BillingPage } from './components/billing-page';
import { BillingReturnFailed, BillingReturnPage } from './components/billing-return-page';
import { confirmReturnedInvoice, loadBilling, type BillingData } from './load';

const PILOT = 'Payments are disabled for the free pilot';
// A real bank, so a hard-coded FAKE anywhere in the page would show (FR-109).
const PAYMENTS_ON = { isPaymentAvailable: true, providers: ['AMERIABANK'] };
const PAYMENTS_OFF = { isPaymentAvailable: false, providers: [] };

vi.mock('@/lib/links/bank', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  leaveForBank: vi.fn(),
}));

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
const NOW = Date.parse('2026-11-04T10:00:00Z');
const server = setupServer();
const entitlements = {
  maxEventsPerPeriod: 3,
  maxGuestsPerEvent: 400,
  maxLocales: 3,
  invitationLifetimeDays: null,
  features: ['seating'],
};
const paid = {
  key: 'managed-monthly',
  name: 'Managed',
  tier: 'MANAGED',
  priceMinor: '25000',
  currency: 'AMD',
  interval: 'MONTHLY',
  entitlements,
  display: {
    locale: 'en',
    name: 'Managed',
    interval: 'monthly',
    features: [{ key: 'seating', label: 'Seating' }],
  },
};
const free = {
  ...paid,
  key: 'free',
  name: 'Free tier',
  priceMinor: '0',
  display: { ...paid.display, name: 'Free tier' },
};
const held = {
  status: 'ACTIVE',
  canRenew: false,
  paidThrough: '2026-12-04T10:00:00Z',
  pendingRenewal: null as { number: string; start: string; end: string } | null,
  plan: paid,
  entitlements,
  currentPeriodStart: '2026-10-04T10:00:00Z',
  currentPeriodEnd: '2026-12-04T10:00:00Z',
  cancelAtPeriodEnd: false,
  cancelledAt: null,
  trialEndsAt: null,
  pendingFree: null as { planKey: string; effectiveAt: string } | null,
};
const orderNumber = `AVL-${plantedToken()}`;
const invoice = {
  number: 'AV-2026-000001',
  status: 'ISSUED',
  subtotalMinor: '25000',
  taxMinor: '0',
  totalMinor: '25000',
  currency: 'AMD',
  lines: [
    {
      description: 'Managed (monthly)',
      planKey: 'managed-monthly',
      quantity: 1,
      unitPriceMinor: '25000',
      totalMinor: '25000',
    },
  ],
  issuedAt: '2026-11-01T10:00:00Z',
  dueAt: '2026-11-08T10:00:00Z',
  paidAt: null,
  paymentOrderNumber: orderNumber,
};

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  current.session = createBrowserSession({
    baseUrl: ORIGIN,
    channel: { announceLogout: () => undefined, onLogout: () => () => undefined },
    schedule: () => () => undefined,
  });
});
afterEach(() => {
  organizationChoice.clear();
  server.resetHandlers();
  vi.mocked(leaveForBank).mockClear();
});
afterAll(() => server.close());

function answerReads(
  subscription: typeof held | null = held,
  invoices: unknown[] = [invoice],
  payment: unknown = PAYMENTS_ON,
) {
  server.use(
    http.get(`${API}/payment-options`, () => HttpResponse.json(payment as never)),
    http.get(`${API}/plans`, () => HttpResponse.json([free, paid])),
    http.get(`${API}/subscription`, () => HttpResponse.json({ subscription })),
    http.get(`${API}/invoices/page`, () =>
      HttpResponse.json({ items: invoices, nextCursor: null } as never),
    ),
  );
}

function refusal(status: number, message: string, code = 'FORBIDDEN') {
  return HttpResponse.json({ statusCode: status, message, code, requestId: 'req-1' }, { status });
}

/** A paid choice's answer, sending the buyer to `redirectUrl`. */
function paymentAt(redirectUrl: string | null) {
  return HttpResponse.json({
    subscription: null,
    invoice,
    payment: { orderNumber, redirectUrl },
  });
}

function show(element: React.ReactNode, language: Language = 'en') {
  const Stub = createRoutesStub([
    { path: '/app/billing', Component: () => element },
    { path: '/app', Component: () => <h1>Home</h1> },
  ]);
  return render(
    <I18nextProvider i18n={createI18n(language)}>
      <Stub initialEntries={['/app/billing']} />
    </I18nextProvider>,
  );
}

async function loaded(): Promise<BillingData> {
  return { ...(await loadBilling(session().api)), now: NOW };
}

/** The page's reads go through a loader, so what a change reloads reaches the screen. */
function LoadedPage() {
  return <BillingPage data={useLoaderData<typeof loaded>()} />;
}

async function openPage(language: Language = 'en', permissions: Granted = null) {
  const Stub = createRoutesStub([
    { path: '/app/billing', Component: LoadedPage, loader: loaded, HydrateFallback: () => null },
  ]);
  render(
    <I18nextProvider i18n={createI18n(language)}>
      <GrantedPermissions permissions={permissions}>
        <Stub initialEntries={['/app/billing']} />
      </GrantedPermissions>
    </I18nextProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
}

describe('the billing page', () => {
  it('offers choosing, cancelling and keeping only with `billing:write` (FR-6)', async () => {
    answerReads({
      ...held,
      canRenew: true,
      pendingFree: { planKey: 'free', effectiveAt: held.currentPeriodEnd },
    });
    await openPage('en', ['billing:read']);
    expect(screen.getByText('Moves to the free plan on 4 December 2026.')).toBeInTheDocument();
    for (const name of [/Choose/, /Cancel/, 'Keep the plan', 'Renew plan']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
  });

  it('shows the plan held, the price list and the invoices, with no order number', async () => {
    answerReads();
    await openPage();
    const current = screen.getByRole('region', { name: 'Your plan' });
    expect(within(current).getByText('Active until 4 December 2026.')).toBeInTheDocument();
    const plans = screen.getByRole('region', { name: 'Plans' });
    expect(within(plans).getByText('Your current plan')).toBeInTheDocument();
    expect(within(plans).getByRole('button', { name: 'Choose this plan' })).toBeInTheDocument();
    expect(document.body.innerHTML).toContain('AV-2026-000001');
    expect(document.body.innerHTML).not.toContain(orderNumber);
  });

  it('never says cancelled for a period still paid for, and keeps it on request', async () => {
    answerReads({ ...held, cancelAtPeriodEnd: true });
    server.use(http.post(`${API}/subscription/resume`, () => HttpResponse.json(held)));
    await openPage();
    expect(screen.getByText(/Ends on 4 December 2026/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cancel at/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep the plan' }));
    expect(await screen.findByText('The plan carries on.')).toBeInTheDocument();
  });

  it('reads the page again when resuming comes too late', async () => {
    let reads = 0;
    answerReads({ ...held, cancelAtPeriodEnd: true });
    server.use(
      http.get(`${API}/subscription`, () => {
        reads += 1;
        return HttpResponse.json({ subscription: { ...held, cancelAtPeriodEnd: true } });
      }),
      http.post(`${API}/subscription/resume`, () =>
        refusal(400, 'This period has already ended; subscribe again', 'BAD_REQUEST'),
      ),
    );
    await openPage();
    await userEvent.click(screen.getByRole('button', { name: 'Keep the plan' }));
    await vi.waitFor(() => expect(reads).toBe(2));
  });

  it('asks before cancelling, naming the date access lasts until', async () => {
    answerReads();
    let wasCancelled = false;
    server.use(
      http.post(`${API}/subscription/cancel`, () => {
        wasCancelled = true;
        return HttpResponse.json(held);
      }),
    );
    await openPage();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel at the end of the period' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/until 4 December 2026/)).toBeInTheDocument();
    expect(wasCancelled).toBe(false);
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel at the end of the period' }),
    );
    expect(await screen.findByText('The plan ends on 4 December 2026.')).toBeInTheDocument();
    expect(wasCancelled).toBe(true);
  });

  it('prompts rather than fails when the organization never subscribed', async () => {
    answerReads(null, []);
    await openPage();
    expect(screen.getByText(/hasn’t chosen a plan/)).toBeInTheDocument();
    expect(screen.getByText('No invoices yet.')).toBeInTheDocument();
  });

  it('words a role’s 403 and still shows the plans', async () => {
    server.use(
      http.get(`${API}/plans`, () => HttpResponse.json([paid])),
      http.get(`${API}/payment-options`, () => HttpResponse.json(PAYMENTS_ON as never)),
      http.get(`${API}/subscription`, () => refusal(403, 'Forbidden resource')),
      http.get(`${API}/invoices/page`, () => refusal(403, 'Forbidden resource')),
    );
    await openPage();
    expect(screen.getAllByText(/Only your organization’s owner/)).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Choose this plan' })).toBeInTheDocument();
  });

  it('offers choosing an organization when that is what the refusal asks', async () => {
    const choose = () => refusal(409, 'organizationId: select', 'ORGANIZATION_SELECTION_REQUIRED');
    server.use(
      http.get(`${API}/plans`, () => HttpResponse.json([paid])),
      http.get(`${API}/payment-options`, () => HttpResponse.json(PAYMENTS_ON as never)),
      http.get(`${API}/subscription`, choose),
      http.get(`${API}/invoices/page`, choose),
    );
    await openPage();
    expect(screen.getAllByRole('link', { name: 'Choose an organization' })[0]).toHaveAttribute(
      'href',
      '/app/organizations',
    );
  });

  it('sends a paid plan to the bank, with the provider, only once asked', async () => {
    answerReads(null, []);
    let body: unknown;
    server.use(
      http.post(`${API}/subscription`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          subscription: null,
          invoice,
          payment: { orderNumber, redirectUrl: 'https://bank.example/pay' },
        });
      }),
    );
    await openPage();
    const plans = screen.getByRole('region', { name: 'Plans' });
    await userEvent.click(within(plans).getAllByRole('button', { name: 'Choose this plan' })[1]!);
    expect(body).toBeUndefined();
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Go to the bank' }));
    await vi.waitFor(() => expect(leaveForBank).toHaveBeenCalledWith('https://bank.example/pay'));
    expect(body).toEqual({ planKey: 'managed-monthly', provider: 'AMERIABANK' });
  });

  // A payment was made before any of these answers, so its outcome is unknown and paying again could
  // charge twice (audit CB-08).
  it.each([
    ['a bank address that isn’t one', () => paymentAt('javascript:alert(1)')],
    ['no bank address', () => paymentAt(null)],
    [
      'an unknown outcome',
      () => refusal(502, 'Payment registration outcome is unknown', 'PAYMENT_OUTCOME_UNKNOWN'),
    ],
  ])('offers no other payment after %s, and says whom to contact', async (_, answer) => {
    vi.stubEnv('VITE_SUPPORT_EMAIL', 'help@example.am');
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    answerReads({ ...held, plan: { ...paid, key: 'other-monthly' }, canRenew: true });
    server.use(http.post(`${API}/subscription`, answer));
    await openPage();
    const plans = screen.getByRole('region', { name: 'Plans' });
    await userEvent.click(within(plans).getAllByRole('button', { name: 'Choose this plan' })[1]!);
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Go to the bank' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Please don’t pay again');
    await vi.waitFor(() => expect(alert).toHaveFocus());
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'help@example.am' })).toBeInTheDocument();
    for (const name of ['Choose this plan', 'Renew plan', 'Pay']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
    // What costs nothing stays.
    expect(
      screen.getByRole('button', { name: 'Cancel at the end of the period' }),
    ).toBeInTheDocument();
    expect(leaveForBank).not.toHaveBeenCalled();
  });

  it('says a free plan waits for the paid period’s end, and sends no provider (FR-135)', async () => {
    answerReads();
    let body: unknown;
    server.use(
      http.post(`${API}/subscription`, async ({ request }) => {
        body = await request.json();
        const pendingFree = { planKey: 'free', effectiveAt: held.currentPeriodEnd };
        return HttpResponse.json({
          subscription: { ...held, pendingFree },
          invoice: null,
          payment: null,
        });
      }),
    );
    await openPage();
    await userEvent.click(screen.getByRole('button', { name: 'Choose this plan' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(
      within(dialog).getByText(/carries on to the end of the period you paid for/),
    ).toBeInTheDocument();
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Change at the end of the period' }),
    );
    expect(
      await screen.findByText(/Free tier starts when your paid period ends/),
    ).toBeInTheDocument();
    expect(body).toEqual({ planKey: 'free' });
    expect(leaveForBank).not.toHaveBeenCalled();
  });

  it('says when it moves to Free, offers keeping the plan, and offers Free no more (FR-135)', async () => {
    const pendingFree = { planKey: 'free', effectiveAt: held.currentPeriodEnd };
    answerReads({ ...held, pendingFree });
    let isWithdrawn = false;
    server.use(
      http.delete(`${API}/subscription/pending-free`, () => {
        isWithdrawn = true;
        return HttpResponse.json({ subscription: { ...held, pendingFree: null } });
      }),
    );
    await openPage();
    expect(screen.getByText('Moves to the free plan on 4 December 2026.')).toBeInTheDocument();
    expect(screen.getByText('Starts when your paid period ends')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Choose this plan' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep the plan' }));
    await vi.waitFor(() => expect(isWithdrawn).toBe(true));
    expect(await screen.findByText('The plan carries on.')).toBeInTheDocument();
  });

  it('says first that paid plans wait for the pilot’s end, and offers only the free one', async () => {
    answerReads(null, [], PAYMENTS_OFF);
    await openPage();
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Paid plans aren’t available during the free pilot.',
    );
    const plans = screen.getByRole('region', { name: 'Plans' });
    expect(within(plans).getByText('After the free pilot')).toBeInTheDocument();
    expect(within(plans).getAllByRole('button', { name: 'Choose this plan' })).toHaveLength(1);
    // Before any press, nothing was refused, so it doesn't say nothing was charged.
    expect(screen.queryByText(/Nothing was charged/u)).not.toBeInTheDocument();
  });

  it('says the pilot is why, as unavailable and not a failure, and what stays usable', async () => {
    answerReads(null, []);
    server.use(http.post(`${API}/subscription`, () => refusal(403, PILOT, 'PAYMENTS_DISABLED')));
    await openPage();
    const plans = screen.getByRole('region', { name: 'Plans' });
    await userEvent.click(within(plans).getAllByRole('button', { name: 'Choose this plan' })[1]!);
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Go to the bank' }));

    const notice = await screen.findByRole('status');
    expect(notice).toHaveTextContent('Paid plans aren’t available during the free pilot.');
    expect(notice).toHaveTextContent('Nothing was charged');
    expect(notice).toHaveTextContent('free plans, your events');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/req-1/)).not.toBeInTheDocument();
    expect(within(plans).getAllByRole('button', { name: 'Choose this plan' })).toHaveLength(2);
  });

  it('asks for one manual renewal with the exact displayed quote and source boundary', async () => {
    answerReads({ ...held, canRenew: true });
    let body: unknown;
    server.use(
      http.post(`${API}/subscription/renew`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          subscription: held,
          invoice: { ...invoice, kind: 'RENEWAL' },
          payment: { redirectUrl: 'https://bank.example/renew' },
        });
      }),
    );
    await openPage();
    await userEvent.click(screen.getByRole('button', { name: 'Renew plan' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('keeps your current paid time');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Go to the bank' }));
    await vi.waitFor(() => expect(leaveForBank).toHaveBeenCalledWith('https://bank.example/renew'));
    expect(body).toEqual({
      provider: 'AMERIABANK',
      expectedPeriodEnd: held.currentPeriodEnd,
      expectedPriceMinor: paid.priceMinor,
      expectedCurrency: paid.currency,
      expectedInterval: paid.interval,
    });
  });
  it('shows reserved dates separately and cancellation uses all purchased time', async () => {
    answerReads({
      ...held,
      paidThrough: '2027-01-04T10:00:00Z',
      cancelAtPeriodEnd: true,
      pendingRenewal: {
        number: invoice.number,
        start: held.currentPeriodEnd,
        end: '2027-01-04T10:00:00Z',
      },
    });
    await openPage();
    expect(screen.getByText(/Next period paid/)).toBeVisible();
    expect(screen.getByText(/Ends on/)).toHaveTextContent('2027');
    expect(screen.queryByRole('button', { name: 'Renew plan' })).not.toBeInTheDocument();
  });
  it('offers renewing an expired plan beside its end, not starting again', async () => {
    answerReads({ ...held, status: 'EXPIRED', canRenew: true });
    await openPage();
    expect(screen.getByText(/The period ended on/)).toHaveTextContent('Renew it');
    expect(screen.queryByText(/choose a plan to start again/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Renew plan' })).toBeVisible();
  });
  it('says only to choose a plan when an expired plan cannot be renewed', async () => {
    answerReads({ ...held, status: 'EXPIRED', canRenew: false });
    await openPage();
    expect(screen.getByText(/The period ended on/)).toHaveTextContent(
      'choose a plan to start again',
    );
    expect(screen.queryByRole('button', { name: 'Renew plan' })).not.toBeInTheDocument();
  });
  it('does not offer renewal while paid payments are unavailable', async () => {
    answerReads({ ...held, canRenew: true }, [], PAYMENTS_OFF);
    await openPage();
    expect(screen.queryByRole('button', { name: 'Renew plan' })).not.toBeInTheDocument();
  });
  it('offers paying an open invoice, by its plan', async () => {
    answerReads(null);
    let body: unknown;
    server.use(
      http.post(`${API}/invoices/:number/pay`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          subscription: null,
          invoice,
          payment: { orderNumber, redirectUrl: 'https://bank.example/again' },
        });
      }),
    );
    await openPage();
    await userEvent.click(screen.getByRole('button', { name: 'Pay this invoice' }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Go to the bank' }));
    await vi.waitFor(() => expect(leaveForBank).toHaveBeenCalledWith('https://bank.example/again'));
    expect(body).toEqual({ provider: 'AMERIABANK' });
  });

  it('offers no payment on an invoice with no plan to ask for', async () => {
    answerReads(null, [{ ...invoice, lines: [] }]);
    await openPage();
    expect(screen.getByText('AV-2026-000001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Pay/ })).not.toBeInTheDocument();
  });

  it('offers no payment on a paid or withdrawn invoice', async () => {
    answerReads(held, [
      { ...invoice, status: 'PAID', paidAt: '2026-11-02T10:00:00Z' },
      { ...invoice, number: 'AV-2026-000002', status: 'VOID' },
    ]);
    await openPage();
    expect(screen.queryByRole('button', { name: 'Pay this invoice' })).not.toBeInTheDocument();
    expect(screen.getByText('Paid')).toBeInTheDocument();
    expect(screen.getByText('Withdrawn')).toBeInTheDocument();
  });

  it('marks a line issued before translations as English (FR-110)', async () => {
    answerReads();
    await openPage('hy');
    expect(screen.getByText('Managed (monthly)')).toHaveAttribute('lang', 'en');
  });

  it('shows a line in the language the backend answered, marked as such (FR-110)', async () => {
    const line = {
      ...invoice.lines[0],
      display: { locale: 'ru', description: 'С организацией (ежемесячно)' },
    };
    answerReads(held, [{ ...invoice, lines: [line] }]);
    await openPage('ru');
    expect(screen.getByText('С организацией (ежемесячно)')).toHaveAttribute('lang', 'ru');
    expect(screen.queryByText('Managed (monthly)')).not.toBeInTheDocument();
  });

  it('shows the plan held, and each plan, in the backend’s words for the language (FR-110)', async () => {
    const russian = {
      locale: 'ru',
      name: 'С организацией',
      interval: 'ежемесячно',
      features: [{ key: 'seating', label: 'Рассадка' }],
    };
    answerReads({ ...held, plan: { ...paid, display: russian } });
    server.use(http.get(`${API}/plans`, () => HttpResponse.json([{ ...paid, display: russian }])));
    await openPage('ru');
    const names = screen.getAllByText('С организацией');
    expect(names.length).toBeGreaterThanOrEqual(2);
    for (const name of names) expect(name).toHaveAttribute('lang', 'ru');
    expect(screen.getByText('Рассадка')).toHaveAttribute('lang', 'ru');
    expect(screen.queryByText('Managed')).not.toBeInTheDocument();
  });

  it('shows the next invoices by the cursor (FR-110)', async () => {
    const older = { ...invoice, number: 'AV-2026-000000', status: 'PAID' };
    answerReads();
    const cursors: Array<string | null> = [];
    server.use(
      http.get(`${API}/invoices/page`, ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor');
        cursors.push(cursor);
        return HttpResponse.json(
          cursor ? { items: [older], nextCursor: null } : { items: [invoice], nextCursor: 'c1' },
        );
      }),
    );
    await openPage();
    const user = userEvent.setup();
    expect(screen.queryByText('AV-2026-000000')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show more invoices' }));
    expect(await screen.findByText('AV-2026-000000')).toBeVisible();
    expect(screen.getByText('AV-2026-000001')).toBeVisible();
    expect(cursors).toEqual([null, 'c1']);
    expect(screen.queryByRole('button', { name: 'Show more invoices' })).not.toBeInTheDocument();
  });
});

describe('the bank’s return, when the page itself fails', () => {
  it('says so in billing’s words with a way to try again, and no payment', async () => {
    show(<BillingReturnFailed error={new Error('no answer')} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('didn’t get an answer');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pay again' })).not.toBeInTheDocument();
  });
});

describe('the bank’s return', () => {
  async function openReturn(hasContext = true) {
    const read = await confirmReturnedInvoice(
      session().api,
      hasContext ? { number: 'AV-2026-000001', organizationId: 'org-return' } : null,
    );
    show(<BillingReturnPage read={read} provider="FAKE" />);
    await screen.findByRole('heading', { name: 'Back from the bank' });
  }

  function answerConfirm(answer: () => Response) {
    let number: unknown;
    server.use(
      http.post(`${API}/invoices/:number/confirm`, ({ params }) => {
        number = params.number;
        return answer();
      }),
    );
    return () => number;
  }

  it('confirms the returned invoice without consulting invoice order', async () => {
    const limits: Array<string | null> = [];
    server.use(
      http.get(`${API}/invoices/page`, ({ request }) => {
        limits.push(new URL(request.url).searchParams.get('limit'));
        return HttpResponse.json({ items: [invoice], nextCursor: 'c1' });
      }),
    );
    const confirmed = answerConfirm(() =>
      HttpResponse.json({ ...invoice, status: 'PAID', paymentOrderNumber: orderNumber }),
    );
    await openReturn();
    expect(confirmed()).toBe('AV-2026-000001');
    expect(limits).toEqual([]);
    expect(screen.getByRole('status')).toHaveTextContent('Your payment is confirmed');
    expect(document.body.innerHTML).not.toContain(orderNumber);
  });

  it('waits for the bank, and says nothing changed', async () => {
    server.use(
      http.get(`${API}/invoices/page`, () =>
        HttpResponse.json({ items: [invoice], nextCursor: null }),
      ),
    );
    answerConfirm(() =>
      HttpResponse.json({ ...invoice, payment: { orderNumber, status: 'PENDING' } }),
    );
    await openReturn();
    expect(screen.getByRole('status')).toHaveTextContent('hasn’t confirmed');
    expect(screen.getByRole('button', { name: 'Check again' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pay again' })).not.toBeInTheDocument();
  });

  it('offers paying again after a decline, which asks for the same plan', async () => {
    server.use(
      http.get(`${API}/invoices/page`, () =>
        HttpResponse.json({ items: [invoice], nextCursor: null }),
      ),
    );
    answerConfirm(() =>
      HttpResponse.json({ ...invoice, payment: { orderNumber, status: 'FAILED' } }),
    );
    let body: unknown;
    server.use(
      http.post(`${API}/invoices/:number/pay`, async ({ request, params }) => {
        expect(params.number).toBe(invoice.number);
        expect(request.headers.get('x-aveline-organization-id')).toBe('org-return');
        body = await request.json();
        return HttpResponse.json({
          subscription: null,
          invoice,
          payment: { orderNumber, redirectUrl: 'https://bank.example/fresh' },
        });
      }),
    );
    organizationChoice.choose('org-other');
    await openReturn();
    await userEvent.click(screen.getByRole('button', { name: 'Pay again' }));
    await vi.waitFor(() => expect(leaveForBank).toHaveBeenCalledWith('https://bank.example/fresh'));
    expect(body).toEqual({ provider: 'FAKE' });
  });

  it.each([
    ['the address to pay at isn’t a bank’s', () => paymentAt('javascript:alert(1)')],
    // The backend keeps an attempt whose outcome is unknown, with no bank page (docs/API.md §6).
    ['the address to pay at is missing', () => paymentAt(null)],
    [
      'the outcome is unknown',
      () => refusal(502, 'Payment registration outcome is unknown', 'PAYMENT_OUTCOME_UNKNOWN'),
    ],
  ])('goes nowhere and offers no other payment when %s (audit CB-08)', async (_, answer) => {
    server.use(
      http.get(`${API}/invoices/page`, () =>
        HttpResponse.json({ items: [invoice], nextCursor: null }),
      ),
    );
    answerConfirm(() =>
      HttpResponse.json({ ...invoice, payment: { orderNumber, status: 'FAILED' } }),
    );
    server.use(http.post(`${API}/invoices/:number/pay`, answer));
    await openReturn();
    await userEvent.click(screen.getByRole('button', { name: 'Pay again' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('our team needs to check it');
    expect(screen.queryByRole('button', { name: /again/i })).not.toBeInTheDocument();
    expect(leaveForBank).not.toHaveBeenCalled();
  });

  it('offers no paying again when the invoice names no plan', async () => {
    const planless = { ...invoice, lines: [] };
    server.use(
      http.get(`${API}/invoices/page`, () =>
        HttpResponse.json({ items: [planless], nextCursor: null }),
      ),
    );
    answerConfirm(() =>
      HttpResponse.json({ ...planless, payment: { orderNumber, status: 'FAILED' } }),
    );
    await openReturn();
    expect(screen.queryByRole('button', { name: 'Pay again' })).not.toBeInTheDocument();
  });

  describe('asked to look again', () => {
    function openThroughALoader(answers: Array<() => Response>) {
      const asked = { confirms: 0 };
      server.use(
        http.get(`${API}/invoices/page`, () =>
          HttpResponse.json({ items: [invoice], nextCursor: null }),
        ),
        http.post(`${API}/invoices/:number/confirm`, () => {
          const answer = answers[asked.confirms] ?? answers[answers.length - 1];
          asked.confirms += 1;
          return answer ? answer() : HttpResponse.json(invoice);
        }),
      );
      const Stub = createRoutesStub([
        {
          path: '/billing/return',
          HydrateFallback: () => null,
          loader: () =>
            confirmReturnedInvoice(session().api, {
              number: 'AV-2026-000001',
              organizationId: 'org-return',
            }),
          Component: function Return() {
            return (
              <BillingReturnPage
                read={useLoaderData<typeof confirmReturnedInvoice>()}
                provider="FAKE"
              />
            );
          },
        },
      ]);
      render(
        <I18nextProvider i18n={createI18n('en')}>
          <Stub initialEntries={['/billing/return']} />
        </I18nextProvider>,
      );
      return asked;
    }

    const stillPending = () =>
      HttpResponse.json({ ...invoice, payment: { orderNumber, status: 'PENDING' } });
    const nowPaid = () => HttpResponse.json({ ...invoice, status: 'PAID' });

    it('“Check again” confirms a second time, and says what it says now', async () => {
      const asked = openThroughALoader([stillPending, nowPaid]);
      await userEvent.click(await screen.findByRole('button', { name: 'Check again' }));
      await vi.waitFor(() => expect(asked.confirms).toBe(2));
      expect(await screen.findByText(/payment is confirmed/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Check again' })).not.toBeInTheDocument();
    });

    it('“Try again” confirms a second time after no answer', async () => {
      const asked = openThroughALoader([() => refusal(500, 'Boom', 'SERVER_ERROR'), nowPaid]);
      await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
      await vi.waitFor(() => expect(asked.confirms).toBe(2));
      expect(await screen.findByText(/payment is confirmed/)).toBeInTheDocument();
    });
  });

  it('words the pilot’s refusal of paying again as unavailable', async () => {
    server.use(
      http.get(`${API}/invoices/page`, () =>
        HttpResponse.json({ items: [invoice], nextCursor: null }),
      ),
    );
    answerConfirm(() =>
      HttpResponse.json({ ...invoice, payment: { orderNumber, status: 'FAILED' } }),
    );
    server.use(
      http.post(`${API}/invoices/:number/pay`, () => refusal(403, PILOT, 'PAYMENTS_DISABLED')),
    );
    await openReturn();
    await userEvent.click(screen.getByRole('button', { name: 'Pay again' }));
    expect(await screen.findByText(/aren’t available during the free pilot/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers no new payment when the bank disagrees, and gives the reference', async () => {
    vi.stubEnv('VITE_SUPPORT_EMAIL', 'help@example.am');
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    server.use(
      http.get(`${API}/invoices/page`, () =>
        HttpResponse.json({ items: [invoice], nextCursor: null }),
      ),
    );
    answerConfirm(() => refusal(409, 'Cannot move a payment from EXPIRED to CAPTURED', 'CONFLICT'));
    await openReturn();
    expect(screen.getByRole('alert')).toHaveTextContent('disagree');
    expect(screen.getByRole('alert')).toHaveTextContent('req-1');
    expect(screen.getByText(/don’t pay again/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /again/i })).not.toBeInTheDocument();
    // Whom to contact (design C-54).
    expect(screen.getByRole('link', { name: 'help@example.am' })).toHaveAttribute(
      'href',
      'mailto:help@example.am',
    );
  });

  // PAYMENT_OUTCOME_UNKNOWN also answers confirm for an old attempt with no bank reference: its
  // status then proves nothing, so nothing is said of money not taken (docs/API.md §6).
  it.each([
    [
      'PAYMENT_OUTCOME_UNKNOWN',
      'Payment registration outcome is unknown. Keep this purchase and confirm with support before trying another payment',
    ],
    [
      'PAYMENT_AMOUNT_MISMATCH',
      'Bank amount does not match this payment; operator reconciliation required',
    ],
  ])(
    'says whom to contact, offers nothing again and promises nothing, for %s',
    async (code, message) => {
      vi.stubEnv('VITE_SUPPORT_EMAIL', 'help@example.am');
      onTestFinished(() => {
        vi.unstubAllEnvs();
      });
      server.use(
        http.get(`${API}/invoices/page`, () =>
          HttpResponse.json({ items: [invoice], nextCursor: null }),
        ),
      );
      answerConfirm(() => refusal(502, message, code));
      await openReturn();
      expect(screen.getByRole('alert')).toHaveTextContent('our team needs to check it');
      expect(screen.getByRole('alert')).toHaveTextContent('req-1');
      expect(screen.queryByRole('button', { name: /again/i })).not.toBeInTheDocument();
      expect(screen.queryByText(/nothing was charged|didn’t go through/)).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'help@example.am' })).toBeInTheDocument();
    },
  );

  it('still offers trying again for a 502 that isn’t about a payment', async () => {
    server.use(
      http.get(`${API}/invoices/page`, () =>
        HttpResponse.json({ items: [invoice], nextCursor: null }),
      ),
    );
    answerConfirm(() => refusal(502, 'Bad Gateway', 'BAD_GATEWAY'));
    await openReturn();
    expect(screen.getByRole('alert')).toHaveTextContent(/didn’t get an answer/);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('tells a refund from a replacement, and promises nothing of a payment still open', async () => {
    server.use(
      http.get(`${API}/invoices/page`, () =>
        HttpResponse.json({ items: [invoice], nextCursor: null }),
      ),
    );
    answerConfirm(() =>
      HttpResponse.json({
        ...invoice,
        status: 'VOID',
        payment: { orderNumber, status: 'PENDING' },
      }),
    );
    await openReturn();
    expect(screen.getByRole('status')).toHaveTextContent('If you paid it at the bank');
    expect(screen.getByRole('status')).not.toHaveTextContent('nothing was charged');
  });

  it('says a replaced invoice was replaced', async () => {
    server.use(
      http.get(`${API}/invoices/page`, () =>
        HttpResponse.json({ items: [invoice], nextCursor: null }),
      ),
    );
    answerConfirm(() =>
      HttpResponse.json({
        ...invoice,
        status: 'VOID',
        payment: { orderNumber, status: 'REFUNDED' },
      }),
    );
    await openReturn();
    expect(screen.getByRole('status')).toHaveTextContent('goes back to you');
    expect(screen.getByRole('status')).not.toHaveTextContent('newer choice');
  });

  it('opens billing in the organization whose invoice was confirmed', async () => {
    organizationChoice.choose('org-other');
    answerConfirm(() => HttpResponse.json({ ...invoice, status: 'PAID' }));
    await openReturn();
    expect(organizationChoice.read()).toBe('org-other');
    await userEvent.click(screen.getByRole('link', { name: 'To your plan and invoices' }));
    expect(organizationChoice.read()).toBe('org-return');
  });
  it('confirms nothing with no invoice', async () => {
    server.use(
      http.get(`${API}/invoices/page`, () => HttpResponse.json({ items: [], nextCursor: null })),
    );
    await openReturn(false);
    expect(screen.getByText('There’s no invoice to confirm.')).toBeInTheDocument();
  });

  it.each([
    [403, 'Forbidden resource', /Only your organization’s owner/, false],
    [500, 'Oops', /didn’t get an answer/, true],
    [429, 'Too many', /Too many requests/, true],
  ])(
    'words a %i and offers trying again only where it can help',
    async (status, message, words, canRetry) => {
      server.use(http.post(`${API}/invoices/:number/confirm`, () => refusal(status, message)));
      await openReturn();
      expect(screen.getByRole('alert')).toHaveTextContent(words);
      expect(screen.queryByRole('button', { name: 'Try again' }) !== null).toBe(canRetry);
    },
  );
});
