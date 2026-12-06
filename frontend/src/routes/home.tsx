import '@/locales/landing';

import { LandingPage, landingMeta } from '@/features/landing';
import {
  languageOf,
  negotiatedLanguageData,
  negotiatedLanguageHandle,
  passLoaderHeaders,
} from '@/lib/i18n';

import type { Route } from './+types/home';

/** In the visitor's language, as every page without an event of its own is (design PD-40). */
export function loader({ request }: Route.LoaderArgs) {
  return negotiatedLanguageData(request);
}

export const headers = passLoaderHeaders;
export const handle = negotiatedLanguageHandle;

export function meta({ loaderData }: Route.MetaArgs) {
  return landingMeta(languageOf(loaderData) ?? 'en');
}

/** Aveline's front page, for hosts (design PD-218). Guests arrive on their personal links. */
export default function Home({ loaderData }: Route.ComponentProps) {
  return <LandingPage language={loaderData.language} />;
}
