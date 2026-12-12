/**
 * Signing out in one tab signs out every tab (setup proposal §5.5). A thin wrapper over
 * BroadcastChannel that does nothing where it does not exist, including the server.
 */
const CHANNEL = 'aveline-session';

export interface SessionChannel {
  announceLogout(sessionId: string | undefined): void;
  onLogout(listener: (sessionId: string | undefined) => void): () => void;
}

export function createSessionChannel(): SessionChannel {
  const channel =
    typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel(CHANNEL);
  return {
    announceLogout: (sessionId) => channel?.postMessage({ type: 'logout', sessionId }),
    onLogout(listener) {
      const handle = (event: MessageEvent<unknown>) => {
        if (
          !event.data ||
          typeof event.data !== 'object' ||
          !('type' in event.data) ||
          !('sessionId' in event.data)
        )
          return;
        if (
          event.data?.type === 'logout' &&
          (typeof event.data.sessionId === 'string' || event.data.sessionId === undefined)
        ) {
          listener(event.data.sessionId);
        }
      };
      channel?.addEventListener('message', handle);
      return () => channel?.removeEventListener('message', handle);
    },
  };
}
