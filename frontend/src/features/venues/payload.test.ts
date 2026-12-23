import { describe, expect, it } from 'vitest';

import { NEW_VENUE_VALUES, newVenueValues, venueFormValues, venueLanguages } from './form-model';
import { createVenuePayload, updateVenuePayload } from './payload';
import type { VenueFormValues } from './schemas';
import type { Venue } from './types';

const filled: VenueFormValues = {
  role: 'CEREMONY',
  name: 'Saint Hripsime Church',
  address: 'Mesrop Mashtots St, Vagharshapat',
  mapUrl: '',
  capacity: '',
  arrivalDate: '',
  arrivalTime: '',
  translations: {},
};

const venue: Venue = {
  id: 'v1',
  role: 'RECEPTION',
  name: 'Garden Hall ',
  address: '12 Garden Lane, Yerevan',
  mapUrl: 'https://maps.example.com/?q=garden',
  arriveAt: '2027-06-12T13:30:00.000Z',
  capacity: 250,
  translations: { ru: { name: 'Садовый зал', address: 'Садовая, 12' } },
};

describe('a new venue', () => {
  it('starts with nothing chosen or typed', () => {
    expect(NEW_VENUE_VALUES).toEqual({ ...filled, role: '', name: '', address: '' });
  });

  it('leaves out a blank map link, capacity and arrival', () => {
    expect(createVenuePayload(filled, 'Asia/Yerevan')).toEqual({
      role: 'CEREMONY',
      name: 'Saint Hripsime Church',
      address: 'Mesrop Mashtots St, Vagharshapat',
    });
  });

  it.each([
    ['Asia/Yerevan', '2027-06-12', '15:30', '2027-06-12T11:30:00.000Z'],
    // British Summer Time, an hour ahead of UTC.
    ['Europe/London', '2027-06-12', '15:30', '2027-06-12T14:30:00.000Z'],
    // The day the clocks go back: 01:30 happens twice, and the earlier is meant (PD-43).
    ['Europe/London', '2027-10-31', '01:30', '2027-10-31T00:30:00.000Z'],
    // Half an hour off the hour.
    ['Asia/Kolkata', '2027-06-12', '15:30', '2027-06-12T10:00:00.000Z'],
  ])('sends the arrival typed in %s on %s at %s as %s', (zone, date, time, iso) => {
    const body = createVenuePayload(
      { ...filled, mapUrl: 'https://maps.example.com/x', arrivalDate: date, arrivalTime: time },
      zone,
    );
    expect(body).toMatchObject({ mapUrl: 'https://maps.example.com/x', arriveAt: iso });
  });
});

describe('a new venue’s capacity', () => {
  it('goes as a number', () => {
    expect(createVenuePayload({ ...filled, capacity: '250' }, 'Asia/Yerevan')).toMatchObject({
      capacity: 250,
    });
  });

  it('is null when emptied beside a directory hall, whose own the server would copy', () => {
    expect(createVenuePayload(filled, 'Asia/Yerevan', 'p1')).toMatchObject({
      profileId: 'p1',
      capacity: null,
    });
  });
});

