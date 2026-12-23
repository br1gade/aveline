import { z } from 'zod';

import { safeExternalUrl } from '@/lib/links';
import { instantFromWallTime } from '@/lib/time';

import { VENUE_ROLES } from './types';

/**
 * The venue form's checks, with the backend's own limits (`CreateVenueDto`), so a refusal is rare.
 * The server stays the authority. Messages are codes, worded by `useVenueFieldText`; `refused` and
 * `belowSeated` come only from the server (`server-errors.ts`).
 */
export type VenueFieldCode =
  | 'required'
  | 'choose'
  | 'tooLong'
  | 'mapUrl'
  | 'arrivalPair'
  | 'dateInvalid'
  | 'timeSkipped'
  | 'refused'
  | 'capacity'
  | 'belowSeated'
  | 'cantClear';

const code = (value: VenueFieldCode) => ({ error: value });

/**
 * A required text the backend bounds. Blank is refused here, before the backend's own 400, in the
 * form's words.
 */
const text = (limit: number) =>
  z
    .string()
    .trim()
    .min(1, code('required'))
    .pipe(z.string().max(limit, code('tooLong')));

/** Only a link the guest page would show: http or https, as the backend requires. */
const mapUrl = z
  .string()
  .trim()
  .max(500, code('tooLong'))
  .refine((value) => value === '' || safeExternalUrl(value) !== undefined, code('mapUrl'));

const MAX_CAPACITY = 100_000;

/** Empty, or a whole number the backend takes for a venue and a directory hall alike. */
const capacity = z
  .string()
  .trim()
  .refine(
    (value) =>
      value === '' || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= MAX_CAPACITY),
    code('capacity'),
  );

interface ArrivalFields {
  arrivalDate: string;
  arrivalTime: string;
}

/** Both or neither; when both, a time that exists in the event's zone that day (design PD-43). */
function checkArrival(timeZone: string) {
  return ({ arrivalDate: date, arrivalTime: time }: ArrivalFields, ctx: z.RefinementCtx) => {
    if (!date && !time) return;
    if (!date || !time) {
      const path = date ? 'arrivalTime' : 'arrivalDate';
      ctx.addIssue({ code: 'custom', path: [path], message: 'arrivalPair' });
      return;
    }
    const arrival = instantFromWallTime({ date, time }, timeZone);
    if (arrival.kind === 'invalid')
      ctx.addIssue({ code: 'custom', path: ['arrivalDate'], message: 'dateInvalid' });
    if (arrival.kind === 'skipped')
      ctx.addIssue({ code: 'custom', path: ['arrivalTime'], message: 'timeSkipped' });
  };
}

/**
 * The arrival's check runs even when another field failed, so every problem shows at once; the
 * default would skip it (zod 4).
 */
function whenArrivalPassed(payload: {
  issues: ReadonlyArray<{ path?: PropertyKey[] | undefined }>;
}) {
  return !payload.issues.some((issue) => ARRIVAL_FIELDS.includes(String(issue.path?.[0])));
}

const ARRIVAL_FIELDS: readonly string[] = ['arrivalDate', 'arrivalTime'];

/** The arrival is typed in the event's zone, so the schema is made for it. */
export function venueFormSchema(timeZone: string) {
  return z
    .object({
      // No default: the host chooses ("Choose…" is the empty option).
      role: z.union([z.literal(''), z.enum(VENUE_ROLES)]).pipe(z.enum(VENUE_ROLES, code('choose'))),
      name: text(160),
      address: text(300),
      mapUrl,
      capacity,
      arrivalDate: z.string(),
      arrivalTime: z.string(),
      /** Only the languages the form shows (`translatedLanguages`), bounded as the backend does. */
      translations: z.record(
        z.string(),
        z.object({
          name: z.string().trim().max(160, code('tooLong')),
          address: z.string().trim().max(300, code('tooLong')),
        }),
      ),
    })
    .superRefine(checkArrival(timeZone), { when: whenArrivalPassed });
}

type VenueFormSchema = ReturnType<typeof venueFormSchema>;
/** What the form holds while it is filled in: the role may still be unchosen. */
export type VenueFormInput = z.input<VenueFormSchema>;
/** What a valid form gives: trimmed, typed, ready for a payload. */
export type VenueFormValues = z.output<VenueFormSchema>;

/**
 * A directory hall's form (design PD-102). The backend sets no minimum on a hall's name or address,
 * so blank is refused only here. A city or capacity once set can't be emptied: the API's types take
 * no `null` for them (FR-91), so `initial` is what the hall holds now, blank for a new one.
 */
export function hallFormSchema(initial: { city: string; capacity: string }) {
  return z
    .object({
      name: text(160),
      address: text(300),
      city: z.string().trim().max(80, code('tooLong')),
      capacity,
      operatorId: z.string(),
    })
    .superRefine((values, ctx) => {
      for (const field of ['city', 'capacity'] as const) {
        if (initial[field] && !values[field]) {
          ctx.addIssue({ code: 'custom', path: [field], message: 'cantClear' });
        }
      }
    });
}

export type HallFormValues = z.output<ReturnType<typeof hallFormSchema>>;
