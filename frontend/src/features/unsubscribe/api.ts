import { expectData, type PublicApiClient } from '@/api/client';

/** What a guest's mail names in its link: together a credential, kept out of logs (docs/API.md). */
export interface UnsubscribeLink {
  messageId: string;
  signature: string;
}

/** Stops the hosts' mail to the address the message went to. The same answer when pressed twice. */
export async function unsubscribe(api: PublicApiClient, link: UnsubscribeLink): Promise<void> {
  await expectData(
    api.POST('/api/v1/email-unsubscribe/{messageId}/{signature}', {
      params: { path: { ...link } },
    }),
  );
}
