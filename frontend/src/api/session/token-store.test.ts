import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createTokenStore, REFRESH_KEY } from './token-store';

const pair = { accessToken: 'access-1', refreshToken: 'refresh-1' };
beforeEach(() => {
  localStorage.clear();
  vi.spyOn(crypto, 'randomUUID')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000001')
    .mockReturnValueOnce('00000000-0000-4000-8000-000000000002');
});
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});
it('initializes a legacy token identity once and retains it across tabs and rotation', () => {
  localStorage.setItem(REFRESH_KEY, pair.refreshToken);
  const first = createTokenStore();
  const second = createTokenStore();
  const sessionId = first.getSessionId();
  expect(sessionId).toBeDefined();
  second.save({ accessToken: 'access-2', refreshToken: 'refresh-2' });
  expect(first.getSessionId()).toBe(sessionId);
  expect(first.getRefreshToken()).toBe('refresh-2');
  expect(vi.spyOn(crypto, 'randomUUID')).toHaveBeenCalledOnce();
});
it('invalidates cached access tokens in another tab on replacement login and logout', () => {
  const first = createTokenStore();
  first.start(pair);
  const second = createTokenStore();
  second.save(pair);
  first.start({ accessToken: 'new-account', refreshToken: 'new-refresh' });
  expect(second.getAccessToken()).toBeUndefined();
  expect(second.getRefreshToken()).toBe('new-refresh');
  second.save({ accessToken: 'new-account-tab', refreshToken: 'new-refresh' });
  first.clear();
  expect(second.getSessionId()).toBeUndefined();
  expect(second.getAccessToken()).toBeUndefined();
  expect(second.getRefreshToken()).toBeUndefined();
});
