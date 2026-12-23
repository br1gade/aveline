import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { I18nextProvider } from 'react-i18next';
import { createRoutesStub } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createI18n } from '@/lib/i18n';

import { plantedToken } from '../../../test/tokens';
import { UnsubscribePage } from './components/unsubscribe-page';
import { unsubscribeMeta } from './meta';

const ORIGIN = 'http://api.test';
const signature = plantedToken();
const server = setupServer();
let sent: string[] = [];

function answerWith(...replies: (() => Response)[]) {
  server.use(
    http.post(`${ORIGIN}/api/v1/email-unsubscribe/:messageId/:signature`, ({ params }) => {
      sent.push(`${String(params.messageId)}/${String(params.signature)}`);
      return (replies[sent.length - 1] ?? replies.at(-1) ?? stopped)();
    }),
  );
}

const stopped = () => new HttpResponse(null, { status: 204 });
const refusal = (status: number) => () =>
  HttpResponse.json({ statusCode: status, message: 'Refused', requestId: 'r-1' }, { status });

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  sent = [];
  vi.stubEnv('VITE_API_BASE_URL', ORIGIN);
});
afterEach(() => {
  server.resetHandlers();
  vi.unstubAllEnvs();
});
afterAll(() => server.close());

function open() {
  const Stub = createRoutesStub([
    {
      path: '/email-unsubscribe/:messageId/:signature',
      Component: () => <UnsubscribePage messageId="m-1" signature={signature} />,
    },
  ]);
  render(
    <I18nextProvider i18n={createI18n('en')}>
      <Stub initialEntries={[`/email-unsubscribe/m-1/${signature}`]} />
    </I18nextProvider>,
  );
}

const button = () => screen.getByRole('button', { name: 'Stop these emails' });

describe('the unsubscribe page (design PD-210)', () => {
  it('stops nothing by being opened: a mail scanner opens every link', async () => {
    answerWith(stopped);
    open();
    await waitFor(() => expect(button()).toBeEnabled());
    expect(sent).toEqual([]);
    // Everything from these hosts stops, tickets and confirmations included, so it is said first.
    expect(screen.getByText(/confirmations of your replies, and tickets/)).toBeInTheDocument();
  });

  it('stops them on the press, says so with the focus, and offers nothing more to press', async () => {
    answerWith(stopped);
    open();
    await userEvent.click(button());
    const done = await screen.findByRole('heading', { name: 'These emails have stopped' });
    expect(done).toHaveFocus();
    expect(sent).toEqual([`m-1/${signature}`]);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says a link that isn’t genuine is not valid, with nothing to press again', async () => {
    answerWith(refusal(404));
    open();
    await userEvent.click(button());
    expect(await screen.findByRole('alert')).toHaveTextContent('This link isn’t valid');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it.each([
    ['a server failure', refusal(500), 'Something went wrong on our side'],
    ['too many tries', refusal(429), 'Too many attempts'],
    ['no answer', () => HttpResponse.error(), 'We couldn’t reach Aveline'],
  ])('can be tried again after %s', async (_, failure, words) => {
    answerWith(failure, stopped);
    open();
    await userEvent.click(button());
    expect(await screen.findByRole('alert')).toHaveTextContent(words);
    await userEvent.click(button());
    await screen.findByRole('heading', { name: 'These emails have stopped' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('is kept out of search engines', () => {
    expect(unsubscribeMeta('en')).toContainEqual({ name: 'robots', content: 'noindex, nofollow' });
  });
});
