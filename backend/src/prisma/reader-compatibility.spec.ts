import { assertReaderCompatibility, CURRENT_READER_REVISION } from './reader-compatibility';

describe('shared runtime reader compatibility', () => {
  it('requires revision 6 for durable erasure cleanup', () => {
    expect(CURRENT_READER_REVISION).toBe(6);
    expect(() => assertReaderCompatibility({ minimumRevision: 6 }, 5)).toThrow('compatibility');
  });
  it.each([2, 3, 4, 5, 6])('allows the current reader to serve floor %i', (minimumRevision) => {
    expect(() => assertReaderCompatibility({ minimumRevision })).not.toThrow();
  });
  it.each([null, undefined, { minimumRevision: CURRENT_READER_REVISION + 1 }])('refuses missing or future floor %p', (gate) => {
    expect(() => assertReaderCompatibility(gate)).toThrow('compatibility');
  });
});