describe('correcting a venue', () => {
  it('shows the arrival in the event’s zone, never the device’s', () => {
    expect(venueFormValues(venue, 'Asia/Yerevan')).toEqual({
      role: 'RECEPTION',
      name: 'Garden Hall',
      address: '12 Garden Lane, Yerevan',
      mapUrl: 'https://maps.example.com/?q=garden',
      capacity: '250',
      arrivalDate: '2027-06-12',
      arrivalTime: '17:30',
      translations: {},
    });
  });

  it('sends nothing when nothing changed', () => {
    const initial = venueFormValues(venue, 'Asia/Yerevan');
    expect(updateVenuePayload(initial, { ...initial }, 'Asia/Yerevan', venue.translations)).toEqual(
      {},
    );
  });

  it('sends only what changed', () => {
    const initial = venueFormValues(venue, 'Asia/Yerevan');
    expect(
      updateVenuePayload(
        initial,
        { ...initial, address: '14 Garden Lane, Yerevan' },
        'Asia/Yerevan',
        venue.translations,
      ),
    ).toEqual({ address: '14 Garden Lane, Yerevan' });
    expect(
      updateVenuePayload(
        initial,
        { ...initial, role: 'OTHER' },
        'Asia/Yerevan',
        venue.translations,
      ),
    ).toEqual({
      role: 'OTHER',
    });
  });

  it('sends a moved arrival as UTC, from the time alone', () => {
    const initial = venueFormValues(venue, 'Asia/Yerevan');
    expect(
      updateVenuePayload(
        initial,
        { ...initial, arrivalTime: '18:00' },
        'Asia/Yerevan',
        venue.translations,
      ),
    ).toEqual({ arriveAt: '2027-06-12T14:00:00.000Z' });
  });

  it('clears the map link, the capacity and the arrival with null', () => {
    const initial = venueFormValues(venue, 'Asia/Yerevan');
    const cleared = { ...initial, mapUrl: '', capacity: '', arrivalDate: '', arrivalTime: '' };
    expect(updateVenuePayload(initial, cleared, 'Asia/Yerevan', venue.translations)).toEqual({
      mapUrl: null,
      capacity: null,
      arriveAt: null,
    });
  });

  it('starts a venue without an arrival, a map link or a capacity empty', () => {
    expect(
      venueFormValues({ ...venue, mapUrl: null, arriveAt: null, capacity: null }, 'Asia/Yerevan'),
    ).toMatchObject({ mapUrl: '', capacity: '', arrivalDate: '', arrivalTime: '' });
  });
});

describe('a venue’s other languages (design PD-109)', () => {
  it('shows each of the event’s other languages’ stored words, empty where none', () => {
    expect(venueFormValues(venue, 'Asia/Yerevan', ['ru', 'en']).translations).toEqual({
      ru: { name: 'Садовый зал', address: 'Садовая, 12' },
      en: { name: '', address: '' },
    });
  });

  it('shows the event’s languages but the default, and the default when it has words', () => {
    expect(venueLanguages({ locales: ['hy', 'ru', 'en'], defaultLocale: 'hy' }, venue)).toEqual([
      'ru',
      'en',
    ]);
    expect(venueLanguages({ locales: ['ru', 'en'], defaultLocale: 'ru' }, venue)).toEqual([
      'ru',
      'en',
    ]);
    expect(newVenueValues(['en']).translations).toEqual({ en: { name: '', address: '' } });
  });

  it('sends a new venue’s typed languages, and none when nothing was typed', () => {
    const translations = {
      en: { name: 'Garden Hall', address: '' },
      fr: { name: '', address: '' },
    };
    expect(createVenuePayload({ ...filled, translations }, 'Asia/Yerevan')).toMatchObject({
      translations: { en: { name: 'Garden Hall' } },
    });
    expect(
      createVenuePayload(
        { ...filled, translations: { fr: { name: '', address: '' } } },
        'Asia/Yerevan',
      ),
    ).not.toHaveProperty('translations');
  });

  it('sends a changed language whole, null for one emptied, nothing when unchanged', () => {
    const initial = venueFormValues(venue, 'Asia/Yerevan', ['ru']);
    const update = (ru: { name: string; address: string }) =>
      updateVenuePayload(
        initial,
        { ...initial, translations: { ru } },
        'Asia/Yerevan',
        venue.translations,
      );
    expect(update({ name: 'Садовый зал', address: 'Садовая, 12' })).toEqual({});
    expect(update({ name: 'Сад', address: 'Садовая, 12' })).toEqual({
      translations: { ru: { name: 'Сад', address: 'Садовая, 12' } },
    });
    expect(update({ name: '', address: '' })).toEqual({ translations: { ru: null } });
  });
});
