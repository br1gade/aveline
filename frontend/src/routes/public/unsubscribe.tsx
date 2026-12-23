import '@/locales/public';
import { unsubscribeMeta, UnsubscribePage } from '@/features/unsubscribe';
import {
  languageOf,
  negotiatedLanguageData,
  negotiatedLanguageHandle,
  passLoaderHeaders,
  SOURCE_LANGUAGE,
} from '@/lib/i18n';

import type { Route } from './+types/unsubscribe';

/**
 * The link of a guest mail's unsubscribe line. Its address is a credential: entry.server.tsx keeps
 * it out of caches, referrers and indexes, and the logs redact it (`lib/capability-links`).
 */
export function loader({ request }: Route.LoaderArgs) {
  return negotiatedLanguageData(request);
}

export const headers = passLoaderHeaders;
export const handle = negotiatedLanguageHandle;

export function meta({ loaderData }: Route.MetaArgs) {
  return unsubscribeMeta(languageOf(loaderData) ?? SOURCE_LANGUAGE);
}

export default function Unsubscribe({ params }: Route.ComponentProps) {
  return <UnsubscribePage messageId={params.messageId} signature={params.signature} />;
}
